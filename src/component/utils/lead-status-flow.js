export const FOLLOW_UP = 3;
export const SITE_VISIT_DONE = 5;
export const SITE_PHOTO_MAX_MB = 10;
export const MAX_FOLLOW_UP_REPEATS = 5;

// What an RM can change each status to: one step at a time. Shared by the status
// dropdown and the APIs. Admins can choose any status, and so can a manager, who
// must give a reason to move a lead back.
const RM_NEXT_STATUS_IDS = {
  1: [2], // New > In process
  2: [FOLLOW_UP], // In process > Follow Up
  [FOLLOW_UP]: [FOLLOW_UP, 4], // Follow Up > Follow Up (MAX_FOLLOW_UP_REPEATS times) or Site Visit Fixed
  4: [SITE_VISIT_DONE], // Site Visit Fixed > Site Visit Done
  [SITE_VISIT_DONE]: [7, 6], // Site Visit Done > Closed or Dead
  // F2F is not one of the steps. These only let an RM finish a lead that is already there.
  8: [9], // F2F Fixed > F2F Done
  9: [7, 6], // F2F Done > Closed or Dead
};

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

// The statuses an RM can choose next. followUpRepeats: how many times RMs have
// already saved this lead as Follow Up again.
export function rmNextStatusIds(from, followUpRepeats = 0) {
  // Data Calling is a starting status, like New
  const fromId = statusStage(from) === 1 ? 1 : from?.lead_status_id;
  const nextIds = RM_NEXT_STATUS_IDS[fromId] ?? [];
  return followUpRepeats < MAX_FOLLOW_UP_REPEATS ? nextIds : nextIds.filter((id) => id !== FOLLOW_UP);
}

// Saving the same status again is not moving back.
export function movesBack(from, to) {
  if (from?.lead_status_id === to?.lead_status_id) return false;
  const fromStage = statusStage(from);
  const toStage = statusStage(to);
  return Boolean(fromStage && toStage && toStage <= fromStage);
}
