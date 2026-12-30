import prisma from '../../../../lib/prisma';
import { getSessionFromToken, requireLogin } from "../session";
import { canAccessLeads, getAllowedUserIds } from "../lead-access";

export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));
    const lead_status_id = parseInt(searchParams.get('lead_status_id'));
    const lead_id = parseInt(searchParams.get('lead_id'));
    const lead_view = parseInt(searchParams.get('lead_view'));
    const history_count = parseInt(searchParams.get('history_count'));
    if (id) {
      const dataItem = await prisma.lead_status_entry.findUnique({
        where: { lead_status_id: id },
      });
      return Response.json(dataItem);
    }
    var where = { flag: 0 }
    if (lead_status_id) {
      where.lead_status_id = lead_status_id;
    }
    // A per-lead request without a lead_id used to fall through to the
    // "return every row" query at the bottom (the whole history table).
    // The history of a lead that is not theirs looks empty, as it does without a lead_id.
    const visible = Boolean(lead_id) && (await canAccessLeads([lead_id]));
    if (!visible && (history_count == 1 || lead_view == 1 || lead_view == 2)) {
      if (history_count == 1) return Response.json({ history_count: 0 });
      return Response.json(lead_view == 1 ? [] : null);
    }
    if(history_count == 1 && lead_id) {
      // Count in the database instead of loading every row just to count them
      const historyCount = await prisma.lead_status_entry_view.count({
        where: { lead_id: lead_id },
      });
      return Response.json({ history_count: historyCount });
    }

    if (lead_view == 1 && lead_id) {
      let dataItems = await prisma.lead_status_entry_view.findMany({
        where: { lead_id: lead_id },
        orderBy: {
          lead_entry_id: 'desc', // or created_at
        },
      });
      return Response.json(dataItems);
    }
    if (lead_view == 2 && lead_id) {
      let dataItems = await prisma.lead_status_entry_view.findFirst({
        where: { lead_id: lead_id },
        orderBy: {
          lead_entry_id: 'desc', // or created_at
        },
      });
      return Response.json(dataItems);
    }
    const allowedUserIds = await getAllowedUserIds();
    if (allowedUserIds) where.rm_user_id = { in: allowedUserIds };
    let dataItems = await prisma.lead_status_entry.findMany({
      where: where
    });
    return Response.json(dataItems);
  } catch (error) {
    console.error('Error fetching lead_statuss:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}


export async function POST(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const req = await request.json();
    const newlead_status = await prisma.lead_status.create({
      data: {
        lead_status_name: req.lead_status_name,
        created_at: new Date(),
        created_by: token?.user_id || null
      }
    });
    return Response.json({ success: true, message: 'Lead Status created successfully', data: newlead_status });
  } catch (error) {
    console.error('Error creating lead_status:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const { searchParams } = new URL(request.url);

    const req = await request.json();
    const id = req.slug;
    const updatedlead_status = await prisma.lead_status.update({
      where: { lead_status_id: id },
      data: {
        lead_status_name: req.lead_status_name,
        modified_at: new Date(),
        modified_by: token?.user_id || null
      }
    });
    return Response.json({ success: true, message: 'Lead Status updated successfully', data: updatedlead_status });
  } catch (error) {
    console.error('Error updating lead_status:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id'));
    //console.log("Deleting lead_status with id:", id);
    const deletedlead_status = await prisma.lead_status.update({
      where: { lead_status_id: id },
      data: { flag: 1, modified_by: token?.user_id || null, modified_at: new Date() }
    });
    return Response.json({ success: true, message: 'Lead Status deleted successfully', data: deletedlead_status });
  } catch (error) {
    console.error('Error deleting lead_status:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}


export const dynamic = "force-dynamic";