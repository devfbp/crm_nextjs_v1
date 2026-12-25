export const runtime = "nodejs";

import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";
import prisma from "../../../../lib/prisma";
import { getSessionFromToken, requireLogin, internalHeaders } from "../session";
import { fr } from "date-fns/locale";

export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  // console.log("Session in GET:", token?.user_id);
  return Response.json({ message: "Lead upload endpoint" });
}

// Generic upsert helper
const getOrCreate = async (
  model,
  uniqueField,
  name,
  extraData = {},
  token
) => {
  if (!name) return null;

  const data = {
    [uniqueField]: name,
    created_at: new Date(),
    created_by: token?.user_id ?? null,
    ...extraData,
  };

  const record = await prisma[model].upsert({
    where: { [uniqueField]: name },
    update: {},
    create: data,
    select: { [`${model}_id`]: true },
  });

  return record[`${model}_id`];
};

export async function POST(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file)
      return Response.json({ error: "No file uploaded" }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadDir = path.join(process.cwd(), "src/uploads/leads");

    if (!fs.existsSync(uploadDir))
      fs.mkdirSync(uploadDir, { recursive: true });

    const fileName = `${Date.now()}_${path.basename(file.name)}`;
    const filePath = path.join(uploadDir, fileName);
    fs.writeFileSync(filePath, buffer);

    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet);

    const leadFile = await prisma.lead_file.create({
      data: {
        lead_file_name: fileName,
        file_path: filePath,
        created_at: new Date(),
        created_by: token?.user_id ?? null,
      },
    });

    if (!leadFile)
      return Response.json(
        { error: "Failed to save file metadata" },
        { status: 500 }
      );

    // Most rows repeat the same user / project / source names, so look each
    // name up once per upload instead of once per row. (Names are unique
    // columns, so a name always maps to the same id.)
    const userIdByName = new Map();
    const idByName = new Map();
    const findUserId = async (userName) => {
      if (!userIdByName.has(userName)) {
        const user_data = await prisma.user.findFirst({
          where: { name: userName },
          select: { user_id: true }
        });
        userIdByName.set(userName, user_data?.user_id ?? null);
      }
      return userIdByName.get(userName);
    };
    const getOrCreateCached = async (model, uniqueField, name, extraData, token) => {
      const key = `${model}:${name}`;
      if (!idByName.has(key)) {
        idByName.set(key, await getOrCreate(model, uniqueField, name, extraData, token));
      }
      return idByName.get(key);
    };

    // Leads grouped by assigned RM, emailed once all rows are saved
    const leadsByRm = new Map();

    // Insert each lead row
    let duplicateCount = []
    let rowIndex = 1; // Start from 1 to account for header row
    for (const row of rows) {
      let rm_user_id = token?.user_id ?? null;
      if (row.user_name) {
        const userId = await findUserId(String(row.user_name ?? "").trim());
        if (userId) {
          rm_user_id = userId;
        }
      }
      const projectId = await getOrCreateCached(
        "project",
        "project_name",
        String(row.project),
        { city_id: 1 },
        token
      );

      const sourceId = await getOrCreateCached(
        "source",
        "source_name",
        String(row.source),
        {},
        token
      );

      const subSourceId = await getOrCreateCached(
        "sub_source",
        "sub_source_name",
        String(row.sub_source),
        { source_id: sourceId },
        token
      );

      // const duplicateLead = await prisma.lead.findFirst({
      //   where: {
      //     mobile_no: String(row.mobile_no),
      //     // project_id: parseInt(projectId),
      //     flag: 1
      //   }
      // });
      // if (duplicateLead && process.env.NEXT_PUBLIC_DUPLICATE_LEADS === "yes") {
      //   duplicateCount.push({ row: rowIndex, customer_name: row.customer_name, mobile_no: row.mobile_no, project: String(row.project) });
      // } else {

      // }
      const lead_data = await prisma.lead.create({
        data: {
          created_at: new Date(),
          schedule_date: new Date(),
          customer_name: row.customer_name,
          mobile_no: String(row.mobile_no ?? ""),
          email_id: row.email_id ?? null,
          alternate_no: String(row.alternate_no ?? ""),
          whatsapp_no: String(row.mobile_no ?? ""),
          alternate_email: row.email_id ?? null,
          project_id: projectId ?? 0,
          source_id: Number(sourceId) ?? 0,
          sub_source_id: Number(subSourceId) ?? 0,
          rm_user_id: rm_user_id,
          lead_status_id: 1,
          lead_file_id: leadFile.lead_file_id,
          remarks: row.remarks ?? "",
          created_by: token?.user_id ?? null,
        },
      });
      if (lead_data) {
        await prisma.lead_status_entry.create({
          data: {
            lead_id: lead_data?.lead_id,
            created_by: token?.user_id ?? null,
            created_at: new Date(),
            from_status_id: 0,
            to_status_id: 1,
            rm_user_id: rm_user_id,
            from_rm_user_id: token?.user_id ?? null,
            remarks: "New Lead Created from Upload"
          },
        });
      }
      if (lead_data && rm_user_id) {
        if (!leadsByRm.has(rm_user_id)) leadsByRm.set(rm_user_id, []);
        leadsByRm.get(rm_user_id).push(lead_data);
      }
      rowIndex++;
    }

    // All rows are saved: send one email per RM listing all of their leads.
    // Not awaited, so the upload response doesn't wait for the mail server.
   // sendAssignmentEmails(leadsByRm).catch((emailError) =>
    //  console.error("Error sending lead assignment emails:", emailError)
    //);

    console.log("Duplicate Leads:", duplicateCount);
    let message = `Docs uploaded successfully. ${duplicateCount.length} duplicate leads found.`;
    return Response.json({
      message: message,
      file: fileName
    });
  } catch (error) {
    console.error("UPLOAD ERROR:", error);
    return Response.json({ error: "Upload failed" }, { status: 500 });
  }
}
const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Sends one email per RM with every lead assigned to them in this upload.
const sendAssignmentEmails = async (leadsByRm) => {
  if (leadsByRm.size === 0) return;

  // One query for all RM email addresses instead of one per lead
  const users = await prisma.user.findMany({
    where: { user_id: { in: [...leadsByRm.keys()] } },
    select: { user_id: true, email: true },
  });
  const emailByUserId = new Map(users.map((u) => [u.user_id, u.email]));

  const jobs = [];
  for (const [rm_user_id, leads] of leadsByRm) {
    const to_email = emailByUserId.get(rm_user_id);
    if (!to_email) {
      console.error(`No email found for user ${rm_user_id}; ${leads.length} lead(s) not notified.`);
      continue;
    }
    jobs.push({ to_email, leads });
  }

  // Send a few at a time: Gmail throttles many simultaneous SMTP connections
  const CONCURRENCY = 5;
  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    await Promise.all(
      jobs.slice(i, i + CONCURRENCY).map(({ to_email, leads }) => sendLeadsEmail(to_email, leads))
    );
  }
};

