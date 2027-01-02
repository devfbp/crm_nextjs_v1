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

// In lists and reports, customer phone numbers are for Super Admin and Admin only.
// The lead form shows them to everyone who may open the lead.
export const canSeePhones = () => getSessionFromToken()?.role_id <= 2;

// Use on every lead sent to the website, except to the lead form: takes one lead or
// a list, and leaves the phone numbers out for everyone who may not see them.
export function withoutPhones(leads) {
  if (!leads || canSeePhones()) return leads;
  if (Array.isArray(leads)) return leads.map(withoutPhones);
  const { mobile_no, alternate_no, whatsapp_no, ...lead } = leads;
  if (lead.view_data) lead.view_data = withoutPhones(lead.view_data);
  return lead;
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
