export const RULER_PITCH = 50;
export function rulerPosition(
  start: number,
  translation: number,
  count: number,
  vertical: boolean,
) {
  "worklet";
  return Math.max(
    0,
    Math.min(
      count - 1,
      start + (vertical ? translation : -translation) / RULER_PITCH,
    ),
  );
}
// One major graduation at the label, two minor ones toward each neighbor.
export function rulerTicks(index: number, count: number, vertical: boolean) {
  const first = vertical ? count - 1 : 0;
  const last = vertical ? 0 : count - 1;
  return [-20, -10, 0, 10, 20].filter(
    (offset) =>
      !(index === first && offset < 0) && !(index === last && offset > 0),
  );
}
export function rulerSpan(available: number) {
  // End a settled viewport between whole cells.
  const cells = Math.floor((available / RULER_PITCH - 1) / 2);
  return RULER_PITCH * (1 + 2 * Math.max(0, Math.min(3, cells)));
}
