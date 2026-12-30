import { no } from 'zod/v4/locales';
import prisma from '../../../../../lib/prisma';
import { getSessionFromToken, requireLogin } from "../../session";

export async function GET(request) {
  const denied = requireLogin();
  if (denied) return denied;
  const token = getSessionFromToken();
  try {
    let lead_where = {
      flag: 0,
      lead_status_id: {
        notIn: [6, 7]
      }
    };
    if (token?.user_id && token?.role_id > 2) {
      lead_where.rm_user_id = token.user_id;
    }
    // Calculate start and end of today
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(24, 0, 0, 0);

    // Total leads
    const totalLeadsQuery = prisma.lead.count({ where: lead_where });

    // Today's calls done (to_status_id = 3)
    let calls_where = {
      created_at: { gte: startOfDay, lt: endOfDay },
      to_status_id: {not: 1},
      flag: 0
    }
    if (token?.user_id && token?.role_id > 2) {
      calls_where.rm_user_id = token.user_id;
    }
    const callsDoneTodaysQuery = prisma.lead_status_entry.groupBy({
      by: ['lead_id'],
      where: calls_where,
      _count: {
        lead_id: true
      }
    });

    // Today's new leads (to_status_id = 1)
    let total_leads_where = {
      created_at: { gte: startOfDay, lt: endOfDay },
      to_status_id: 1,
      flag: 0
    }
    if (token?.user_id && token?.role_id > 2) {
      total_leads_where.rm_user_id = token.user_id;
    }
    const totalLeadsTodaysQuery = prisma.lead_status_entry.groupBy({
      by: ['lead_id'],
      where: total_leads_where,
      _count: {
        lead_id: true
      }
    });

    // Today's SVD (to_status_id = 5)

    let total_svd_where = {
      to_status_id: 5,
      flag: 0
    }
    if (token?.user_id && token?.role_id > 2) {
      total_svd_where.rm_user_id = token.user_id;
    }
    const svdsQuery = prisma.lead_status_entry.groupBy({
      by: ['lead_id'],
      where: total_svd_where,
      _count: {
        lead_id: true
      }
    });
    let total_closures_where = {
      to_status_id: 7,
      flag: 0
    }
    if (token?.user_id && token?.role_id > 2) {
      total_closures_where.rm_user_id = token.user_id;
    }
    const closuresQuery = prisma.lead_status_entry.groupBy({
      by: ['lead_id'],
      where: total_closures_where,
      _count: {
        lead_id: true
      }
    });
    const NumberofDaysLastBookingDone = 0;

    let revenue_where = {
      flag: 0,
      lead_status_id: 7
    }
    if (token?.user_id && token?.role_id > 2) {
      revenue_where.rm_user_id = token.user_id;
    }
    const revenueQuery = prisma.lead.aggregate({
      _sum: {
        revenue: true
      },
      where: revenue_where
    });
    // Independent of each other, so run them at the same time
    const [totalLeads, callsDoneTodays, totalLeadsTodays, svds, closures, revenueAmount] = await Promise.all([
      totalLeadsQuery, callsDoneTodaysQuery, totalLeadsTodaysQuery, svdsQuery, closuresQuery, revenueQuery,
    ]);
    const callsDoneToday = callsDoneTodays.length;
    const totalLeadsToday = totalLeadsTodays.length;
    const svd = svds.length;
    const NumberofClosuresDone = closures.length;
    let revenue = 0;
    if(revenueAmount._sum.revenue === null){
      revenue = revenueAmount._sum.revenue = 0;
    } else {
      revenue = revenueAmount._sum.revenue = revenueAmount._sum.revenue?.toLocaleString('en-US', { style: 'currency', currency: 'INR' });
    }

    const ListData = [
      {
        id : "1",
        coin : "Total Active Leads",
        amount : totalLeads,
        rate : "",
        subTitle : 'In CRM',
      },
      {
        id : "2",
        coin : "Total Calls Done",
        amount : callsDoneToday,
        rate : "",
        subTitle : 'Today',
      },
      {
        id : "3",
        coin : "Today Total Leads",
        amount : totalLeadsToday,
        rate : "",
        subTitle : 'Today',
      },
      {
        id : "4",
        coin : "Svd",
        amount : svd,
        rate : "",
        subTitle : 'Today',
      },
      {
        id : "5",
        coin : "Number of Closures",
        amount : NumberofClosuresDone,
        rate : "",
        subTitle : 'Done  ',
      },
      {
        id : "6",
        coin : "Last Booking done",
        amount : NumberofDaysLastBookingDone,
        rate : "",
        subTitle : 'Number of Days',
      },
      {
        id : "7",
        coin : "Revenue",
        amount :  revenue,
        rate : "",
        subTitle : 'Total Generated ',
      },
    ]
    return new Response(
      JSON.stringify({ ListData}),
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