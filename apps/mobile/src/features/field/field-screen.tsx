import React from "react";
import {
  EMPTY_FIELD_LIVE_POSITION_STATE,
  drillGridPointToFieldPoint,
  shouldShowFieldGuidanceForScene,
  shouldShowFieldTarget,
  resolveCurrentTargetPosition,
  type FieldAnchorGeometry,
  type FieldAnchorOverlayOptions,
  type FieldLivePositionInput,
  type FieldPoint,
} from "@eight2five/mobile/field";
import { formatSetName, getDrillTerms } from "@eight2five/mobile/drill";
import { FieldCanvas } from "@eight2five/mobile/field/render";
import { useEight2FiveTheme } from "@eight2five/ui/theme";
import { useSharedValue, type SharedValue } from "react-native-reanimated";

import { FieldOverlayLayout } from "./field-overlay-layout";
import { useFieldScreenController } from "./use-field-screen-controller";
import { DrillSelectionDialog } from "../drill/components/drill-selection-dialog";
import { PerformerSelectionDialog } from "../drill/components/performer-selection-dialog";
import { DrillPill } from "./drill-pill/drill-pill";
import {
  INITIAL_FIELD_HUD_STATE,
  reduceFieldHudState,
} from "./field-hud-state";
import { LivePositionHud } from "./live-position-hud";
import { SetRuler } from "./set-ruler";
import { FieldToolbar } from "./field-toolbar";
import { TagConnectionDialog } from "./tag-connection-dialog";

const EMPTY_ANCHORS: readonly FieldAnchorGeometry[] = Object.freeze([]);

function setLivePositionValue(
  sharedValue: SharedValue<FieldPoint | null>,
  position: FieldPoint | null,
): void {
  sharedValue.value = position;
}

