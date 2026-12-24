import { getFieldOverlayMetrics } from "../field-overlay-layout";
const insets = { top: 24, right: 48, bottom: 20, left: 10 };
test.each([740, 844, 1000])(
  "landscape %i reserves space for the toolbar and vertical ruler",
  (width) => {
    const m = getFieldOverlayMetrics({
      width,
      height: 390,
      landscape: true,
      insets,
    });
    expect(
      m.hudWidth + (m.compact ? 285 : 345) + m.left + m.right,
    ).toBeLessThan(width);
    expect(m.left + m.liveWidth + 64 + m.right).toBeLessThan(width);
    expect(m.right).toBe(60);
    expect(m.rulerSpace + m.top + m.bottom + 62).toBe(390);
    expect(m.stickyBottomInset).toBeGreaterThan(m.bottom + 96);
  },
);
test.each([320, 360, 390, 420])(
  "portrait %i centers the ruler above guidance",
  (width) => {
    const m = getFieldOverlayMetrics({
      width,
      height: 740,
      landscape: false,
      insets: { ...insets, right: 10 },
    });
    expect(m.hudWidth).toBe(m.liveWidth);
    expect(m.left + m.rulerSpace + m.right).toBe(width);
    expect(m.stickyBottomInset).toBeGreaterThan(m.bottom + 108 + 60);
    expect(m.hudListMaxHeight + 142 + m.bottom + m.top).toBeLessThanOrEqual(
      740,
    );
  },
);

test("compact landscape places the toolbar below a full-width sheet", () => {
  const m = getFieldOverlayMetrics({
    width: 640,
    height: 390,
    landscape: true,
    insets,
  });
  expect(m.toolbarOffset).toBeGreaterThanOrEqual(80);
  expect(m.hudWidth + m.left + m.right).toBe(640);
  expect(m.rulerSpace + m.top + m.bottom + m.toolbarOffset + 62).toBe(390);
});
