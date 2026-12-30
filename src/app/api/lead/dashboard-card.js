import prisma from '../../../../lib/prisma';

// Single definition of which leads each dashboard card stands for. The
// dashboard counts these leads and the Manage Leads grid lists them, so the
// two numbers can't drift apart.

const CARD_ENTRY_FILTERS = {
  calls_today: () => ({ to_status_id: { not: 1 }, created_at: today() }),
  leads_today: () => ({ to_status_id: 1, created_at: today() }),
  svd: () => ({ to_status_id: 5 }),
  closure: () => ({ to_status_id: 7 }),
};

function today() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { gte: start, lt: end };
}

export const isDashboardCard = (card) =>
  card === 'active' || Object.hasOwn(CARD_ENTRY_FILTERS, card);

// The user and their team members.
export async function getTeamUserIds(token) {
  const teamMembers = await prisma.user_team_member.findMany({
    where: { leader_id: token.user_id, flag: 0 },
    select: { member_id: true },
  });
  return [token.user_id, ...teamMembers.map((member) => member.member_id)];
}

// Which RMs a board covers (undefined = everyone):
//   Team Board (1): the user and their team members
//   My Board   (0): the user, or everyone for admins (role_id <= 2)
export function getBoardUserIds(token, board, teamUserIds) {
  if (String(board) === '1') return teamUserIds;
  return token.role_id <= 2 ? undefined : [token.user_id];
}

// `leads_view` filter for the leads behind a card.
export async function getCardWhere(token, card, board, teamUserIds) {
  const boardUserIds = getBoardUserIds(token, board, teamUserIds);
  const boardScope = boardUserIds ? { rm_user_id: { in: boardUserIds } } : {};

  if (card === 'active') {
    return { flag: 0, status_id: { notIn: [6, 7] }, ...boardScope };
  }

  const entries = await prisma.lead_status_entry.groupBy({
    by: ['lead_id'],
    where: { ...CARD_ENTRY_FILTERS[card](), ...boardScope, flag: 0 },
  });
  return {
    flag: 0,
    lead_id: { in: entries.map((entry) => entry.lead_id) },
    // Non-admins may only see leads currently assigned to them or their team
    ...(token.role_id <= 2 ? {} : { rm_user_id: { in: teamUserIds } }),
  };
}

export async function countCard(token, card, board, teamUserIds) {
  return prisma.leads_view.count({ where: await getCardWhere(token, card, board, teamUserIds) });
}
