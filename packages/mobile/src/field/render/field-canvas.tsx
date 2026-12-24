import React from "react";
import {
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Canvas, Fill } from "@shopify/react-native-skia";
import { GestureDetector } from "react-native-gesture-handler";
import { useSharedValue, type SharedValue } from "react-native-reanimated";

import { setFieldCamera } from "../camera/field-camera-math";
import type { FieldPresetId } from "@eight2five/drill-schema";
import type { DrillRenderScene } from "../../drill/render-scene";

import {
  createStandardFootballFieldTemplate,
  type StandardFootballFieldTemplate,
} from "../template";
import type { FieldPoint } from "../types";
import {
  DEFAULT_FIELD_GRID_PERIMETER_YARD_LINE_COUNT,
  getFieldCameraBounds,
  getFieldGridBounds,
  getInitialFieldViewport,
} from "../camera/field-camera-policy";
import type {
  FieldCamera,
  FieldCameraPerspective,
  FieldViewport,
  FieldViewportSize,
} from "../camera/field-camera-types";
import { useFieldGestures } from "../camera/use-field-gestures";
import { createFieldPaths } from "./create-field-paths";
import { FieldScene } from "./field-scene";
import {
  HIDDEN_FIELD_ANCHOR_OVERLAY,
  type FieldAnchorGeometry,
  type FieldAnchorOverlayOptions,
} from "./field-overlay-types";
import {
  DEFAULT_FIELD_RENDER_PALETTE,
  type FieldRenderPalette,
} from "./field-render-tokens";

