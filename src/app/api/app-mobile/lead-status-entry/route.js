import { email } from 'zod';
import prisma from '../../../../../lib/prisma';
import { getSessionFromToken, requireLogin } from "../../session";
import { denyLeads } from "../../lead-access";
import { closeStatusRequest, denyStatusChange } from "../../lead-status-rule";
import { denyMissingSitePhotoInApp, readLeadRequest, saveLeadWithPhoto, storeSitePhoto } from "../../site-photo";


export async function POST(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const { req, photo } = await readLeadRequest(request);
    const id = req.slug;
    const hidden = await denyLeads([id]);
    if (hidden) return hidden;
    const notAllowed = await denyStatusChange([id], req.lead_status_id, req.status_remarks);
    if (notAllowed) return notAllowed;
    const noPhoto = await denyMissingSitePhotoInApp([id], req.lead_status_id, photo);
    if (noPhoto) return noPhoto;
    // const duplicateLead = await prisma.lead.findFirst({
    //   where: {
    //     mobile_no: req.mobile_no,
    //     // project_id: parseInt(req.project_id),
    //     lead_id: { not: id },
    //     flag: 0
    //   }
    // });
    // if (duplicateLead) {
    //   return Response.json({ success: false, message: "Lead with this mobile number already exists for the selected project." }, { status: 400 });
    // }
    const beforeLeadData = await prisma.lead.findUnique({
      where: { lead_id: id }
    });
    console.log("Schedule Date:", new Date(req?.schedule_date));
    const data = {
      modified_at: new Date(),
      lead_status_id: parseInt(req.lead_status_id)      
    };
    if (req.rm_user_id) {
      data.rm_user_id = parseInt(req.rm_user_id);
    }
    if (req.schedule_date) {
      data.schedule_date = req?.schedule_date ? new Date(req.schedule_date) : null;
      data.schedule_date_time = req?.schedule_date ? new Date(req.schedule_date) : null;
    }
    // Sent by the app when a lead is closed, like the lead form on the website
    if (req.closed_date) data.closed_date = new Date(req.closed_date);
    if (req.revenue) data.revenue = parseFloat(req.revenue);
    const sitePhoto = photo ? await storeSitePhoto(photo, id, token?.user_id) : null;
    if (sitePhoto?.denied) return sitePhoto.denied;
    const leadUpdate = prisma.lead.update({
      where: { lead_id: id },
      data: data
    });
    const updatedlead = await saveLeadWithPhoto(leadUpdate, sitePhoto);
    if (updatedlead) {
      await prisma.lead_status_entry.create({
        data: {
          lead_id: updatedlead?.lead_id,
          created_by: token?.user_id ?? null,
          created_at: new Date(),
          from_status_id: beforeLeadData?.lead_status_id ?? 0,
          to_status_id: updatedlead.lead_status_id,
          from_rm_user_id: beforeLeadData?.rm_user_id ?? null,
          rm_user_id: updatedlead?.rm_user_id ?? null,
          remarks: req.status_remarks ? req.status_remarks + " - App" : "Status Updated in App"
        },
      });
      await closeStatusRequest(updatedlead.lead_id, beforeLeadData?.lead_status_id, updatedlead.lead_status_id);
    }
    return Response.json({
      success: true,
      message: "Lead updated successfully.",
      lead: updatedlead
    });
  } catch (error) {
    console.error('Error updating lead:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}
export const dynamic = "force-dynamic";
