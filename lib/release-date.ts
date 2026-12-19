/**
 * Release dates are stored as text ("May 29, 2007") and picked with a date input
 * ("2007-05-29"). `new Date("2007-05-29")` reads that as midnight UTC, which is
 * the day before anywhere west of it, so the parts are read directly instead.
 */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const PICKER_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

const pad = (value: number) => String(value).padStart(2, "0");

/** "2007-05-29" to "May 29, 2007". Anything else gives "". */
export function formatReleaseDate(pickerValue: string): string {
  const match = PICKER_DATE.exec(pickerValue);
  if (!match) return "";
  const [, year, month, day] = match;
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${Number(day)}, ${Number(year)}` : "";
}

/** A stored release date as a date input wants it, or "" if it can't be read. */
export function toDateInputValue(stored: string): string {
  const match = PICKER_DATE.exec(stored);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const parsed = new Date(stored);
  if (isNaN(parsed.getTime())) return "";
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
}
