import React from "react";
import { useRouter } from "expo-router";
import {
  Activity,
  BookOpenText,
  Code2,
  Eye,
  Grid2x2,
  Hash,
  ListChecks,
  Map,
  Navigation,
  Palette,
  Pin,
  Radio,
  Route,
  Rows3,
  RulerDimensionLine,
} from "lucide-react-native";
import {
  COORDINATE_ROUNDING_PRESETS,
  type AppearanceMode,
  type AppSettingsUpdate,
  type CoordinateRoundingSteps,
  type FieldPerspective,
} from "@eight2five/mobile/settings";
import type { DrillTerminology } from "@eight2five/mobile/drill";
import {
  FIELD_PRESET_IDS,
  getFieldPreset,
  type FieldPresetId,
} from "@eight2five/drill-schema";

import { useTabBarVisibility } from "../../navigation/tab-bar-visibility-context";
import { useMobilePansSnapshot } from "../../pans/mobile-pans-context";
import {
  useAppSettingsSnapshot,
  useAppSettingsStore,
} from "../../state/app-settings-store";
import { ResetSettingsControl } from "./reset-settings-control";
import { ConnectionStatusRow } from "./connection-status-row";
import { updateDrillFeatures } from "./settings-actions";
import { shouldShowTransitionCountControls } from "./settings-screen-policy";
import {
  SettingsMessage,
  SettingsNavigationRow,
  SettingsScreenContainer,
  SettingsSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "./settings-components";

const PERSPECTIVE_CHOICES = [
  { label: "Director", value: "director" },
  { label: "Performer", value: "performer" },
] as const;

const APPEARANCE_CHOICES = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
] as const;

const TERMINOLOGY_CHOICES = [
  { label: "Sets", value: "sets" },
  { label: "Pages", value: "pages" },
] as const;

const FIELD_PRESET_CHOICES = FIELD_PRESET_IDS.map((value) => ({
  label: getFieldPreset(value).name,
  value,
})) satisfies readonly { label: string; value: FieldPresetId }[];

const COORDINATE_ROUNDING_CHOICES = COORDINATE_ROUNDING_PRESETS.map(
  (value) => ({
    label:
      value === 0.125
        ? "⅛ step"
        : value === 0.25
          ? "¼ step"
          : value === 0.5
            ? "½ step"
            : "1 step",
    value: String(value),
  }),
);

const TRANSITION_COUNT_CHOICES = Array.from({ length: 6 }, (_, count) => ({
  label: String(count),
  value: String(count),
}));

const DISTANCE_THRESHOLD_VALUES = [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3];

function distanceThresholdChoices(values: readonly number[]) {
  return values.map((value) => ({
    label: value === 1 ? "1 step" : `${value} steps`,
    value: String(value),
  }));
}

