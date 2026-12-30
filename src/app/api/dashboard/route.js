import prisma from '../../../../lib/prisma';
import { getSessionFromToken, requireLogin } from "../session";
import { countCard, getBoardUserIds, getTeamUserIds } from "../lead/dashboard-card";

export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  const activeTab = request.nextUrl.searchParams.get('activeTab');
  try {
    const where = { flag: 0 };

    // Which RM(s) the board is scoped to (undefined = everyone)
    const teamUserIds = await getTeamUserIds(token);
    const boardUserIds = getBoardUserIds(token, activeTab, teamUserIds);
    const scoped = (filter) => (boardUserIds ? { ...filter, rm_user_id: { in: boardUserIds } } : filter);
    const count = (card) => countCard(token, card, activeTab, teamUserIds);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // All of these are independent, so run them at the same time instead of
    // one after another.
    const [
      totalLeads,
      callsDoneToday,
      totalLeadsToday,
      svd,
      NumberofClosuresDone,
      lead_status,
      counts,
      LastBookingDate,
      dueCount,
      overdueCount,
      revenueAmount,
    ] = await Promise.all([
      // Same filters as the Manage Leads grid opened from each card
      count('active'),
      count('calls_today'),
      count('leads_today'),
      count('svd'),
      count('closure'),
      // All lead statuses
      prisma.lead_status.findMany({ where }),
      // Counts grouped by to_status_id
      prisma.lead_status_entry.groupBy({
        by: ['to_status_id'],
        _count: { to_status_id: true }
      }),
      prisma.lead.findFirst({
        where: {
          flag: 0,
          lead_status_id: 7,
          rm_user_id: token?.user_id && token?.role_id > 2 ? token.user_id : undefined
        },
        orderBy: {
          closed_date: 'desc'
        },
        select: {
          closed_date: true
        }
      }),
      // due and overdue counts
      prisma.lead.count({
        where: {
          flag: 0,
          schedule_date: { gte: todayStart, lte: todayEnd }
        }
      }),
      prisma.lead.count({
        where: {
          flag: 0,
          schedule_date: { lt: todayStart }
        }
      }),
      prisma.lead.aggregate({
        _sum: {
          revenue: true
        },
        where: scoped({
          flag: 0,
          lead_status_id: 7
        })
      }),
    ]);

    if (lead_status.length === 0) return new Response(JSON.stringify([]), { status: 200 });

    // Map counts to lead_status
    const countByStatus = new Map(counts.map(c => [c.to_status_id, c._count.to_status_id]));
    const lead_status_with_count = lead_status.map(status => ({
      ...status,
      leadcount: countByStatus.get(status.lead_status_id) || 0
    }));

    return new Response(
      JSON.stringify({ totalLeads, callsDoneToday, totalLeadsToday, svd, lead_status: lead_status_with_count, dueCount, overdueCount, NumberofClosuresDone, LastBookingDate: LastBookingDate?.closed_date || null, TotalRevenue: revenueAmount._sum.revenue || 0 }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error fetching leads:', error);
    return new Response(
      JSON.stringify({ success: false, message: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export const dynamic = "force-dynamic";
