import { isLeadNumber } from "../lead-number";

// `_` and `%` match anything in a database search; "2027_JAN" must mean just that.
const contains = (text) => ({ contains: text.replace(/[\\%_]/g, '\\$&') });

// The leads_view filter for the search box: lead number, customer name or mobile.
export function leadSearchWhere(search) {
  // A complete number is one lead: found through its index instead of reading every lead
  if (isLeadNumber(search)) return { lead_number: search };

  const where = [
    { lead_number: contains(search) },
    { customer_name: contains(search) },
    { mobile_no: contains(search) },
  ];
  // A pasted number such as "+91 98765-43210" also finds 9876543210
  const digits = search.replace(/\D/g, '');
  if (/^[\d\s()+-]+$/.test(search) && digits.length >= 5) {
    const number = digits.length > 10 ? digits.replace(/^(0091|91|0)(?=\d{10}$)/, '') : digits;
    if (number !== search) where.push({ mobile_no: contains(number) });
  }
  return { OR: where };
}
