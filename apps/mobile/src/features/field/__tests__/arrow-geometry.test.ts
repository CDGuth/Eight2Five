import { sweptArrow } from "../arrow-geometry";
const here = { xMeters: 0, yMeters: 0 };
test("a stationary performer has no movement arrow", () => {
  expect(sweptArrow(here, here, "director")).toBeNull();
});
test("the arrow follows the camera perspective", () => {
  const target = { xMeters: -2, yMeters: 1 };
  const a = sweptArrow(here, target, "performer")!;
  const b = sweptArrow(here, target, "director")!;
  expect(a.top[0][0]).toBeGreaterThan(0);
  expect(a.top[0][1]).toBeGreaterThan(0);
  expect(b.top[0][0]).toBeLessThan(0);
  expect(b.top[0][1]).toBeLessThan(0);
});
test("all bearings project finite faces with continuous shading", () => {
  for (let angle = 0; angle < Math.PI * 2; angle += 0.01) {
    const arrow = sweptArrow(
      here,
      { xMeters: Math.cos(angle), yMeters: Math.sin(angle) },
      "performer",
    )!;
    expect(arrow.sides.length).toBeGreaterThan(0);
    for (const face of arrow.sides) {
      expect(face.points.flat().every(Number.isFinite)).toBe(true);
      expect(face.shade).toBeGreaterThan(0);
      expect(face.shade).toBeLessThan(1);
    }
  }
});
