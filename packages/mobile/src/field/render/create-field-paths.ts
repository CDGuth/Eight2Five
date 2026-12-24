import {
  drillGridToPhysicalPoint,
  physicalPointToDrillGrid,
} from "@eight2five/drill-schema";

import {
  DEFAULT_FIELD_GRID_PERIMETER_YARD_LINE_COUNT,
  FIELD_YARD_LINE_SPACING_YARDS,
} from "../camera/field-camera-policy";
import {
  STANDARD_HIGH_SCHOOL_FIELD_TEMPLATE,
  type StandardFootballFieldTemplate,
} from "../template";
import { STANDARD_STEPS_PER_FIVE_YARDS, yardsToMeters } from "../units";

const PATH_NUMBER_PRECISION = 1_000_000;
const COORDINATE_EPSILON = 1e-9;
const FOUR_STEP_INTERVAL = 4;

export interface FieldPathExtent {
  readonly minXMeters: number;
  readonly maxXMeters: number;
  readonly minYMeters: number;
  readonly maxYMeters: number;
}

export interface MarchingGridPathMetadata {
  readonly spacingSteps: 1;
  readonly verticalLineCount: number;
  readonly horizontalLineCount: number;
}

export interface PerimeterMarchingGridPathMetadata
  extends MarchingGridPathMetadata {
  readonly clippedByFieldBackground: true;
}

export interface FourStepGridPathMetadata {
  readonly spacingSteps: 4;
  readonly verticalSubdivisionCount: number;
  readonly horizontalSubdivisionCount: number;
  readonly segmentCount: number;
  readonly clippedToField: true;
}

export interface PerimeterFourStepGridPathMetadata {
  readonly spacingSteps: 4;
  readonly verticalSubdivisionCount: number;
  readonly horizontalSubdivisionCount: number;
  readonly segmentCount: number;
  readonly clippedByFieldBackground: true;
}

export interface PerimeterBoundaryPathMetadata {
  readonly segmentCount: 1;
  readonly usesFourStepStyle: boolean;
}

export interface YardLinesPathMetadata {
  readonly lineCount: number;
}

export interface HashMarksPathMetadata {
  readonly spacingMeters: number;
  readonly tickLengthMeters: number;
  readonly rowCount: 2;
  readonly ticksPerRow: number;
  readonly tickCount: number;
}

export interface HashGuideLinesPathMetadata {
  readonly lineCount: 0;
}

export interface SidelineHashMarksPathMetadata {
  readonly spacingMeters: number;
  readonly markLengthMeters: number;
  readonly insetFromSidelineMeters: number;
  readonly rowCount: 2;
  readonly marksPerRow: number;
  readonly markCount: number;
}

export interface BoundaryPathMetadata {
  readonly segmentCount: 1;
}

export interface FieldPathCounts {
  readonly stepGrid: MarchingGridPathMetadata;
  readonly perimeterStepGrid: PerimeterMarchingGridPathMetadata;
  readonly perimeterFourStepGrid: PerimeterFourStepGridPathMetadata;
  readonly perimeterBoundary: PerimeterBoundaryPathMetadata;
  readonly fourStepGrid: FourStepGridPathMetadata;
  readonly yardLines: YardLinesPathMetadata;
  readonly hashMarks: HashMarksPathMetadata;
  readonly hashGuideLines: HashGuideLinesPathMetadata;
  readonly sidelineHashMarks: SidelineHashMarksPathMetadata;
  readonly boundary: BoundaryPathMetadata;
}

/** Immutable world-space geometry projected from the active marching field. */
export interface FieldPaths {
  /** One marching-grid step, clipped to the physical field. */
  readonly stepGridPath: string;
  /** One marching-grid step across the configured field perimeter. */
  readonly perimeterStepGridPath: string;
  /** Four marching-grid steps across the configured field perimeter. */
  readonly perimeterFourStepGridPath: string;
  /** Outer edge around the configured perimeter grid. */
  readonly perimeterBoundaryPath: string;
  /** Whether the outer edge lands on a standard four-step interval. */
  readonly perimeterBoundaryUsesFourStepStyle: boolean;
  /** Four marching-grid steps, clipped to the physical field. */
  readonly fourStepGridPath: string;
  readonly yardLinesPath: string;
  /** Inbounds hashes between yard lines that remain visible with auxiliaries off. */
  readonly hashMarksPath: string;
  readonly hashGuideLinesPath: string;
  readonly sidelineHashMarksPath: string;
  readonly boundaryPath: string;
  readonly fieldExtent: FieldPathExtent;
  readonly gridExtent: FieldPathExtent;
  readonly stepGridSpacingSteps: 1;
  readonly fourStepGridSpacingSteps: 4;
  readonly extents: {
    readonly field: FieldPathExtent;
    readonly grid: FieldPathExtent;
  };
  readonly counts: FieldPathCounts;