export function FieldScreen({
  livePosition,
  anchors = EMPTY_ANCHORS,
  anchorOverlayOptions,
}: {
  readonly livePosition?: FieldLivePositionInput;
  readonly anchors?: readonly FieldAnchorGeometry[];
  readonly anchorOverlayOptions?: FieldAnchorOverlayOptions;
}) {
  const theme = useEight2FiveTheme();
  const controller = useFieldScreenController();
  const [hudState, dispatchHud] = React.useReducer(
    reduceFieldHudState,
    INITIAL_FIELD_HUD_STATE,
  );
  const [drillDialogOpen, setDrillDialogOpen] = React.useState(false);
  const [performerDialogOpen, setPerformerDialogOpen] = React.useState(false);
  const [tagDialogOpen, setTagDialogOpen] = React.useState(false);
  const pansLiveState = livePosition?.state ?? EMPTY_FIELD_LIVE_POSITION_STATE;
  const mockLivePositionEnabled =
    controller.settings.developerModeEnabled &&
    controller.settings.mockLivePositionEnabled;
  const configuredMock = React.useMemo(
    () =>
      mockLivePositionEnabled
        ? drillGridPointToFieldPoint(
            {
              xSteps: controller.settings.mockLivePositionXSteps,
              ySteps: controller.settings.mockLivePositionYSteps,
            },
            controller.fieldPreset,
          )
        : null,
    [
      controller.fieldPreset,
      controller.settings.mockLivePositionXSteps,
      controller.settings.mockLivePositionYSteps,
      mockLivePositionEnabled,
    ],
  );
  const [dragged, setDragged] = React.useState<{
    origin: FieldPoint;
    point: FieldPoint;
  }>();
  if (dragged && dragged.origin !== configuredMock) setDragged(undefined);
  const mockPosition =
    dragged && dragged.origin === configuredMock
      ? dragged.point
      : configuredMock;
  const dragMock = React.useCallback(
    (point: FieldPoint) => {
      if (configuredMock) setDragged({ origin: configuredMock, point });
    },
    [configuredMock],
  );
  const incoming = mockPosition
    ? {
        ...pansLiveState,
        position: mockPosition,
        isStale: false,
        interpolationActive: false,
      }
    : pansLiveState;
  // Freeze only this view. The tag stays subscribed so a refresh always
  // samples the latest position without changing the device configuration.
  const connected =
    mockLivePositionEnabled || incoming.connectionState === "connected";
  const [held, setHeld] = React.useState<{
    sample: typeof incoming;
    mock: boolean;
  }>();
  if (held && (!connected || held.mock !== mockLivePositionEnabled)) {
    setHeld(undefined);
  }
  const paused =
    held !== undefined && connected && held.mock === mockLivePositionEnabled;
  const liveState = paused ? held.sample : incoming;
  const heldValue = useSharedValue<FieldPoint | null>(null);
  const capture = () => {
    setHeld({ sample: incoming, mock: mockLivePositionEnabled });
    setLivePositionValue(
      heldValue,
      incoming.isStale ? null : (incoming.position ?? null),
    );
  };
  const fallbackLivePosition = useSharedValue<FieldPoint | null>(
    pansLiveState.position ?? null,
  );
  const mockLivePosition = useSharedValue<FieldPoint | null>(configuredMock);
  const livePositionValue = paused
    ? heldValue
    : mockLivePositionEnabled
      ? mockLivePosition
      : (livePosition?.positionValue ?? fallbackLivePosition);
  const liveXMeters = pansLiveState.position?.xMeters;
  const liveYMeters = pansLiveState.position?.yMeters;
  React.useEffect(() => {
    if (livePosition?.positionValue) return;
    setLivePositionValue(
      fallbackLivePosition,
      liveXMeters === undefined || liveYMeters === undefined
        ? null
        : { xMeters: liveXMeters, yMeters: liveYMeters },
    );
  }, [
    fallbackLivePosition,
    livePosition?.positionValue,
    liveXMeters,
    liveYMeters,
  ]);
  React.useEffect(() => {
    setLivePositionValue(mockLivePosition, configuredMock);
  }, [mockLivePosition, configuredMock]);
  const activeDrillId = controller.settings.activeDrillId;
  React.useEffect(() => {
    dispatchHud({ type: "collapse-drill-pill" });
  }, [activeDrillId]);
  const drillOverlayState = {
    drillFeaturesEnabled: controller.settings.drillFeaturesEnabled,
    hasActiveDrill: Boolean(controller.activeDrill),
    hasSelectedPage: Boolean(controller.selectedPage),
    hasLivePosition: Boolean(liveState.position) && !liveState.isStale,
    guidanceEnabled: controller.settings.guidanceEnabled,
  };
  const fallbackTargetPosition =
    shouldShowFieldTarget(drillOverlayState) && controller.selectedPage
      ? drillGridPointToFieldPoint(
          controller.selectedPage.position,
          controller.fieldPreset,
        )
      : undefined;
  const drillScene = controller.settings.drillFeaturesEnabled
    ? controller.drillScene
    : undefined;
  const targetPolicy = {
    fullDrillSceneAvailable: drillScene !== undefined,
    sceneHasCurrent:
      drillScene?.current !== undefined && drillScene?.current !== null,
    legacyFallbackAvailable: fallbackTargetPosition !== undefined,
  } as const;
  const targetPosition = resolveCurrentTargetPosition({
    fullDrillSceneAvailable: targetPolicy.fullDrillSceneAvailable,
    sceneCurrent: drillScene?.current,
    legacyFallback: fallbackTargetPosition,
  });
  const guidanceVisible = shouldShowFieldGuidanceForScene(
    drillOverlayState,
    targetPolicy,
  );
  const controlsDisabled =
    controller.settingsStatus !== "ready" ||
    controller.loadingDrills ||
    controller.selectionBusy;
  const canExpandDrillPill = Boolean(
    controller.activeDrill && controller.pages.length > 0,
  );
  const labels = React.useMemo(
    () => controller.pages.map((page) => formatSetName(page)),
    [controller.pages],
  );
  const performer = controller.activeDrillDocument?.entities.find(
    (entity) => entity.id === controller.activeDrill?.selectedPerformerEntityId,
  );
  const drillsEnabled = controller.settings.drillFeaturesEnabled;
  const palette = React.useMemo(
    () => ({
      canvasBackground: theme.background,
      stepGrid: colorWithAlpha(theme.text, "18"),
      fieldBackground: theme.background,
      fourStepGrid: colorWithAlpha(theme.text, "58"),
      fieldLines: theme.textMuted,
      fieldNumbers: theme.textMuted,
      livePosition: theme.accent,
      guidance: theme.accent,
      anchor: theme.accent,
      anchorRange: colorWithAlpha(theme.accent, "24"),
    }),
    [theme],
  );

  return (
    <>
      <FieldOverlayLayout
        width={controller.width}
        height={controller.height}
        landscape={controller.landscape}
        field={(metrics) => (
          <FieldCanvas
            defaultViewport={controller.defaultViewport}
            onViewportChange={controller.commitViewport}
            palette={palette}
            fieldPreset={controller.fieldPreset}
            perspective={controller.settings.fieldPerspective}
            onDragMockPosition={
              mockLivePositionEnabled && !paused ? dragMock : undefined
            }
            livePosition={livePositionValue}
            stickyBottomInset={metrics.stickyBottomInset}
            pulsePosition={
              !paused && connected && drillOverlayState.hasLivePosition
            }
            targetPosition={targetPosition}
            drillScene={drillScene}
            guidanceVisible={guidanceVisible}
            anchors={anchors}
            anchorOverlayOptions={anchorOverlayOptions}
            showFiveYardNumbers={controller.settings.showFiveYardNumbers}
            showStickyYardNumbers={controller.settings.showStickyYardNumbers}
            showAuxiliaryFieldMarks={
              controller.settings.showAuxiliaryFieldMarks
            }
            showPerimeterStepGrid={
              controller.settings.developerModeEnabled &&
              controller.settings.showPerimeterStepGrid
            }
            perimeterGridYardLineCount={
              controller.settings.perimeterGridYardLineCount
            }
          />
        )}
        hud={
          drillsEnabled
            ? (metrics) => (
                <DrillPill
                  width={metrics.hudWidth}
                  landscape={controller.landscape}
                  listMaxHeight={metrics.hudListMaxHeight}
                  pages={controller.pages}
                  selectedIndex={controller.selectedIndex}
                  terminology={controller.settings.drillTerminology}
                  countDisplayMode={controller.settings.countDisplayMode}
                  metricMode={controller.settings.transitionMetricMode}
                  fieldPreset={controller.fieldPreset}
                  coordinateRoundingSteps={
                    controller.settings.coordinateRoundingSteps
                  }
                  expanded={canExpandDrillPill && hudState.drillPillExpanded}
                  controlsDisabled={controlsDisabled}
                  error={controller.error}
                  onToggleCounts={() =>
                    void controller.toggleCountDisplayMode()
                  }
                  onToggleMetric={() => void controller.toggleMetricMode()}
                  onToggleExpanded={
                    canExpandDrillPill
                      ? () => dispatchHud({ type: "toggle-drill-pill" })
                      : undefined
                  }
                  onSelectIndex={(index) =>
                    void controller.selectPageAtIndex(index)
                  }
                />
              )
            : undefined
        }
        toolbar={({ compact }) => (
          <FieldToolbar
            compact={compact}
            drillsEnabled={drillsEnabled}
            performer={performer?.label}
            canSelectPerformer={
              Boolean(controller.activeDrillDocument) && !controlsDisabled
            }
            connection={incoming.connectionState}
            paused={paused}
            mock={mockLivePositionEnabled}
            onFolder={() => setDrillDialogOpen(true)}
            onPerformer={() => setPerformerDialogOpen(true)}
            onConnection={() => setTagDialogOpen(true)}
            onToggle={() => (paused ? setHeld(undefined) : capture())}
            onRefresh={capture}
          />
        )}
        live={
          <LivePositionHud
            connected={connected}
            live={liveState}
            target={drillsEnabled ? targetPosition : undefined}
            fieldPreset={controller.fieldPreset}
            settings={controller.settings}
            onOpenTagConnection={() => setTagDialogOpen(true)}
          />
        }
        ruler={
          drillsEnabled && labels.length && !controlsDisabled
            ? (available) => (
                <SetRuler
                  key={controller.activeDrill?.id}
                  labels={labels}
                  selectedIndex={controller.selectedIndex}
                  term={
                    getDrillTerms(controller.settings.drillTerminology).singular
                  }
                  vertical={controller.landscape}
                  available={available}
                  onSelect={(index) => void controller.selectPageAtIndex(index)}
                />
              )
            : undefined
        }
      />
      <DrillSelectionDialog
        isOpen={controller.settings.drillFeaturesEnabled && drillDialogOpen}
        onClose={() => setDrillDialogOpen(false)}
      />
      <PerformerSelectionDialog
        key={`field-performer:${controller.activeDrill?.id ?? "none"}:${
          controller.activeDrill?.selectedPerformerEntityId ?? "none"
        }`}
        document={controller.activeDrillDocument}
        isOpen={controller.settings.drillFeaturesEnabled && performerDialogOpen}
        importing={controller.selectionBusy}
        error={controller.error}
        selectedPerformerEntityId={
          controller.activeDrill?.selectedPerformerEntityId
        }
        title="Select performer"
        confirmLabel="Save"
        onClose={() => setPerformerDialogOpen(false)}
        onConfirm={async (performerEntityId) => {
          const saved = await controller.selectPerformer(performerEntityId);
          if (saved) setPerformerDialogOpen(false);
        }}
      />
      <TagConnectionDialog
        isOpen={tagDialogOpen}
        onClose={() => setTagDialogOpen(false)}
      />
    </>
  );
}

function colorWithAlpha(color: string, alpha: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color;
}
