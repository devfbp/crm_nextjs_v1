import prisma from '../../../lib/prisma';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const INDIA_OFFSET_MS = 330 * 60 * 1000;
const MAX_TRIES = 10;

// A complete lead number, e.g. 2027_JAN_007 (capital or small letters).
export const isLeadNumber = (text) => /^\d{4}_[a-z]{3}_\d{3,}$/i.test(text);

// "2027_JAN_": the month in India, whatever time zone the server runs in.
function monthPrefix(date) {
  const india = new Date(date.getTime() + INDIA_OFFSET_MS);
  return `${india.getUTCFullYear()}_${MONTHS[india.getUTCMonth()]}_`;
}

// The next free number, e.g. 2027_JAN_007. Compared as numbers, because as text
// "999" comes after "1000". Deleted leads keep theirs, so none is used twice.
async function nextLeadNumber(date) {
  const prefix = monthPrefix(date);
  const pattern = prefix.replaceAll('_', '\\_') + '%'; // a bare _ matches any character
  const [row] = await prisma.$queryRaw`
    SELECT MAX(CAST(SUBSTRING(lead_number, 10) AS UNSIGNED)) AS last_count
    FROM \`lead\` WHERE lead_number LIKE ${pattern}`;
  return prefix + String(Number(row?.last_count ?? 0) + 1).padStart(3, '0');
}

// Use this instead of prisma.lead.create(), so every new lead gets a number.
// When someone else takes the number first, the unique index (see
// prisma/sql/backfill_lead_numbers.sql) rejects ours and the next one is tried.
export async function createLead(data) {
  for (let attempt = 1; ; attempt++) {
    const lead_number = await nextLeadNumber(data.created_at);
    try {
      return await prisma.lead.create({ data: { ...data, lead_number } });
    } catch (error) {
      if (error?.code !== 'P2002' || attempt === MAX_TRIES) throw error;
    }
  }
}
