const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const nameOf = (day: Date) => MONTHS[day.getUTCMonth()]!;
const shortOf = (day: Date) => (day.getUTCMonth() === 8 ? 'Sept' : nameOf(day).slice(0, 3));

export const number = (value: number, digits = 0) =>
  value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/*
 * Dates are written by hand, because a browser and the server that built the page do not always agree on the short names of months.
 * All of them are in UTC.
 */

/** 3 Feb 2026 */
export function date(time: number | string) {
  const day = new Date(time);
  return `${day.getUTCDate()} ${shortOf(day)} ${day.getUTCFullYear()}`;
}

/** 3 February */
export function dayOfYear(time: number | string) {
  const day = new Date(time);
  return `${day.getUTCDate()} ${nameOf(day)}`;
}

/** Feb 2026 */
export function month(time: number | string) {
  const day = new Date(time);
  return `${shortOf(day)} ${day.getUTCFullYear()}`;
}

/** February 2026 */
export function wholeMonth(time: number | string) {
  const day = new Date(time);
  return `${nameOf(day)} ${day.getUTCFullYear()}`;
}

/** 20:00 */
export const hour = (time: number | string) => new Date(time).toISOString().slice(11, 16);