export function SettingsScreen() {
  const router = useRouter();
  const store = useAppSettingsStore();
  const { status, settings, error: loadError } = useAppSettingsSnapshot();
  const { reconfigureDrillFeatures } = useTabBarVisibility();
  const pans = useMobilePansSnapshot();
  const [operationError, setOperationError] = React.useState<Error>();
  const disabled = status !== "ready";

  const update = async (partial: AppSettingsUpdate) => {
    setOperationError(undefined);
    try {
      await store.update(partial);
    } catch (cause) {
      setOperationError(toError(cause));
    }
  };

  const setDrillFeatures = async (enabled: boolean) => {
    setOperationError(undefined);
    try {
      await updateDrillFeatures(store, reconfigureDrillFeatures, enabled);
    } catch (cause) {
      setOperationError(toError(cause));
    }
  };

  return (
    <SettingsScreenContainer>
      {status === "loading" ? (
        <SettingsMessage tone="info">Loading app settings…</SettingsMessage>
      ) : null}
      {loadError || operationError ? (
        <SettingsMessage tone="error">
          {(operationError ?? loadError)?.message}
        </SettingsMessage>
      ) : null}

      <SettingsSection title="Tag">
        <SettingsNavigationRow
          icon={Radio}
          title="Tag connection"
          description={
            pans.rememberedTag?.lastKnownConfig?.label ??
            "Select and manage the performer tag."
          }
          onPress={() => router.push("/(tabs)/settings/tag")}
          testID="tag-connection-link"
        />
        <ConnectionStatusRow state={pans.connectionState} />
      </SettingsSection>

      <SettingsSection title="Appearance">
        <SettingsSelectRow<AppearanceMode>
          icon={Palette}
          title="App appearance"
          description="Follow the system appearance or always use a light or dark theme."
          value={settings.appearanceMode}
          choices={APPEARANCE_CHOICES}
          onChange={(appearanceMode) => void update({ appearanceMode })}
          disabled={disabled}
          testID="appearance-mode-setting"
        />
      </SettingsSection>

      <SettingsSection title="Drill">
        <SettingsSwitchRow
          icon={ListChecks}
          title="Drill features"
          description="Show drill positions, targets, guidance, and controls."
          value={settings.drillFeaturesEnabled}
          onChange={(enabled) => void setDrillFeatures(enabled)}
          disabled={disabled}
          testID="drill-features-setting"
        />
        <SettingsSelectRow<DrillTerminology>
          icon={BookOpenText}
          title="Drill terminology"
          description="Choose the name used for drill positions."
          value={settings.drillTerminology}
          choices={TERMINOLOGY_CHOICES}
          onChange={(drillTerminology) => void update({ drillTerminology })}
          disabled={disabled}
          testID="drill-terminology-setting"
        />
      </SettingsSection>

      <SettingsSection title="Field">
        <SettingsSelectRow<FieldPresetId>
          icon={Map}
          title="Default marching field"
          description="Used when no drill is loaded and for new manual drills. A loaded drill overrides this default."
          value={settings.defaultFieldPreset}
          choices={FIELD_PRESET_CHOICES}
          onChange={(defaultFieldPreset) => void update({ defaultFieldPreset })}
          disabled={disabled}
          testID="default-field-preset-setting"
        />
        <SettingsSelectRow<FieldPerspective>
          icon={Eye}
          title="Field perspective"
          description="Choose how the field is oriented."
          value={settings.fieldPerspective}
          choices={PERSPECTIVE_CHOICES}
          onChange={(fieldPerspective) => void update({ fieldPerspective })}
          disabled={disabled}
          testID="field-perspective-setting"
        />
        <SettingsSelectRow<string>
          icon={RulerDimensionLine}
          title="Coordinate rounding"
          description="Round displayed marching coordinates to this step increment."
          value={String(settings.coordinateRoundingSteps)}
          choices={COORDINATE_ROUNDING_CHOICES}
          onChange={(value) =>
            void update({
              coordinateRoundingSteps: Number(value) as CoordinateRoundingSteps,
            })
          }
          disabled={disabled}
          testID="coordinate-rounding-setting"
        />
        <SettingsSwitchRow
          icon={Hash}
          title="5-yard line numbers"
          description="Show yard-line numbers at every 5-yard increment instead of only every 10 yards."
          value={settings.showFiveYardNumbers}
          onChange={(showFiveYardNumbers) =>
            void update({ showFiveYardNumbers })
          }
          disabled={disabled}
          testID="five-yard-numbers-setting"
        />
        <SettingsSwitchRow
          icon={Pin}
          title="Sticky yard-line numbers"
          description="Keep the lower row of yard-line numbers visible near the bottom edge while panning and zooming."
          value={settings.showStickyYardNumbers}
          onChange={(showStickyYardNumbers) =>
            void update({ showStickyYardNumbers })
          }
          disabled={disabled}
          testID="sticky-yard-numbers-setting"
        />
        <SettingsSwitchRow
          icon={Rows3}
          title="Auxiliary field marks"
          description="Show the short one-yard sideline extensions. Inbounds hash ticks remain visible."
          value={settings.showAuxiliaryFieldMarks}
          onChange={(showAuxiliaryFieldMarks) =>
            void update({ showAuxiliaryFieldMarks })
          }
          disabled={disabled}
          testID="auxiliary-field-marks-setting"
        />
        <SettingsSwitchRow
          icon={Activity}
          title="Motion-assisted interpolation"
          description="Briefly predict along recent accepted UWB movement. UWB remains authoritative; phone motion never becomes a position source."
          value={settings.motionInterpolationEnabled}
          onChange={(motionInterpolationEnabled) =>
            void update({ motionInterpolationEnabled })
          }
          disabled={disabled}
          testID="motion-interpolation-setting"
        />
      </SettingsSection>

      <SettingsSection title="Transitions">
        <SettingsSelectRow<string>
          icon={RulerDimensionLine}
          title="Green distance threshold"
          description="Show target distance as green at or below this value."
          value={String(settings.distanceGreenThresholdSteps)}
          choices={distanceThresholdChoices(
            Array.from(
              new Set([
                ...DISTANCE_THRESHOLD_VALUES.filter(
                  (value) => value <= settings.distanceYellowThresholdSteps,
                ),
                settings.distanceGreenThresholdSteps,
              ]),
            ).sort((left, right) => left - right),
          )}
          onChange={(value) =>
            void update({ distanceGreenThresholdSteps: Number(value) })
          }
          disabled={disabled}
          testID="distance-green-threshold-setting"
        />
        <SettingsSelectRow<string>
          icon={RulerDimensionLine}
          title="Yellow distance threshold"
          description="Show target distance as yellow through this value, then red after that."
          value={String(settings.distanceYellowThresholdSteps)}
          choices={distanceThresholdChoices(
            Array.from(
              new Set([
                ...DISTANCE_THRESHOLD_VALUES.filter(
                  (value) => value >= settings.distanceGreenThresholdSteps,
                ),
                settings.distanceYellowThresholdSteps,
              ]),
            ).sort((left, right) => left - right),
          )}
          onChange={(value) =>
            void update({ distanceYellowThresholdSteps: Number(value) })
          }
          disabled={disabled}
          testID="distance-yellow-threshold-setting"
        />
        <SettingsSwitchRow
          icon={ListChecks}
          title="Transition markers"
          description="Show the selected performer's previous, next, and additional position markers."
          value={settings.showTransitionMarkers}
          onChange={(showTransitionMarkers) =>
            void update({ showTransitionMarkers })
          }
          disabled={disabled}
          testID="show-transition-markers-setting"
        />
        <SettingsSwitchRow
          icon={Rows3}
          title="Show all transition sets"
          description="Show every available previous and next position."
          value={settings.showAllTransitionSets}
          onChange={(showAllTransitionSets) =>
            void update({ showAllTransitionSets })
          }
          disabled={disabled}
          testID="show-all-transition-sets-setting"
        />
        {shouldShowTransitionCountControls(settings.showAllTransitionSets) ? (
          <>
            <SettingsSelectRow<string>
              icon={Route}
              title="Previous transition positions"
              description="Total positions, including the immediate previous marker."
              value={String(settings.previousTransitionSetCount)}
              choices={TRANSITION_COUNT_CHOICES}
              onChange={(value) =>
                void update({ previousTransitionSetCount: Number(value) })
              }
              disabled={disabled}
              testID="previous-transition-set-count-setting"
            />
            <SettingsSelectRow<string>
              icon={Route}
              title="Next transition positions"
              description="Total positions, including the immediate next marker."
              value={String(settings.nextTransitionSetCount)}
              choices={TRANSITION_COUNT_CHOICES}
              onChange={(value) =>
                void update({ nextTransitionSetCount: Number(value) })
              }
              disabled={disabled}
              testID="next-transition-set-count-setting"
            />
          </>
        ) : null}
      </SettingsSection>

      <SettingsSection title="Drill entities">
        <SettingsSwitchRow
          icon={Eye}
          title="Performer labels"
          description="Show labels for other performers on the field."
          value={settings.showPerformerLabels}
          onChange={(showPerformerLabels) =>
            void update({ showPerformerLabels })
          }
          disabled={disabled}
          testID="show-performer-labels-setting"
        />
        <SettingsSwitchRow
          icon={Rows3}
          title="Performer names"
          description="Show an optional performer name below the label."
          value={settings.showPerformerNames}
          onChange={(showPerformerNames) => void update({ showPerformerNames })}
          disabled={disabled}
          testID="show-performer-names-setting"
        />
        <SettingsSwitchRow
          icon={Eye}
          title="Prop labels"
          description="Show labels for props on the field."
          value={settings.showPropLabels}
          onChange={(showPropLabels) => void update({ showPropLabels })}
          disabled={disabled}
          testID="show-prop-labels-setting"
        />
        <SettingsSwitchRow
          icon={Rows3}
          title="Prop names"
          description="Show an optional prop name below the label."
          value={settings.showPropNames}
          onChange={(showPropNames) => void update({ showPropNames })}
          disabled={disabled}
          testID="show-prop-names-setting"
        />
      </SettingsSection>

      <SettingsSection title="Guidance">
        <SettingsSwitchRow
          icon={Navigation}
          title="Field guidance"
          description="Draw a line from your current position to the selected set."
          value={settings.guidanceEnabled}
          onChange={(guidanceEnabled) => void update({ guidanceEnabled })}
          disabled={disabled}
          testID="guidance-enabled-setting"
        />
      </SettingsSection>

      <SettingsSection title="Advanced">
        <SettingsSwitchRow
          icon={Grid2x2}
          title="Direction grid"
          description="Show a faint marching grid beneath the field arrow."
          value={settings.showDirectionGrid}
          onChange={(showDirectionGrid) => void update({ showDirectionGrid })}
          disabled={disabled}
          testID="show-direction-grid-setting"
        />
      </SettingsSection>
      <SettingsSection title="Application">
        <SettingsNavigationRow
          icon={Code2}
          title="Developer Settings"
          description={settings.developerModeEnabled ? "Enabled" : "Disabled"}
          onPress={() => router.push("/(tabs)/settings/developer")}
          testID="developer-settings-link"
        />
      </SettingsSection>

      <SettingsSection title="Reset">
        <ResetSettingsControl disabled={disabled} onError={setOperationError} />
      </SettingsSection>
    </SettingsScreenContainer>
  );
}

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}