  readonly stepGrid: string;
  readonly perimeterStepGrid: string;
  readonly perimeterFourStepGrid: string;
  readonly perimeterBoundary: string;
  readonly fourStepGrid: string;
  readonly yardLines: string;
  readonly hashMarks: string;
  readonly hashGuideLines: string;
  readonly sidelineHashMarks: string;
  readonly boundary: string;
}

const PATH_CACHE = new WeakMap<
  StandardFootballFieldTemplate,
  Map<number, FieldPaths>
>();

/**
 * Project the active drill schema's marching grid onto the exact physical
 * football geometry. Grid steps are abstract drill coordinates; they are not
 * assumed to equal 22.5 physical inches on both axes.
 */
export function createFieldPaths(
  template: StandardFootballFieldTemplate = STANDARD_HIGH_SCHOOL_FIELD_TEMPLATE,
  perimeterYardLineCount = DEFAULT_FIELD_GRID_PERIMETER_YARD_LINE_COUNT,
): FieldPaths {
  const normalizedPerimeterYardLineCount = Math.max(
    0,
    Math.floor(perimeterYardLineCount),
  );
  const templateCache = PATH_CACHE.get(template);
  const cached = templateCache?.get(normalizedPerimeterYardLineCount);
  if (cached) return cached;

  const fieldExtent = freezeExtent({
    minXMeters: template.bounds.minXMeters,
    maxXMeters: template.bounds.maxXMeters,
    minYMeters: template.bounds.minYMeters,
    maxYMeters: template.bounds.maxYMeters,
  });
  const gridPaddingMeters = yardsToMeters(
    normalizedPerimeterYardLineCount * FIELD_YARD_LINE_SPACING_YARDS,
  );
  const gridExtent = freezeExtent({
    minXMeters: fieldExtent.minXMeters - gridPaddingMeters,
    maxXMeters: fieldExtent.maxXMeters + gridPaddingMeters,
    minYMeters: fieldExtent.minYMeters - gridPaddingMeters,
    maxYMeters: fieldExtent.maxYMeters + gridPaddingMeters,
  });

  const marchingBounds = template.fieldDefinition.marchingGrid.bounds;
  const stepGridXSteps = integerCoordinates(
    marchingBounds.minXSteps,
    marchingBounds.maxXSteps,
  );
  const stepGridYSteps = integerCoordinates(
    marchingBounds.minYSteps,
    marchingBounds.maxYSteps,
  );
  const stepGridPath = gridPathFromSteps(
    template,
    stepGridXSteps,
    stepGridYSteps,
    fieldExtent,
  );

  const perimeterGridBounds = physicalExtentToGridBounds(template, gridExtent);
  const perimeterXSteps = integerCoordinates(
    Math.floor(perimeterGridBounds.minXSteps),
    Math.ceil(perimeterGridBounds.maxXSteps),
  );
  const perimeterYSteps = integerCoordinates(
    Math.floor(perimeterGridBounds.minYSteps),
    Math.ceil(perimeterGridBounds.maxYSteps),
  );
  const perimeterStepGridPath = gridPathFromSteps(
    template,
    perimeterXSteps,
    perimeterYSteps,
    gridExtent,
  );
  const perimeterFourStepXSteps = alignedStepIntervalCoordinates(
    perimeterGridBounds.minXSteps,
    perimeterGridBounds.maxXSteps,
    FOUR_STEP_INTERVAL,
    marchingBounds.minXSteps,
  );
  const perimeterFourStepYSteps = alignedStepIntervalCoordinates(
    perimeterGridBounds.minYSteps,
    perimeterGridBounds.maxYSteps,
    FOUR_STEP_INTERVAL,
    marchingBounds.minYSteps,
  );
  const perimeterFourStepGridPath = gridPathFromSteps(
    template,
    perimeterFourStepXSteps,
    perimeterFourStepYSteps,
    gridExtent,
  );
  const perimeterBoundaryPath = rectanglePath(gridExtent);
  const perimeterPaddingSteps =
    normalizedPerimeterYardLineCount * STANDARD_STEPS_PER_FIVE_YARDS;
  const perimeterBoundaryUsesFourStepStyle = isMultipleOfSpacing(
    perimeterPaddingSteps,
    FOUR_STEP_INTERVAL,
  );

  const fourStepXSteps = stepIntervalCoordinates(
    marchingBounds.minXSteps,
    marchingBounds.maxXSteps,
    FOUR_STEP_INTERVAL,
  );
  const fourStepYSteps = stepIntervalCoordinates(
    marchingBounds.minYSteps,
    marchingBounds.maxYSteps,
    FOUR_STEP_INTERVAL,
  );
  const fourStepGridPath = gridPathFromSteps(
    template,
    fourStepXSteps,
    fourStepYSteps,
    fieldExtent,
  );

  const yardLinesPath = template.yardLines
    .map((line) =>
      verticalSegment(
        line.coordinateMeters,
        fieldExtent.minYMeters,
        fieldExtent.maxYMeters,
      ),
    )
    .join(" ");

  const hashYCoordinates = [
    template.frontHashLine.coordinateMeters,
    template.backHashLine.coordinateMeters,
  ] as const;
  const inboundsMarkings = template.fieldDefinition.markings.inboundsHashMarks;
  const hashMarks: string[] = [];
  // The two hash rows share a one-yard cadence, skipping painted lines.
  const betweenYardLines = (spacing: number) =>
    spacedInteriorCoordinates(
      fieldExtent.minXMeters,
      fieldExtent.maxXMeters,
      spacing,
    ).filter(
      (xMeters) =>
        !isMultipleOfSpacing(
          xMeters - fieldExtent.minXMeters,
          template.dimensions.fiveYardLineSpacingMeters,
        ),
    );
  const inboundsXCoordinates = betweenYardLines(inboundsMarkings.spacingMeters);
  for (const yMeters of hashYCoordinates) {
    for (const xMeters of inboundsXCoordinates) {
      hashMarks.push(
        verticalSegment(
          xMeters,
          yMeters - inboundsMarkings.lengthMeters / 2,
          yMeters + inboundsMarkings.lengthMeters / 2,
        ),
      );
    }
  }
  const hashMarksPath = hashMarks.join(" ");
  // A football hash is a sequence of discrete two-foot ticks, never a
  // continuous guide line across the field. Keep the legacy path slot empty
  // so older render consumers cannot accidentally resurrect that artifact.
  const hashGuideLinesPath = "";

  const sidelineMarkings = template.fieldDefinition.markings.sidelineHashMarks;
  const sidelineXCoordinates = betweenYardLines(sidelineMarkings.spacingMeters);
  const sidelineHashMarks: string[] = [];
  for (const xMeters of sidelineXCoordinates) {
    const frontStart =
      fieldExtent.minYMeters + sidelineMarkings.insetFromSidelineMeters;
    const backStart =
      fieldExtent.maxYMeters - sidelineMarkings.insetFromSidelineMeters;
    sidelineHashMarks.push(
      verticalSegment(
        xMeters,
        frontStart,
        frontStart + sidelineMarkings.lengthMeters,
      ),
      verticalSegment(
        xMeters,
        backStart - sidelineMarkings.lengthMeters,
        backStart,
      ),
    );
  }
  const sidelineHashMarksPath = sidelineHashMarks.join(" ");

  const boundaryPath = rectanglePath(fieldExtent);
  const extents = Object.freeze({ field: fieldExtent, grid: gridExtent });
  const counts: FieldPathCounts = Object.freeze({
    stepGrid: Object.freeze({
      spacingSteps: 1,
      verticalLineCount: stepGridXSteps.length,
      horizontalLineCount: stepGridYSteps.length,
    }),
    perimeterStepGrid: Object.freeze({
      spacingSteps: 1,
      verticalLineCount: perimeterXSteps.length,
      horizontalLineCount: perimeterYSteps.length,
      clippedByFieldBackground: true,
    }),
    perimeterFourStepGrid: Object.freeze({
      spacingSteps: 4,
      verticalSubdivisionCount: perimeterFourStepXSteps.length,
      horizontalSubdivisionCount: perimeterFourStepYSteps.length,
      segmentCount:
        perimeterFourStepXSteps.length + perimeterFourStepYSteps.length,
      clippedByFieldBackground: true,
    }),
    perimeterBoundary: Object.freeze({
      segmentCount: 1,
      usesFourStepStyle: perimeterBoundaryUsesFourStepStyle,
    }),
    fourStepGrid: Object.freeze({
      spacingSteps: 4,
      verticalSubdivisionCount: fourStepXSteps.length,
      horizontalSubdivisionCount: fourStepYSteps.length,
      segmentCount: fourStepXSteps.length + fourStepYSteps.length,
      clippedToField: true,
    }),
    yardLines: Object.freeze({ lineCount: template.yardLines.length }),
    hashMarks: Object.freeze({
      spacingMeters: inboundsMarkings.spacingMeters,
      tickLengthMeters: inboundsMarkings.lengthMeters,
      rowCount: 2,
      ticksPerRow: inboundsXCoordinates.length,
      tickCount: hashMarks.length,
    }),
    hashGuideLines: Object.freeze({ lineCount: 0 }),
    sidelineHashMarks: Object.freeze({
      spacingMeters: sidelineMarkings.spacingMeters,
      markLengthMeters: sidelineMarkings.lengthMeters,
      insetFromSidelineMeters: sidelineMarkings.insetFromSidelineMeters,
      rowCount: 2,
      marksPerRow: sidelineXCoordinates.length,
      markCount: sidelineHashMarks.length,
    }),
    boundary: Object.freeze({ segmentCount: 1 }),
  });

  const paths: FieldPaths = Object.freeze({
    stepGridPath,
    perimeterStepGridPath,
    perimeterFourStepGridPath,
    perimeterBoundaryPath,
    perimeterBoundaryUsesFourStepStyle,
    fourStepGridPath,
    yardLinesPath,
    hashMarksPath,
    hashGuideLinesPath,
    sidelineHashMarksPath,
    boundaryPath,
    fieldExtent,
    gridExtent,
    stepGridSpacingSteps: 1,
    fourStepGridSpacingSteps: 4,
    extents,
    counts,
    stepGrid: stepGridPath,
    perimeterStepGrid: perimeterStepGridPath,
    perimeterFourStepGrid: perimeterFourStepGridPath,
    perimeterBoundary: perimeterBoundaryPath,
    fourStepGrid: fourStepGridPath,
    yardLines: yardLinesPath,
    hashMarks: hashMarksPath,
    hashGuideLines: hashGuideLinesPath,
    sidelineHashMarks: sidelineHashMarksPath,
    boundary: boundaryPath,
  });
  const cache = templateCache ?? new Map<number, FieldPaths>();
  cache.set(normalizedPerimeterYardLineCount, paths);
  if (!templateCache) PATH_CACHE.set(template, cache);
  return paths;
}

