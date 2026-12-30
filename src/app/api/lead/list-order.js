// Many leads were never edited and share an empty modified_at. Without a second rule the database may
// order those differently on every page, so a lead could show twice or not at all.
// Served by the index idx_lead_list_order (prisma/sql/add_performance_indexes.sql).
export const LEAD_LIST_ORDER = [{ modified_at: 'asc' }, { lead_id: 'desc' }];
