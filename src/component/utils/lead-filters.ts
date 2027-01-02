// Filters the Manage Leads grid keeps in localStorage between visits.
const SAVED_FILTER_KEYS = [
  "lead_due_filter",
  "lead_assigned_to",
  "lead_status_id",
  "lead_search",
  "lead_page",
  "report_view",
  "report_lead_ids",
  "project_id",
  "from_date",
  "to_date",
];

export const clearSavedLeadFilters = () => {
  SAVED_FILTER_KEYS.forEach((key) => localStorage.removeItem(key));
};

// Opens the Manage Leads grid with exactly the leads a report counted.
export const openReportLeads = (leadIds?: number[]) => {
  clearSavedLeadFilters();
  localStorage.setItem("report_lead_ids", (leadIds ?? []).join(","));
  localStorage.setItem("report_view", "1");
  window.location.href = "/leads";
};

// Dashboard cards that open the grid (see api/lead/dashboard-card.js).
export const DASHBOARD_CARDS: Record<string, string> = {
  active: "Total Active Leads in CRM",
  calls_today: "Total Calls Done Today",
  leads_today: "Today Total Leads",
  svd: "SVD",
  closure: "Number of Closures done",
};