export const buildFieldPaths = createFieldPaths;

function gridPathFromSteps(
  template: StandardFootballFieldTemplate,
  xSteps: readonly number[],
  ySteps: readonly number[],
  extent: FieldPathExtent,
): string {
  return [
    ...xSteps.map((step) =>
      verticalSegment(
        projectXStep(template, step),
        extent.minYMeters,
        extent.maxYMeters,
      ),
    ),
    ...ySteps.map((step) =>
      horizontalSegment(
        extent.minXMeters,
        projectYStep(template, step),
        extent.maxXMeters,
      ),
    ),
  ].join(" ");
}

function projectXStep(
  template: StandardFootballFieldTemplate,
  xSteps: number,
): number {
  return drillGridToPhysicalPoint(
    {
      xSteps,
      ySteps: template.fieldDefinition.marchingGrid.bounds.minYSteps,
    },
    template.fieldDefinition,
  ).xMeters;
}

function projectYStep(
  template: StandardFootballFieldTemplate,
  ySteps: number,
): number {
  return drillGridToPhysicalPoint(
    {
      xSteps: 0,
      ySteps,
    },
    template.fieldDefinition,
  ).yMeters;
}

function physicalExtentToGridBounds(
  template: StandardFootballFieldTemplate,
  extent: FieldPathExtent,
) {
  const field = template.fieldDefinition;
  const xMin = physicalPointToDrillGrid(
    { xMeters: extent.minXMeters, yMeters: template.bounds.minYMeters },
    field,
  ).xSteps;
  const xMax = physicalPointToDrillGrid(
    { xMeters: extent.maxXMeters, yMeters: template.bounds.minYMeters },
    field,
  ).xSteps;
  const yMin = physicalPointToDrillGrid(
    { xMeters: 0, yMeters: extent.minYMeters },
    field,
  ).ySteps;
  const yMax = physicalPointToDrillGrid(
    { xMeters: 0, yMeters: extent.maxYMeters },
    field,
  ).ySteps;
  return { minXSteps: xMin, maxXSteps: xMax, minYSteps: yMin, maxYSteps: yMax };
}

