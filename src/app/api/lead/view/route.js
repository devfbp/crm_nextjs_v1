import prisma from '../../../../../lib/prisma';
import { getSessionFromToken } from "../../session";
import { LEAD_LIST_ORDER } from "../list-order";
import { getLeadScope, withoutPhones } from "../../lead-access";
import { isLeadNumber } from "../../lead-number";
import { leadSearchWhere } from "../lead-search";
import { getCardWhere, getTeamUserIds, isDashboardCard } from "../dashboard-card";

// Adds `history_count` (number of lead_status_entry_view rows) to each lead,
// using one grouped query for the whole page. The leads table used to fire a
// separate HTTP request + query per row (100+ per page load) to get this.
async function attachHistoryCounts(rows) {
  if (!rows || rows.length === 0) return rows;
  const counts = await prisma.lead_status_entry_view.groupBy({
    by: ['lead_id'],
    where: { lead_id: { in: rows.map((row) => row.lead_id) } },
    _count: { lead_id: true },
  });
  const countByLead = new Map(counts.map((c) => [c.lead_id, c._count.lead_id]));
  return rows.map((row) => ({ ...row, history_count: countByLead.get(row.lead_id) ?? 0 }));
}

// A report can send more lead ids than one query takes (65,535 values).
const IDS_PER_QUERY = 30000;

// One page of the leads a report counted, in the order of the list, and how many there are.
async function findReportPage(where, leadIds, page, limit) {
  const chunks = [];
  for (let i = 0; i < leadIds.length; i += IDS_PER_QUERY) {
    chunks.push(leadIds.slice(i, i + IDS_PER_QUERY));
  }
  const found = (await Promise.all(
    chunks.map((ids) => prisma.leads_view.findMany({
      where: { AND: [where, { lead_id: { in: ids } }] },
      select: { lead_id: true, modified_at: true },
    }))
  )).flat();
  // The same order as LEAD_LIST_ORDER, where an empty modified_at comes first
  found.sort((a, b) => (a.modified_at?.getTime() ?? 0) - (b.modified_at?.getTime() ?? 0) || b.lead_id - a.lead_id);
  const pageIds = found.slice((page - 1) * limit, page * limit).map((row) => row.lead_id);
  const rows = await prisma.leads_view.findMany({
    where: { lead_id: { in: pageIds } },
    orderBy: LEAD_LIST_ORDER,
  });
  return [rows, found.length];
}

