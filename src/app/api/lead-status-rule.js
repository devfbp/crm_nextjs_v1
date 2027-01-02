import prisma from '../../../lib/prisma';
import {
  canMoveBackWithReason,
  FOLLOW_UP,
  MAX_FOLLOW_UP_REPEATS,
  movesBack,
  rmNextStatusIds,
} from '@/component/utils/lead-status-flow';
import { getSessionFromToken } from './session';

// Admins and managers. Everyone else follows the RM steps.
const NOT_RM_ROLE_IDS = [1, 2, 3];

const badRequest = (message) => Response.json({ success: false, message }, { status: 400 });

// How many times RMs have saved each lead as Follow Up again since it last came
// into that status. Returns a Map of lead_id -> times.
async function countFollowUpRepeats(leadIds) {
  const repeats = new Map();
  if (leadIds.length === 0) return repeats;
  const [entries, notRms] = await Promise.all([
    prisma.lead_status_entry.findMany({
      where: { lead_id: { in: leadIds }, to_status_id: FOLLOW_UP, flag: 0 },
      select: { lead_id: true, from_status_id: true, created_by: true },
      orderBy: { lead_entry_id: 'asc' },
    }),
    prisma.user.findMany({
      where: { role_id: { in: NOT_RM_ROLE_IDS } },
      select: { user_id: true },
    }),
  ]);
  const notRmIds = new Set(notRms.map((user) => user.user_id));
  for (const entry of entries) {
    if (entry.from_status_id !== FOLLOW_UP) repeats.set(entry.lead_id, 0);
    else if (!notRmIds.has(entry.created_by)) repeats.set(entry.lead_id, (repeats.get(entry.lead_id) ?? 0) + 1);
  }
  return repeats;
}

// For the lead form. Returns undefined when there is no limit to show: the lead is
// not in Follow Up, or the user is an admin or a manager.
export async function getFollowUpRepeats(lead) {
  if (lead.lead_status_id !== FOLLOW_UP) return undefined;
  if (NOT_RM_ROLE_IDS.includes(getSessionFromToken()?.role_id)) return undefined;
  return (await countFollowUpRepeats([lead.lead_id])).get(lead.lead_id) ?? 0;
}

// Returns a 400 response when the user cannot change one of these leads to this
// status, otherwise null. Call it before saving. RMs follow the steps in
// lead-status-flow.js. A manager can choose any status, but moving a lead back needs
// a `reason` (the status remarks, kept in the lead's history).
export async function denyStatusChange(leadIds, toStatusId, reason) {
  const roleId = getSessionFromToken()?.role_id;
  if ([1, 2].includes(roleId)) return null;
  const isManager = canMoveBackWithReason(roleId);
  if (isManager && String(reason ?? '').trim()) return null;
  const toId = parseInt(toStatusId);
  if (Number.isNaN(toId)) return null; // the save itself rejects this

  const [leads, statuses] = await Promise.all([
    prisma.lead.findMany({
      where: { lead_id: { in: leadIds.map((id) => parseInt(id)) } },
      select: { lead_id: true, lead_status_id: true },
    }),
    prisma.lead_status.findMany({
      select: { lead_status_id: true, lead_status_name: true },
    }),
  ]);
  const byId = new Map(statuses.map((s) => [s.lead_status_id, s]));
  if (isManager) {
    const back = leads.some((lead) => movesBack(byId.get(lead.lead_status_id), byId.get(toId)));
    return back ? badRequest('Please enter the reason for moving this lead back in the status remarks.') : null;
  }

  const repeated = leads.filter((lead) => toId === FOLLOW_UP && lead.lead_status_id === FOLLOW_UP);
  const repeats = await countFollowUpRepeats(repeated.map((lead) => lead.lead_id));
  for (const lead of leads) {
    const from = byId.get(lead.lead_status_id);
    const nextIds = rmNextStatusIds(from, repeats.get(lead.lead_id));
    if (nextIds.includes(toId)) continue;
    const nextNames = nextIds.map((id) => `"${byId.get(id)?.lead_status_name}"`).join(' or ');
    if (repeats.get(lead.lead_id) >= MAX_FOLLOW_UP_REPEATS) {
      return badRequest(
        `Follow Up can be repeated only ${MAX_FOLLOW_UP_REPEATS} times. This lead can now only be changed to ${nextNames}.`
      );
    }
    return badRequest(
      nextNames
        ? `"${from?.lead_status_name}" can only be changed to ${nextNames}.`
        : `"${from?.lead_status_name}" cannot be changed. Please contact your manager.`
    );
  }
  return null;
}
