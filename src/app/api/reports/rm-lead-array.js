// Shared by the RM report routes (not a route itself: only route.js files are).
import prisma from '../../../../lib/prisma';

const NAME_COLUMN = { leads_view: 'assigned_to', lead_status_entry_view: 'user_name' };

const OPERATORS = { gte: '>=', lte: '<=', lt: '<', not: '<>', in: 'IN', notIn: 'NOT IN' };

// Turns the simple filters the report routes build into SQL text with "?" for every value; the
// values are added to `values` and sent separately. Column names come from the routes' own code,
// never from a request. (Not Prisma.sql: its pieces are only recognised by the Prisma client of the
// same bundle, and all routes share one client.)
function toSql(where, values) {
  const parts = Object.entries(where).map(([column, filter]) => {
    if (column === 'OR') return `(${filter.map((option) => toSql(option, values)).join(' OR ')})`;
    if (filter === null) return `${column} IS NULL`;
    const tests = typeof filter === 'object' ? Object.entries(filter) : [['equals', filter]];
    return tests.map(([name, value]) => {
      const operator = name === 'equals' ? '=' : OPERATORS[name];
      if (!operator) throw new Error(`Unsupported report filter: ${column}.${name}`);
      if (Array.isArray(value)) {
        values.push(...value);
        return `${column} ${operator} (${value.map(() => '?').join(', ')})`;
      }
      values.push(value);
      return `${column} ${operator} ?`;
    }).join(' AND ');
  });
  return `(${parts.join(' AND ')})`;
}

// The leads per RM, most leads first. The database does the grouping: a month of calls is over
// 40,000 rows, and loading them all just to group them here took most of the report's time.
//   data:        [{ rm_user_id, <name column>, _count: { lead_id } }]
//   rmLeadArray: index = rm_user_id, value = that RM's lead ids
export async function getLeadsByRm(view, where) {
  const nameColumn = NAME_COLUMN[view];
  const values = [];
  const groups = await prisma.$queryRawUnsafe(
    `SELECT rm_user_id, ${nameColumn} AS name, COUNT(*) AS total, JSON_ARRAYAGG(lead_id) AS lead_ids
     FROM ${view}
     WHERE ${toSql(where, values)}
     GROUP BY rm_user_id, ${nameColumn}`,
    ...values
  );
  // Sorted here and not with ORDER BY: MySQL would sort the long lead id lists along with the
  // totals, and stops with "Out of sort memory" when one RM has tens of thousands of leads.
  groups.sort((a, b) => Number(b.total) - Number(a.total));

  const rmLeadArray = [];
  const data = groups.map((group) => {
    rmLeadArray[group.rm_user_id] = group.lead_ids;
    return {
      _count: { lead_id: Number(group.total) },
      rm_user_id: group.rm_user_id,
      [nameColumn]: group.name,
    };
  });
  return { data, rmLeadArray };
}
