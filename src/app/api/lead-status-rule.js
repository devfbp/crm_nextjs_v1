import prisma from '../../../lib/prisma';
import { canMoveBackWithReason, canMoveStatus } from '@/component/utils/lead-status-flow';
import { getSessionFromToken } from './session';

// Returns a 400 response when a non-admin tries to move any of these leads back
// to an earlier status, otherwise null. Call it before saving. A manager can, when
// `reason` (the status remarks, kept in the lead's history) is filled in.
export async function denyBackwardStatus(leadIds, toStatusId, reason) {
  const roleId = getSessionFromToken()?.role_id;
  if ([1, 2].includes(roleId)) return null;
  const isManager = canMoveBackWithReason(roleId);
  if (isManager && String(reason ?? '').trim()) return null;
  const toId = parseInt(toStatusId);
  if (Number.isNaN(toId)) return null; // the save itself rejects this

  const [leads, statuses] = await Promise.all([
    prisma.lead.findMany({
      where: { lead_id: { in: leadIds.map((id) => parseInt(id)) } },
      select: { lead_status_id: true },
    }),
    prisma.lead_status.findMany({
      select: { lead_status_id: true, lead_status_name: true },
    }),
  ]);
  const byId = new Map(statuses.map((s) => [s.lead_status_id, s]));
  const to = byId.get(toId);
  const blocked = leads.find(
    (lead) =>
      !canMoveStatus(byId.get(lead.lead_status_id), to) &&
      // A manager keeping the same status is not moving the lead back
      !(isManager && lead.lead_status_id === toId)
  );
  if (!blocked) return null;
  if (isManager) {
    return Response.json(
      { success: false, message: 'Please enter the reason for moving this lead back in the status remarks.' },
      { status: 400 }
    );
  }

  const fromName = byId.get(blocked.lead_status_id)?.lead_status_name;
  return Response.json(
    {
      success: false,
      message: `Lead status cannot be changed from "${fromName}" to "${to?.lead_status_name}". Please contact an admin.`,
    },
    { status: 400 }
  );
}
