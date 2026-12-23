import React from "react";
import { Check } from "lucide-react-native";
import {
  Checkbox,
  CheckboxIcon,
  CheckboxIndicator,
  CheckboxLabel,
} from "@eight2five/ui/components/checkbox";
import { HStack } from "@eight2five/ui/components/hstack";

import { Text } from "@eight2five/ui/components/text";
import { eight2FiveSpacing, useEight2FiveTheme } from "@eight2five/ui/theme";
import {
  formatMapDistance,
  getNetworkDisplayName,
  type GridBounds,
  type MapUnits,
} from "@eight2five/mobile/pans-manager";

import type {
  PansMapDataController,
  PansMapVisibilityOptions,
} from "../../manager-map-controller";
import { SelectField } from "../manager-ui";
import { SettingHelp } from "../setting-help";
import {
  MAP_AREA_MODE_CHOICES,
  MAP_UNIT_CHOICES,
} from "../../settings-definitions";

import { SettingsSection, SwitchRow, MapButton, KeyValue } from "./controls";
const NETWORK_OVERLAY_NOTE =
  "Multiple networks are overlaid using their saved coordinates. The app does not automatically align independent coordinate systems.";

export const VisibilitySettingsSection = React.memo(
  function VisibilitySettingsSection({
    networks,
    selectedNetworkIds,
    visibility,
    grid,
    selectAllNetworks,
    clearAllNetworks,
    setNetworkVisible,
    setVisibility,
    setGrid,
  }: Pick<
    PansMapDataController,
    | "networks"
    | "selectedNetworkIds"
    | "visibility"
    | "grid"
    | "selectAllNetworks"
    | "clearAllNetworks"
    | "setNetworkVisible"
    | "setVisibility"
    | "setGrid"
  >) {
    const theme = useEight2FiveTheme();
    const options: readonly [string, keyof PansMapVisibilityOptions][] = [
      ["Anchors", "anchors"],
      ["Tags", "tags"],
      ["Initiators", "initiators"],
      ["Offline", "offline"],
      ["Labels", "labels"],
      ["PAN mismatch indicators", "panMismatchIndicators"],
      ["Ranging lines", "rangingLines"],
    ];
    return (
      <SettingsSection title="Display">
        <HStack className="flex-wrap" style={{ gap: eight2FiveSpacing.sm }}>
          <MapButton
            label="Select all"
            testID="map-networks-select-all"
            onPress={selectAllNetworks}
          />
          <MapButton
            label="Clear all"
            variant="outline"
            testID="map-networks-clear-all"
            onPress={clearAllNetworks}
          />
        </HStack>
        {networks.map((network) => (
          <Checkbox
            key={network.id}
            testID={`map-network-${network.id}`}
            value={network.id}
            isChecked={selectedNetworkIds.has(network.id)}
            onChange={(checked) => setNetworkVisible(network.id, checked)}
          >
            <CheckboxIndicator
              style={{
                borderColor: theme.border,
                backgroundColor: selectedNetworkIds.has(network.id)
                  ? theme.accent
                  : theme.surfaceRaised,
              }}
            >
              <CheckboxIcon as={Check} style={{ color: theme.raw.white }} />
            </CheckboxIndicator>
            <CheckboxLabel style={{ color: theme.text }}>
              {getNetworkDisplayName(network)}
            </CheckboxLabel>
          </Checkbox>
        ))}
        <SettingHelp title="Network overlays">
          {NETWORK_OVERLAY_NOTE}
        </SettingHelp>
        {options.map(([label, option]) => (
          <SwitchRow
            key={option}
            label={label}
            value={visibility[option]}
            onChange={(value) => setVisibility(option, value)}
          />
        ))}
        <SwitchRow
          label="Grid"
          value={grid.showGrid}
          onChange={(showGrid) => setGrid({ showGrid })}
        />
        <SwitchRow
          label="Origin and axes"
          value={grid.showOrigin}
          onChange={(showOrigin) => setGrid({ showOrigin })}
        />
      </SettingsSection>
    );
  },
);