export async function GET(request) {
  const token = getSessionFromToken();
  try {
    if (!token || !token.user_id) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }
  }
  catch (error) {
    console.error('Error fetching leads:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
  return Response.json({ success: true, message: 'Authorized' });
}
/*
INSERT INTO `lead_file` (`lead_file_id`, `lead_file_name`, `file_path`, `created_at`, `created_by`, `modified_at`, `modified_by`, `company_id`, `flag`) VALUES (NULL, 'Manual', '/', NULL, NULL, NULL, NULL, '0', '0');
*/
export async function POST(request) {
  const token = getSessionFromToken();
  // user can only view leads assigned to them or their team members if they are not an admin
  try {
    if (!token || !token.user_id) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }
  } catch (error) {
    console.error('Error fetching leads:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
  const todayStart = new Date();
  // todayStart.setHours(0, 0, 0, 0);

  const todayEnd = new Date();
  // todayEnd.setHours(23, 59, 59, 999);

  const dashboardQry = null;
  try {
    const { searchParams } = new URL(request.url);

    let body = await request.json();
    let view = body.view || "0";
    let id = body.id ? parseInt(body.id) : undefined;
    let limit = parseInt(body.limit) || 100;
    let page = parseInt(body.page) || 1;
    let orderBy = body.orderBy || "modified_at";
    let due_filter = body.due_filter;
    let assigned_to = body.assigned_to;
    let lead_status_id = body.lead_status_id;
    let dashboard_card = body.dashboard_card || "";
    let dashboard_board = body.dashboard_board;
    let search = (body.search || "").trim();
    let report = body.report || "";
    // Opened from a report: exactly the leads it counted
    const reportLeadIds = report == "1"
      ? [...new Set(String(body.lead_ids ?? "").split(",").map((value) => parseInt(value)).filter((value) => value > 0))]
      : [];
    let project_id = body.project_id || "";
    let from_date = body.from_date || "";
    let to_date = body.to_date || "";

    // Admins (role_id <= 2) see all leads; other users only see leads assigned to them or their team members
    const isAdmin = token.role_id <= 2;
    const allowedUserIds = await getTeamUserIds(token);
    const userScope = await getLeadScope();

    if (assigned_to && !isAdmin && !allowedUserIds.includes(parseInt(assigned_to))) {
      return Response.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    if (dashboard_card && !isDashboardCard(dashboard_card)) {
      return Response.json({ success: false, message: 'Unknown dashboard card' }, { status: 400 });
    }

    if (id) {
      const [dataItem, dataItems2] = await Promise.all([
        prisma.lead.findMany({
          where: { lead_id: id, ...userScope },
          orderBy: { modified_at: 'asc' }
        }),
        prisma.leads_view.findMany({
          where: { lead_id: id, ...userScope },
          orderBy: { modified_at: 'asc' }
        }),
      ]);
      if (dataItem.length === 0) {
        return Response.json({ success: false, message: 'Lead not found' }, { status: 404 });
      }
      let finalData = dataItem;
      if (dataItems2 && dataItems2.length > 0) {
        finalData[0].view_data = dataItems2[0];
      }
      return Response.json(withoutPhones(finalData));
    }

    if (view == "1") {
      let vwhere = {
        AND: [],
        ...userScope
      };

      vwhere.AND.push({ flag: 0 });
      if (lead_status_id) {
        vwhere.AND.push({ status_id: parseInt(lead_status_id) });
      } else if (!dashboard_card && !reportLeadIds.length && !isLeadNumber(search)) {
        // Dead and Closed leads are hidden, unless one is looked up by its number
        vwhere.AND.push({ status_id: { notIn: [6, 7] } });
      }
      // Opened from a dashboard card: list exactly the leads it counted. Any
      // filter picked in the grid narrows that list further.
      if (dashboard_card) {
        vwhere.AND.push(await getCardWhere(token, dashboard_card, dashboard_board, allowedUserIds));
      }
      if (search) {
        vwhere.AND.push(leadSearchWhere(search));
      }
      if (due_filter === "1") {
        todayStart.setHours(0, 0, 0, 0);
        todayEnd.setHours(23, 59, 59, 999);
        vwhere.AND.push({
          OR: [
            {
              schedule_date: {
                gte: todayStart,
                lte: todayEnd,
              },
            },
            {
              AND: [
                { schedule_date: null },
                {
                  created_at: {
                    gte: todayStart,
                    lte: todayEnd,
                  },
                },
              ]
            }
          ]
        });
        vwhere.AND.push({ status_id: { notIn: [6, 7] } });
      }

      if (due_filter === "0") {
        todayStart.setHours(0, 0, 0, 0);
        vwhere.AND.push({
          OR: [
            {
              schedule_date: {
                lt: todayStart,
              },
            },
            { schedule_date: null }
          ]
        });
        vwhere.AND.push({ status_id: { notIn: [6, 7] } });
      }

      if (due_filter === "2") {
        vwhere.AND.push({
          schedule_date: {
            gt: todayEnd,
          }
        });
        vwhere.AND.push({ status_id: { notIn: [6, 7] } });
      }
      if (assigned_to) {
        vwhere.rm_user_id = parseInt(assigned_to);
      }
      if (project_id) {
        vwhere.project_id = parseInt(project_id);
      }
      if (from_date && to_date) {
        var from_date_v = new Date(from_date);
        from_date_v.setHours(0, 0, 0, 0);

        var to_date_v = new Date(to_date);
        to_date_v.setHours(23, 59, 59, 999);

        vwhere.created_at = {
          gt: from_date_v,
          lt: to_date_v,
        };
      } else if (from_date) {
        var from_date_v = new Date(from_date);
        from_date_v.setHours(0, 0, 0, 0);

        vwhere.created_at = {
          gt: from_date_v,
        };
      } else if (to_date) {
        var to_date_v = new Date(to_date);
        to_date_v.setHours(23, 59, 59, 999);

        vwhere.created_at = {
          lt: to_date_v,
        };
      }

      if (reportLeadIds.length) {
        const [rows, total] = await findReportPage(vwhere, reportLeadIds, page, limit);
        return Response.json({ data: withoutPhones(await attachHistoryCounts(rows)), dashboard: dashboardQry, total });
      }

      // Page of rows (+ their history counts) and the total, in parallel
      const [dataItems, totalCount] = await Promise.all([
        prisma.leads_view.findMany({
          where: vwhere,
          take: limit,
          skip: (page - 1) * limit,
          orderBy: LEAD_LIST_ORDER
        }).then(attachHistoryCounts),
        prisma.leads_view.count({
          where: vwhere
        }),
      ]);
      return Response.json({ data: withoutPhones(dataItems), dashboard: dashboardQry, total: totalCount });
    }

    const [dataItems, totalCount] = await Promise.all([
      prisma.lead.findMany({
        where: {
          flag: 0,
          ...userScope
        },
        take: limit,
        orderBy: {
          [orderBy]: 'desc'
        }
      }),
      prisma.lead.count({
        where: {
          flag: 0,
          ...userScope
        }
      }),
    ]);
    return Response.json({ data: withoutPhones(dataItems), dashboard: dashboardQry, total: totalCount });
  } catch (error) {
    console.error('Error fetching leads:', error);
    return Response.json({ success: false, message: error.message }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
