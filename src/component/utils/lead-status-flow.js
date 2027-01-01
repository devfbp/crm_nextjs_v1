// The order a lead moves through. Shared by the status dropdown and the APIs.
//
//   New / Data Calling > In process > Follow Up > Site Visit Fixed
//     > Site Visit Done > Closed / Dead
//
// Steps can be skipped (a new lead can go straight to Dead), but only an admin
// can move a lead back or sideways.
const STAGE_BY_ID = {
  1: 1, // New
  2: 2, // In process
  3: 3, // Follow Up
  4: 4, // Site Visit Fixed
  8: 4, // F2F Fixed
  5: 5, // Site Visit Done
  9: 5, // F2F Done
  6: 6, // Dead
  7: 6, // Closed
};

// Returns undefined for a status that is not part of the flow.
export function statusStage(status) {
  // Added from the Lead Status page, so its id differs between databases
  if (/^data\s*call/i.test(status?.lead_status_name?.trim() ?? "")) return 1;
  return STAGE_BY_ID[status?.lead_status_id];
}

// Keeping the same status is always allowed: that is how remarks and schedule
// dates are updated. A status outside the flow is not restricted.
export function canMoveStatus(from, to) {
  if (Number(from?.lead_status_id) === Number(to?.lead_status_id)) return true;
  const fromStage = statusStage(from);
  const toStage = statusStage(to);
  if (!fromStage || !toStage) return true;
  return toStage > fromStage;
}
