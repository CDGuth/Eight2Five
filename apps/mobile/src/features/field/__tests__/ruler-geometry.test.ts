import { rulerPosition, rulerTicks, rulerSpan } from "../ruler-geometry";
test.each([false, true])(
  "drag follows the finger continuously and stops at either end, vertical %s",
  (vertical) => {
    const sign = vertical ? 1 : -1;
    expect(rulerPosition(2, 12.5 * sign, 10, vertical)).toBe(2.25);
    expect(rulerPosition(2, 800 * sign, 10, vertical)).toBe(9);
    expect(rulerPosition(2, -800 * sign, 10, vertical)).toBe(0);
    expect(rulerTicks(vertical ? 9 : 0, 10, vertical)).toEqual([0, 10, 20]);
    expect(rulerTicks(vertical ? 0 : 9, 10, vertical)).toEqual([-20, -10, 0]);
    expect(rulerTicks(5, 10, vertical)).toEqual([-20, -10, 0, 10, 20]);
    expect(rulerTicks(0, 1, vertical)).toEqual([0]);
  },
);
test("ruler edges fall between labels", () => {
  expect(rulerSpan(375)).toBe(350);
  expect(rulerSpan(286)).toBe(250);
  expect(rulerSpan(224)).toBe(150);
});