export interface FieldCanvasProps {
  readonly template?: StandardFootballFieldTemplate;
  readonly fieldPreset?: FieldPresetId;
  readonly camera?: FieldCamera;
  readonly defaultViewport?: FieldViewport;
  readonly onViewportChange?: (viewport: FieldViewport) => void;
  readonly palette?: FieldRenderPalette;
  readonly perspective?: FieldCameraPerspective;
  /** Only developer-supplied positions are draggable. */
  readonly onDragMockPosition?: (point: FieldPoint) => void;
  readonly livePosition?: SharedValue<FieldPoint | null>;
  readonly targetPosition?: FieldPoint;
  readonly drillScene?: DrillRenderScene;
  readonly guidanceVisible?: boolean;
  readonly anchors?: readonly FieldAnchorGeometry[];
  readonly anchorOverlayOptions?: FieldAnchorOverlayOptions;
  readonly showFiveYardNumbers?: boolean;
  readonly stickyBottomInset?: number;
  readonly pulsePosition?: boolean;
  readonly showStickyYardNumbers?: boolean;
  readonly showPerimeterStepGrid?: boolean;
  readonly perimeterGridYardLineCount?: number;
  readonly showAuxiliaryFieldMarks?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

const EMPTY_FIELD_ANCHORS: readonly FieldAnchorGeometry[] = Object.freeze([]);

export function FieldCanvas({
  template: explicitTemplate,
  fieldPreset = "football-nfhs",
  camera: externalCamera,
  defaultViewport,
  onViewportChange,
  palette = DEFAULT_FIELD_RENDER_PALETTE,
  perspective = "director",
  onDragMockPosition,
  livePosition: externalLivePosition,
  targetPosition,
  drillScene,
  guidanceVisible = false,
  anchors = EMPTY_FIELD_ANCHORS,
  anchorOverlayOptions = HIDDEN_FIELD_ANCHOR_OVERLAY,
  showFiveYardNumbers = false,
  stickyBottomInset,
  pulsePosition,
  showStickyYardNumbers = true,
  showPerimeterStepGrid = false,
  perimeterGridYardLineCount = DEFAULT_FIELD_GRID_PERIMETER_YARD_LINE_COUNT,
  showAuxiliaryFieldMarks = true,
  style,
  testID = "field-canvas",
}: FieldCanvasProps) {
  const template = React.useMemo(
    () => explicitTemplate ?? createStandardFootballFieldTemplate(fieldPreset),
    [explicitTemplate, fieldPreset],
  );
  const midpoint = {
    xMeters: (template.bounds.minXMeters + template.bounds.maxXMeters) / 2,
    yMeters: (template.bounds.minYMeters + template.bounds.maxYMeters) / 2,
  };
  const centerXMeters = useSharedValue(
    defaultViewport?.centerXMeters ?? midpoint.xMeters,
  );
  const centerYMeters = useSharedValue(
    defaultViewport?.centerYMeters ?? midpoint.yMeters,
  );
  const metersPerPixel = useSharedValue(
    defaultViewport?.metersPerPixel ?? 0.12,
  );
  const internalCamera = React.useMemo<FieldCamera>(
    () => ({ centerXMeters, centerYMeters, metersPerPixel }),
    [centerXMeters, centerYMeters, metersPerPixel],
  );
  const camera = externalCamera ?? internalCamera;
  const canvasSize = useSharedValue<FieldViewportSize>({ width: 0, height: 0 });
  const emptyLivePosition = useSharedValue<FieldPoint | null>(null);
  const livePosition = externalLivePosition ?? emptyLivePosition;
  const initialized = React.useRef(Boolean(externalCamera || defaultViewport));
  const paths = React.useMemo(
    () => createFieldPaths(template, perimeterGridYardLineCount),
    [perimeterGridYardLineCount, template],
  );
  const cameraBounds = React.useMemo(
    () => getFieldCameraBounds(template, perimeterGridYardLineCount),
    [perimeterGridYardLineCount, template],
  );
  const gridBounds = React.useMemo(
    () => getFieldGridBounds(template, perimeterGridYardLineCount),
    [perimeterGridYardLineCount, template],
  );
  const { gesture } = useFieldGestures({
    camera,
    canvasSize,
    cameraBounds,
    gridBounds,
    mockPosition: onDragMockPosition ? livePosition : undefined,
    onDragMockPosition,
    perspective,
    onViewportChange,
    testID,
  });

  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      if (initialized.current) return;
      const size = event.nativeEvent.layout;
      if (size.width <= 0 || size.height <= 0) return;
      const initial = getInitialFieldViewport(
        size,
        template,
        perimeterGridYardLineCount,
      );
      setFieldCamera(camera, initial);
      initialized.current = true;
      onViewportChange?.(initial);
    },
    [camera, onViewportChange, perimeterGridYardLineCount, template],
  );

  return (
    <GestureDetector gesture={gesture}>
      <View
        testID={testID}
        accessible
        accessibilityRole="image"
        accessibilityLabel="Marching field"
        accessibilityHint="Pan with one finger and pinch with two fingers to inspect the field."
        onLayout={onLayout}
        style={[
          {
            flex: 1,
            overflow: "hidden",
            backgroundColor: palette.canvasBackground,
          },
          style,
        ]}
      >
        <Canvas
          style={{ flex: 1 }}
          onSize={canvasSize}
          testID={`${testID}-skia`}
        >
          <Fill color={palette.canvasBackground} />
          <FieldScene
            camera={camera}
            canvasSize={canvasSize}
            template={template}
            paths={paths}
            palette={palette}
            perspective={perspective}
            livePosition={livePosition}
            targetPosition={targetPosition}
            drillScene={drillScene}
            guidanceVisible={guidanceVisible}
            anchors={anchors}
            anchorOverlayOptions={anchorOverlayOptions}
            showFiveYardNumbers={showFiveYardNumbers}
            stickyBottomInset={stickyBottomInset}
            pulsePosition={pulsePosition}
            showStickyYardNumbers={showStickyYardNumbers}
            showPerimeterStepGrid={showPerimeterStepGrid}
            showAuxiliaryFieldMarks={showAuxiliaryFieldMarks}
          />
        </Canvas>
      </View>
    </GestureDetector>
  );
}
