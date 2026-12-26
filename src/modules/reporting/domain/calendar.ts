/*
 * Calendar months over org dates (YYYY-MM-DD strings, no time zone): what the overview compares.
 */

const pad = (n: number) => String(n).padStart(2, '0');

function split(date: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Expected YYYY-MM-DD, got ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** The month `offset` months from the one `date` is in, as YYYY-MM. */
export function monthOf(date: string, offset = 0): string {
  const { year, month } = split(date);
  const index = year * 12 + (month - 1) + offset;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** The `count` months ending with the month of `date`, oldest first. */
export function monthsEndingWith(date: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => monthOf(date, i - count + 1));
}

/** The same day one month earlier, or that month's last day when it is shorter (31 March: 28 or 29 February). */
export function sameDayLastMonth(date: string): string {
  const previous = monthOf(date, -1);
  const { year, month } = split(`${previous}-01`);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${previous}-${pad(Math.min(split(date).day, lastDay))}`;
}

/** `date` moved back by whole days. */
export function daysBefore(date: string, days: number): string {
  const { year, month, day } = split(date);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}
