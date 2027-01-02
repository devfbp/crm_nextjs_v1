import prisma from '../../../lib/prisma';
import { canMoveBackWithReason, movesBack } from '@/component/utils/lead-status-flow';
import { requestPermission } from './lead-status-request';
import { getSessionFromToken } from './session';

// Admins and managers. Everyone else follows the rules for RMs.
const NOT_RM_ROLE_IDS = [1, 2, 3];
const isRm = () => !NOT_RM_ROLE_IDS.includes(getSessionFromToken()?.role_id);

const badRequest = (message) => Response.json({ success: false, message }, { status: 400 });

// The steps RMs can take from these statuses. no_of_time 0 = no limit.
const findRules = (fromStatusIds) =>
  prisma.lead_possible_status.findMany({
    where: { from_status_id: { in: fromStatusIds }, flag: 0 },
    orderBy: { lead_possible_status_id: 'asc' },
  });

// How many times RMs have taken this step with each lead. Saving the same status
// again (Follow Up) is counted since the lead last came into that status.
// Returns a Map of lead_id -> times.
async function countUses(leadIds, rule) {
  const uses = new Map();
  if (!rule.no_of_time || leadIds.length === 0) return uses;
  const [entries, notRms] = await Promise.all([
    prisma.lead_status_entry.findMany({
      where: { lead_id: { in: leadIds }, to_status_id: rule.to_status_id, flag: 0 },
      select: { lead_id: true, from_status_id: true, created_by: true },
      orderBy: { lead_entry_id: 'asc' },
    }),
    prisma.user.findMany({
      where: { role_id: { in: NOT_RM_ROLE_IDS } },
      select: { user_id: true },
    }),
  ]);
  const notRmIds = new Set(notRms.map((user) => user.user_id));
  const isRepeat = rule.from_status_id === rule.to_status_id;
  for (const entry of entries) {
    if (entry.from_status_id !== rule.from_status_id) {
      if (isRepeat) uses.set(entry.lead_id, 0);
    } else if (!notRmIds.has(entry.created_by)) {
      uses.set(entry.lead_id, (uses.get(entry.lead_id) ?? 0) + 1);
    }
  }
  return uses;
}

const limitReached = (rule, used) => rule.no_of_time > 0 && used >= rule.no_of_time;

// For the lead form and the app: the statuses an RM can choose next. Returns
// undefined for admins and managers, who are not limited.
export async function getNextStatuses(lead) {
  if (!isRm()) return undefined;
  const rules = await findRules([lead.lead_status_id]);
  return Promise.all(
    rules.map(async (rule) => {
      const used = (await countUses([lead.lead_id], rule)).get(lead.lead_id) ?? 0;
      return {
        lead_status_id: rule.to_status_id,
        permission_need: rule.permission_need === 1,
        no_of_time: rule.no_of_time,
        used,
        allowed: !limitReached(rule, used),
      };
    })
  );
}

// Call it before saving. Returns null when the status can be saved, otherwise the
// response to send back: a 400 when the user cannot make this change, or, when it
// needs the manager's permission, a success that says the manager was asked. RMs
// follow lead_possible_status. A manager can choose any status, but moving a lead
// back needs a `reason` (the status remarks, kept in the lead's history).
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
      select: { lead_id: true, lead_status_id: true, lead_number: true, customer_name: true },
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

  const nameOf = (id) => byId.get(id)?.lead_status_name;
  const rules = await findRules([...new Set(leads.map((lead) => lead.lead_status_id))]);
  for (const lead of leads) {
    const possible = rules.filter((rule) => rule.from_status_id === lead.lead_status_id);
    const rule = possible.find((item) => item.to_status_id === toId);
    const others = possible
      .filter((item) => item !== rule)
      .map((item) => `"${nameOf(item.to_status_id)}"`)
      .join(' or ');
    if (!rule) {
      return badRequest(
        others
          ? `"${nameOf(lead.lead_status_id)}" can only be changed to ${others}.`
          : `"${nameOf(lead.lead_status_id)}" cannot be changed. Please contact your manager.`
      );
    }
    const used = (await countUses([lead.lead_id], rule)).get(lead.lead_id) ?? 0;
    if (limitReached(rule, used)) {
      return badRequest(
        `"${nameOf(toId)}" can be used only ${rule.no_of_time} times here. Please choose ${others || 'another status'}.`
      );
    }
    if (rule.permission_need === 1) {
      if (leads.length > 1) {
        return badRequest(`"${nameOf(toId)}" needs your manager's permission. Please update these leads one by one.`);
      }
      return requestPermission({
        lead,
        toStatusId: toId,
        fromName: nameOf(lead.lead_status_id),
        toName: nameOf(toId),
        reason: String(reason ?? '').trim(),
      });
    }
  }
  return null;
}

// Call it after a lead was saved: the manager has decided, or the RM moved on. Only
// an RM saving the same status again (a new follow-up date) keeps the request open.
export async function closeStatusRequest(leadId, fromStatusId, toStatusId) {
  if (isRm() && fromStatusId === toStatusId) return;
  await prisma.lead_status_request.updateMany({
    where: { lead_id: leadId, flag: 0 },
    data: { flag: 1, modified_at: new Date(), modified_by: getSessionFromToken()?.user_id ?? null },
  });
}
