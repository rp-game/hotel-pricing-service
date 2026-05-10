/**
 * Date helpers for rate plan auto-extension.
 * All dates are YYYY-MM-DD strings (DB `date` columns).
 * "today" computed in Asia/Ho_Chi_Minh to align with hotel operations.
 */

const ICT_OFFSET_HOURS = 7;

export function todayIctIso(): string {
  const now = new Date();
  const ict = new Date(now.getTime() + ICT_OFFSET_HOURS * 3600_000);
  return ict.toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`).getTime();
  const db = new Date(`${b}T00:00:00Z`).getTime();
  return Math.round((da - db) / 86_400_000);
}

export function minIso(a: string, b: string): string {
  return a <= b ? a : b;
}

export function maxIso(a: string, b: string): string {
  return a >= b ? a : b;
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

/**
 * Subtract list of blackout intervals from [start, end].
 * Returns list of remaining segments [start_i, end_i].
 */
export function subtractBlackouts(
  start: string,
  end: string,
  blackouts: Array<{ startDate: string; endDate: string }>,
): Array<{ start: string; end: string }> {
  if (start > end) return [];
  const sorted = [...blackouts]
    .filter((b) => b.startDate <= end && b.endDate >= start)
    .map((b) => ({ start: maxIso(b.startDate, start), end: minIso(b.endDate, end) }))
    .sort((a, b) => (a.start < b.start ? -1 : 1));

  const segments: Array<{ start: string; end: string }> = [];
  let cursor = start;
  for (const b of sorted) {
    if (cursor < b.start) {
      segments.push({ start: cursor, end: addDaysIso(b.start, -1) });
    }
    if (addDaysIso(b.end, 1) > cursor) {
      cursor = addDaysIso(b.end, 1);
    }
  }
  if (cursor <= end) segments.push({ start: cursor, end });
  return segments.filter((s) => s.start <= s.end);
}

/**
 * ISO day-of-week: Monday=1 .. Sunday=7.
 */
export function isoDow(iso: string): number {
  const d = new Date(`${iso}T00:00:00Z`);
  const js = d.getUTCDay(); // Sun=0..Sat=6
  return js === 0 ? 7 : js;
}

/**
 * Return the Monday (ISO start) of the week containing `iso`.
 */
export function mondayOfWeekIso(iso: string): string {
  const dow = isoDow(iso);
  return addDaysIso(iso, -(dow - 1));
}

export function formatDateLabel(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
