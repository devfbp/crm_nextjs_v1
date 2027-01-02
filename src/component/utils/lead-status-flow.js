export const FOLLOW_UP = 3;
export const SITE_VISIT_DONE = 5;
export const SITE_PHOTO_MAX_MB = 10;

// What an RM can change a status to is in the table lead_possible_status (see
// src/app/api/lead-status-rule.js). Admins can choose any status, and so can a
// manager, who must give a reason to move a lead back.

// The order of the statuses, to sort the dropdown and to see when a lead moves back.
const STAGE_BY_ID = {
  1: 1, // New
  2: 2, // In process
  [FOLLOW_UP]: 3,
  4: 4, // Site Visit Fixed
  8: 4, // F2F Fixed
  [SITE_VISIT_DONE]: 5,
  9: 5, // F2F Done
  6: 6, // Dead
  7: 6, // Closed
};

// Roles that can correct a wrong status by moving the lead back, with a reason.
// 3 = Manager. Admins (1, 2) are not restricted at all.
const MOVE_BACK_ROLE_IDS = [3];

export function canMoveBackWithReason(roleId) {
  return MOVE_BACK_ROLE_IDS.includes(Number(roleId));
}

// Returns undefined for a status that is not part of the flow.
export function statusStage(status) {
  // Added from the Lead Status page, so its id differs between databases
  if (/^data\s*call/i.test(status?.lead_status_name?.trim() ?? "")) return 1;
  return STAGE_BY_ID[status?.lead_status_id];
}

// Saving the same status again is not moving back.
export function movesBack(from, to) {
  if (from?.lead_status_id === to?.lead_status_id) return false;
  const fromStage = statusStage(from);
  const toStage = statusStage(to);
  return Boolean(fromStage && toStage && toStage <= fromStage);
}
