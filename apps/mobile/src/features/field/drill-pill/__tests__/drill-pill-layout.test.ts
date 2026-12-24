import { getDrillPillColumnMetrics } from "../drill-pill-layout";

describe("drill pill layout", () => {
  test.each([
    [360, false],
    [390, false],
    [600, true],
  ])("prioritizes a usable coordinate column at %ipx", (width, landscape) => {
    const metrics = getDrillPillColumnMetrics(width, landscape);
    const used =
      metrics.horizontalPadding * 2 +
      metrics.setToCountGap +
      metrics.countToMetricGap +
      metrics.metricToCoordinateGap +
      metrics.setWidth +
      metrics.countWidth +
      metrics.metricWidth +
      metrics.coordinateWidth;
    expect(used).toBeCloseTo(width);
    expect(metrics.coordinateWidth).toBeGreaterThanOrEqual(100);
  });

  test("scales visual typography from the iPhone 16e reference width with clamps", () => {
    expect(getDrillPillColumnMetrics(366, false).visualScale).toBe(1);
    expect(getDrillPillColumnMetrics(300, false).visualScale).toBe(0.85);
    expect(getDrillPillColumnMetrics(500, false).visualScale).toBe(1.15);
  });

  test.each([false, true])(
    "reserves the marker gutter without crowding coordinates (landscape %s)",
    (landscape) => {
      const metrics = getDrillPillColumnMetrics(390, landscape);
      expect(metrics.setWidth).toBeGreaterThanOrEqual(48);
      expect(metrics.coordinateWidth).toBeGreaterThan(160);
      expect(metrics.countToMetricGap).toBe(metrics.setToCountGap);
    },
  );
});
