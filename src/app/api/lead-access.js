import prisma from '../../../lib/prisma';
import { getSessionFromToken } from './session';

// Super Admin and Admin (role_id <= 2) see every lead: returns null.
// Everyone else sees their own leads and those of their team: returns the user ids.
export async function getAllowedUserIds() {
  const session = getSessionFromToken();
  if (session.role_id <= 2) return null;
  const members = await prisma.user_team_member.findMany({
    where: { leader_id: session.user_id, flag: 0 },
    select: { member_id: true },
  });
  return [session.user_id, ...members.map((m) => m.member_id)];
}

export async function canAccessLeads(leadIds) {
  const allowed = await getAllowedUserIds();
  if (!allowed) return true;
  const ids = [...new Set(leadIds.map((id) => parseInt(id)))];
  if (ids.some(Number.isNaN)) return false;
  const visible = await prisma.lead.count({
    where: { lead_id: { in: ids }, rm_user_id: { in: allowed } },
  });
  return visible === ids.length;
}

// Return a 403 response when it is not allowed, otherwise null.
export async function denyLeads(leadIds) {
  if (await canAccessLeads(leadIds)) return null;
  return Response.json(
    { success: false, message: 'This lead is not assigned to you or your team.' },
    { status: 403 }
  );
}

export async function denyOtherUser(userId) {
  if (!userId) return null;
  const allowed = await getAllowedUserIds();
  if (!allowed || allowed.includes(parseInt(userId))) return null;
  return Response.json({ success: false, message: 'Forbidden' }, { status: 403 });
}
