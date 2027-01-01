export const FOLLOW_UP = 3;
export const SITE_VISIT_DONE = 5;
export const SITE_PHOTO_MAX_MB = 10;

// The order a lead moves through. Shared by the status dropdown and the APIs.
//
//   New / Data Calling > In process > Follow Up > Site Visit Fixed
//     > Site Visit Done > Closed / Dead
//
// Steps can be skipped (a new lead can go straight to Dead), but only an admin
// can move a lead back or sideways, or a manager who gives a reason.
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

// Only Follow Up can be saved again and again, because customers change the date
// and time. A status outside the flow is not restricted.
export function canMoveStatus(from, to) {
  if (Number(from?.lead_status_id) === FOLLOW_UP && Number(to?.lead_status_id) === FOLLOW_UP) return true;
  const fromStage = statusStage(from);
  const toStage = statusStage(to);
  if (!fromStage || !toStage) return true;
  return toStage > fromStage;
}
