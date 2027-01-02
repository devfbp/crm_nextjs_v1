import prisma from '../../../../../lib/prisma';
import { getSessionFromToken, requireLogin } from "../../session";
import { denyLeads, withoutPhones } from "../../lead-access";
import { closeStatusRequest, denyStatusChange } from "../../lead-status-rule";
import { denyMissingSitePhoto } from "../../site-photo";

export const dynamic = "force-dynamic";

export async function PUT(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();

  try {
    const req = await request.json();
    const { lead_ids, lead_status_id, status_remarks, rm_user_id } = req;

    // ✅ Validate input
    if (!Array.isArray(lead_ids) || lead_ids.length === 0) {
      return new Response(
        JSON.stringify({ success: false, message: "lead_ids must be a non-empty array" }),
        { status: 400 }
      );
    }

    if (!lead_status_id) {
      return new Response(
        JSON.stringify({ success: false, message: "lead_status_id is required" }),
        { status: 400 }
      );
    }

    const hidden = await denyLeads(lead_ids.map((item) => item?.lead_id));
    if (hidden) return hidden;
    const notAllowed = await denyStatusChange(lead_ids.map((item) => item?.lead_id), lead_status_id, status_remarks);
    if (notAllowed) return notAllowed;
    const noPhoto = await denyMissingSitePhoto(lead_ids.map((item) => item?.lead_id), lead_status_id, null);
    if (noPhoto) return noPhoto;

    const parsedStatusId = parseInt(lead_status_id);

    // ✅ Process all leads
    const updatedLeads = await Promise.all(
      lead_ids.map(async (item) => {

        const leadId = item?.lead_id;

        const beforeLeadData = await prisma.lead.findUnique({
          where: { lead_id: leadId }
        });

        if (!beforeLeadData) {
          throw new Error(`Lead not found: ${leadId}`);
        }

        // ✅ FIX: use relation instead of lead_status_id
        const updatedLead = await prisma.lead.update({
          where: { lead_id: leadId },
          data: {
            lead_status_id: parsedStatusId,
            // Left empty in the form = keep what the lead has
            remarks: status_remarks || undefined,
            rm_user_id: parseInt(rm_user_id) || undefined,
            modified_at: new Date(),
            modified_by: token?.user_id || null
          }
        });

        // ✅ Safe comparison (no relation dependency)
        const beforeStatusId = beforeLeadData.lead_status_id;
        const afterStatusId = parsedStatusId;

        if (updatedLead) {
          await prisma.lead_status_entry.create({
            data: {
              lead_id: leadId,
              created_by: token?.user_id ?? null,
              created_at: new Date(),
              from_status_id: beforeStatusId ?? 0,
              to_status_id: afterStatusId,
              from_rm_user_id: beforeLeadData?.rm_user_id ?? null,
              rm_user_id: updatedLead.rm_user_id,
              remarks: status_remarks || "Status Updated"
            }
          });
          await closeStatusRequest(leadId, beforeStatusId, afterStatusId);
        }

        return updatedLead;
      })
    );

    return new Response(
      JSON.stringify({ success: true, data: withoutPhones(updatedLeads) }),
      { status: 200 }
    );

  } catch (error) {
    console.error("Error updating leads:", error);

    return new Response(
      JSON.stringify({
        success: false,
        message: error.message || "Something went wrong"
      }),
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const req = await request.json();
    const ids = req.lead_ids;
    if(ids) {
      const hidden = await denyLeads(ids.map((id) => id?.lead_id));
      if (hidden) return hidden;
      ids.map(async (id) => {
        //console.log("Deleting lead with id:", id);
        const deletedlead = await prisma.lead.update({
          where: { lead_id: id?.lead_id },
          data: { flag: 1, modified_by: token?.user_id || null, modified_at: new Date() }
        });
        // console.log("Lead with id marked as deleted:", id);
      });    
    }    
    return Response.json({ success: true, message: "Lead(s) deleted successfully." });
  } catch (error) {
    console.error('Error deleting lead:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}