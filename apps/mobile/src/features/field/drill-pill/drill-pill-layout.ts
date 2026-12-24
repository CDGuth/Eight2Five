const DRILL_PILL_REFERENCE_WIDTH = 366;
const MIN_VISUAL_SCALE = 0.85;
const MAX_VISUAL_SCALE = 1.15;

export interface DrillPillColumnMetrics {
  readonly visualScale: number;
  readonly horizontalPadding: number;
  readonly setToCountGap: number;
  readonly countToMetricGap: number;
  readonly metricToCoordinateGap: number;
  readonly coordinateChevronGap: number;
  readonly setWidth: number;
  readonly countWidth: number;
  readonly metricWidth: number;
  readonly coordinateWidth: number;
}

export function getDrillPillColumnMetrics(
  width: number,
  landscape: boolean,
): DrillPillColumnMetrics {
  const compact = width < 380 || landscape;
  const visualScale = Math.min(
    MAX_VISUAL_SCALE,
    Math.max(MIN_VISUAL_SCALE, width / DRILL_PILL_REFERENCE_WIDTH),
  );
  const horizontalPadding = compact ? 10 : 14;
  const setToCountGap = 6;
  const countToMetricGap = 6;
  const metricToCoordinateGap = 6;
  const coordinateChevronGap = 4;
  const totalGaps = setToCountGap + countToMetricGap + metricToCoordinateGap;
  const setWidth = Math.round(49 * visualScale);
  const countWidth = Math.round(55 * visualScale);
  const metricWidth = Math.round(60 * visualScale);
  return {
    visualScale,
    horizontalPadding,
    setToCountGap,
    countToMetricGap,
    metricToCoordinateGap,
    coordinateChevronGap,
    setWidth,
    countWidth,
    metricWidth,
    coordinateWidth: Math.max(
      0,
      width -
        horizontalPadding * 2 -
        totalGaps -
        setWidth -
        countWidth -
        metricWidth,
    ),
  };
}
