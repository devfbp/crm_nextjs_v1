import prisma from '../../../lib/prisma';
import { getSessionFromToken, internalHeaders } from './session';

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

// The first manager or admin above this user ("reporting to"). Some RMs report to
// someone who is not a manager, so it goes further up until it finds one.
async function findManager(userId) {
  const users = await prisma.user.findMany({
    select: { user_id: true, name: true, email: true, role_id: true, reporting_to_id: true, flag: true },
  });
  const byId = new Map(users.map((user) => [user.user_id, user]));
  const seen = new Set([userId]);
  let boss = byId.get(byId.get(userId)?.reporting_to_id);
  while (boss && !seen.has(boss.user_id)) {
    if (boss.flag === 0 && boss.email && [1, 2, 3].includes(boss.role_id)) return boss;
    seen.add(boss.user_id);
    boss = byId.get(boss.reporting_to_id);
  }
  return null;
}

// Returns true when the email was accepted.
async function sendRequestEmail({ manager, rmName, lead, fromName, toName, reason }) {
  const leadName = lead.lead_number || lead.lead_id;
  const url = `${String(process.env.NEXT_PUBLIC_BASE_URL).replace(/\/+$/, '')}/leads/${lead.lead_id}/edit`;
  const message = `<h1>Permission needed: ${escapeHtml(toName)}</h1>
  <p>${escapeHtml(rmName)} asks you to change this lead to <strong>${escapeHtml(toName)}</strong>. Please review it.</p>
  <table class="content-table">
    <tr><th>Lead Number</th><th>Customer Name</th><th>Current Status</th><th>Reason</th></tr>
    <tr>
      <td>${escapeHtml(leadName)}</td>
      <td>${escapeHtml(lead.customer_name)}</td>
      <td>${escapeHtml(fromName)}</td>
      <td>${escapeHtml(reason)}</td>
    </tr>
  </table>
  <p><a href="${url}">Review Lead</a></p>`;
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...internalHeaders() },
      body: JSON.stringify({ email: manager.email, message, subject: `Permission needed: ${toName} - ${leadName}` }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) console.error(`Permission email for lead ${lead.lead_id} failed with status ${response.status}`);
    return response.ok;
  } catch (error) {
    console.error(`Permission email for lead ${lead.lead_id} failed:`, error);
    return false;
  }
}

const answer = (success, message) =>
  Response.json({ success, message, ...(success ? { permission_requested: true } : null) }, { status: success ? 200 : 400 });

// Keeps the lead as it is, and asks the RM's manager by email to make the change.
export async function requestPermission({ lead, toStatusId, fromName, toName, reason }) {
  const session = getSessionFromToken();
  if (!reason) return answer(false, `Please enter the reason for "${toName}" in the status remarks.`);
  const manager = await findManager(session.user_id);
  if (!manager) return answer(false, 'No manager is set for you, so nobody can give permission. Please contact the administrator.');

  // Locks the lead for a moment, so that a double click asks the manager only once
  const asked = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT lead_id FROM \`lead\` WHERE lead_id = ${lead.lead_id} FOR UPDATE`;
    if (await tx.lead_status_request.findFirst({ where: { lead_id: lead.lead_id, flag: 0 } })) return true;
    await tx.lead_status_request.create({
      data: {
        lead_id: lead.lead_id,
        from_status_id: lead.lead_status_id,
        to_status_id: toStatusId,
        manager_id: manager.user_id,
        remarks: reason,
        created_at: new Date(),
        created_by: session.user_id,
      },
    });
    return false;
  });
  if (asked) return answer(false, 'The manager was already asked for permission. Please wait for the review.');
  const sent = await sendRequestEmail({ manager, rmName: session.user_name, lead, fromName, toName, reason });
  return answer(
    true,
    sent
      ? `"${toName}" needs permission. ${manager.name} was asked by email. The status stays "${fromName}" until then.`
      : `"${toName}" needs permission. The request is saved, but the email to ${manager.name} could not be sent. Please tell them.`
  );
}

// The request of this lead that is waiting for the manager, or null.
export async function getStatusRequest(lead) {
  const request = await prisma.lead_status_request.findFirst({
    where: { lead_id: lead.lead_id, flag: 0 },
    orderBy: { lead_status_request_id: 'desc' },
  });
  if (!request) return null;
  const users = await prisma.user.findMany({
    where: { user_id: { in: [request.created_by ?? 0, request.manager_id] } },
    select: { user_id: true, name: true },
  });
  const nameOf = (id) => users.find((user) => user.user_id === id)?.name ?? '';
  return {
    to_status_id: request.to_status_id,
    remarks: request.remarks,
    created_at: request.created_at,
    requested_by: nameOf(request.created_by),
    manager_name: nameOf(request.manager_id),
  };
}