function integerCoordinates(
  minimum: number,
  maximum: number,
): readonly number[] {
  const start = Math.ceil(minimum - COORDINATE_EPSILON);
  const end = Math.floor(maximum + COORDINATE_EPSILON);
  const coordinates: number[] = [];
  for (let value = start; value <= end; value += 1) coordinates.push(value);
  return Object.freeze(coordinates);
}

function stepIntervalCoordinates(
  minimum: number,
  maximum: number,
  interval: number,
): readonly number[] {
  const coordinates: number[] = [];
  for (
    let value = minimum;
    value <= maximum + COORDINATE_EPSILON;
    value += interval
  ) {
    coordinates.push(value);
  }
  if (
    coordinates.length === 0 ||
    Math.abs(coordinates[coordinates.length - 1] - maximum) > COORDINATE_EPSILON
  ) {
    coordinates.push(maximum);
  }
  return Object.freeze(coordinates);
}

function alignedStepIntervalCoordinates(
  minimum: number,
  maximum: number,
  interval: number,
  origin: number,
): readonly number[] {
  const startIndex = Math.ceil(
    (minimum - origin - COORDINATE_EPSILON) / interval,
  );
  const endIndex = Math.floor(
    (maximum - origin + COORDINATE_EPSILON) / interval,
  );
  const coordinates: number[] = [];
  for (let index = startIndex; index <= endIndex; index += 1) {
    coordinates.push(origin + index * interval);
  }
  return Object.freeze(coordinates);
}

