/** UTC date helpers to avoid TZ drift on DATE-only fields (YYYY-MM-DD). */
export function parseDateOnlyUtc(value: string): Date {
  const [y, m, d] = value.split('-').map((p) => Number(p));
  if (!y || !m || !d) {
    throw new Error(`Invalid date: ${value}`);
  }
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateOnlyUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = `${d.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${d.getUTCDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function compareDateOnlyUtc(aIso: string, bIso: string): number {
  return parseDateOnlyUtc(aIso).getTime() - parseDateOnlyUtc(bIso).getTime();
}

export function addMonthsUtcPreserveDay(date: Date, months: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();

  const target = new Date(Date.UTC(y, m + months, 1));

  let day = d;
  const lastDayOfMonthUtc = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  if (day > lastDayOfMonthUtc) {
    day = lastDayOfMonthUtc;
  }
  return new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), day),
  );
}

export function addDaysUtcPreserve(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
