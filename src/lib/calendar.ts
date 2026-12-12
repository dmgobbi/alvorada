export type MonthCursor = { y: number; m: number }; // m is 0-based

/** Cells for a month calendar starting on Sunday: leading/trailing nulls pad to whole weeks. */
export function monthGrid(year: number, month0: number): (number | null)[] {
  const first = new Date(year, month0, 1).getDay();
  const days = new Date(year, month0 + 1, 0).getDate();
  const cells: (number | null)[] = [...Array<null>(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function shiftMonth(c: MonthCursor, delta: number): MonthCursor {
  const d = new Date(c.y, c.m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
}