export const UnitsCoordinateSettingsSection = React.memo(
  function UnitsCoordinateSettingsSection({
    mapUnits,
    mapAreaMode,
    grid,
    selectedAreaBounds,
    setMapUnits,
    setMapAreaMode,
    setGrid,
  }: Pick<
    PansMapDataController,
    | "mapUnits"
    | "mapAreaMode"
    | "grid"
    | "selectedAreaBounds"
    | "setMapUnits"
    | "setMapAreaMode"
    | "setGrid"
  >) {
    const theme = useEight2FiveTheme();
    const gridIntervalChoices = getGridIntervalChoices(
      mapUnits,
      grid.fixedIntervalMeters,
    );
    return (
      <>
        <SettingsSection title="Units and coordinate system">
          <SelectField
            testID="map-units-select"
            label="Display units"
            value={mapUnits}
            choices={MAP_UNIT_CHOICES}
            onChange={setMapUnits}
            helper="Coordinates remain stored in meters and are converted only for display and input."
          />
          <SelectField
            testID="map-area-mode-select"
            label="Map area"
            value={mapAreaMode}
            choices={MAP_AREA_MODE_CHOICES}
            onChange={setMapAreaMode}
            helper="The setting is applied to every currently selected network."
          />
          <SelectField
            testID="map-grid-interval-select"
            label="Grid interval"
            value={String(grid.fixedIntervalMeters ?? "automatic")}
            placeholder="Automatic"
            choices={gridIntervalChoices}
            onChange={(value) =>
              setGrid({
                fixedIntervalMeters:
                  value === "automatic" ? undefined : Number(value),
              })
            }
          />
          <SettingHelp title="Map coordinates">
            PANS coordinates and saved bounds are stored in meters relative to
            each network origin. Independent network coordinate systems are
            overlaid without automatic alignment.
          </SettingHelp>
        </SettingsSection>
        <SettingsSection title="Area and bounds">
          {selectedAreaBounds.length ? (
            selectedAreaBounds.map((bounds, index) => (
              <KeyValue
                key={`${bounds.minXMeters}:${bounds.maxXMeters}:${bounds.minYMeters}:${bounds.maxYMeters}:${index}`}
                label={`Bounded area ${index + 1}`}
                value={formatBounds(bounds, mapUnits)}
              />
            ))
          ) : (
            <Text selectable size="sm" style={{ color: theme.textMuted }}>
              No selected network is currently using bounded-area mode.
            </Text>
          )}
          <SettingHelp title="Map bounds">
            Each network profile stores minimum and maximum X and Y values in
            meters. Bounded mode draws the rectangle and constrains camera
            navigation; device data outside the rectangle is not discarded.
          </SettingHelp>
        </SettingsSection>
      </>
    );
  },
);

export const CameraSettingsSection = React.memo(function CameraSettingsSection({
  fitVisible,
  fitAnchors,
  resetCamera,
}: Pick<PansMapDataController, "fitVisible" | "fitAnchors" | "resetCamera">) {
  return (
    <SettingsSection title="Camera">
      <HStack className="flex-wrap" style={{ gap: eight2FiveSpacing.sm }}>
        <MapButton
          label="Fit visible"
          testID="map-fit-visible"
          onPress={fitVisible}
        />
        <MapButton
          label="Fit anchors"
          variant="outline"
          testID="map-fit-anchors"
          onPress={fitAnchors}
        />
        <MapButton
          label="Reset camera"
          variant="outline"
          testID="map-reset-camera"
          onPress={resetCamera}
        />
      </HStack>
    </SettingsSection>
  );
});

export function getGridIntervalChoices(units: MapUnits, fixed?: number) {
  const valuesMeters =
    units === "imperial"
      ? [0.3048, 1.524, 3.048, 7.62, 15.24]
      : [0.1, 0.5, 1, 5, 10];
  if (fixed !== undefined && !valuesMeters.includes(fixed))
    valuesMeters.push(fixed);
  return [
    { label: "Automatic", value: "automatic" },
    ...valuesMeters.map((valueMeters) => ({
      label: formatMapDistance(valueMeters, units),
      value: String(valueMeters),
    })),
  ];
}

function formatBounds(bounds: GridBounds, units: MapUnits): string {
  return `X ${formatMapDistance(
    bounds.minXMeters,
    units,
  )} to ${formatMapDistance(bounds.maxXMeters, units)} · Y ${formatMapDistance(
    bounds.minYMeters,
    units,
  )} to ${formatMapDistance(bounds.maxYMeters, units)}`;
}