function spacedInteriorCoordinates(
  minimum: number,
  maximum: number,
  spacing: number,
): readonly number[] {
  const coordinates: number[] = [];
  for (
    let coordinate = minimum + spacing;
    coordinate < maximum - COORDINATE_EPSILON;
    coordinate += spacing
  ) {
    coordinates.push(coordinate);
  }
  return coordinates;
}

function isMultipleOfSpacing(distance: number, spacing: number): boolean {
  const quotient = distance / spacing;
  return Math.abs(quotient - Math.round(quotient)) <= COORDINATE_EPSILON;
}

function freezeExtent(extent: FieldPathExtent): FieldPathExtent {
  return Object.freeze(extent);
}

function verticalSegment(
  xMeters: number,
  minYMeters: number,
  maxYMeters: number,
): string {
  return `M ${formatCoordinate(xMeters)} ${formatCoordinate(
    minYMeters,
  )} L ${formatCoordinate(xMeters)} ${formatCoordinate(maxYMeters)}`;
}

function horizontalSegment(
  minXMeters: number,
  yMeters: number,
  maxXMeters: number,
): string {
  return `M ${formatCoordinate(minXMeters)} ${formatCoordinate(
    yMeters,
  )} L ${formatCoordinate(maxXMeters)} ${formatCoordinate(yMeters)}`;
}

function rectanglePath(extent: FieldPathExtent): string {
  return `M ${formatCoordinate(extent.minXMeters)} ${formatCoordinate(
    extent.minYMeters,
  )} L ${formatCoordinate(extent.maxXMeters)} ${formatCoordinate(
    extent.minYMeters,
  )} L ${formatCoordinate(extent.maxXMeters)} ${formatCoordinate(
    extent.maxYMeters,
  )} L ${formatCoordinate(extent.minXMeters)} ${formatCoordinate(
    extent.maxYMeters,
  )} Z`;
}

function formatCoordinate(value: number): string {
  const rounded =
    Math.round(value * PATH_NUMBER_PRECISION) / PATH_NUMBER_PRECISION;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}