const sendLeadsEmail = async (to_email, leads) => {
  const rows = leads
    .map(
      (lead) => `
    <tr>
      <td>${escapeHtml(lead.customer_name)}</td>
      <td>${escapeHtml(lead.mobile_no)}</td>
      <td>${escapeHtml(lead.email_id)}</td>
      <td><a href="${process.env.NEXT_PUBLIC_BASE_URL}/lead/${lead.lead_id}/edit">View Lead</a></td>
    </tr>`
    )
    .join("");

  const html_body = `<h1>Lead Assigned</h1>
  <p>The following ${leads.length === 1 ? "lead is" : `${leads.length} leads are`} assigned to you. Please check and follow up.</p>
  <!-- Table -->
  <table class="content-table">
    <tr>
      <th>Customer Name</th>
      <th>Phone</th>
      <th>Email</th>
      <th>URL</th>
    </tr>${rows}
  </table>
  <p>Thank you for being part of our community!</p>`;

  const subject =
    leads.length === 1
      ? "Lead Assigned - #" + leads[0].customer_name
      : `${leads.length} Leads Assigned`;

  try {
    const mail_response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/send-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...internalHeaders(),
      },
      body: JSON.stringify({
        email: to_email,
        message: html_body,
        subject: subject
      })
    });
    if (!mail_response.ok) {
      console.error(`Email to ${to_email} failed with status ${mail_response.status}`);
    }
  } catch (emailError) {
    console.error(`Error sending email notification to ${to_email}:`, emailError);
  }
};
export const dynamic = "force-dynamic";
