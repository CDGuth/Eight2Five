import React from "react";
import { Heading } from "@eight2five/ui/components/heading";
import { HStack } from "@eight2five/ui/components/hstack";
import { Input, InputField } from "@eight2five/ui/components/input";

import { Text } from "@eight2five/ui/components/text";
import { VStack } from "@eight2five/ui/components/vstack";
import { eight2FiveSpacing, useEight2FiveTheme } from "@eight2five/ui/theme";
import {
  formatMapCoordinate,
  formatMapDistance,
  getDeviceDisplayName,
  mapUnitAbbreviation,
  type MapUnits,
} from "@eight2five/mobile/pans-manager";

import type { PansMapDataController } from "../../manager-map-controller";
import { SelectField } from "../manager-ui";
import {
  anchorCoordinateError,
  anchorQualityError,
  parseAnchorCoordinate,
  parseAnchorQuality,
} from "../../settings-definitions";

import { SettingsSection, SwitchRow, MapButton } from "./controls";
export const AnchorEditingSettingsSection = React.memo(
  function AnchorEditingSettingsSection({
    trackingActive,
    editingEnabled,
    selectedAnchorId,
    editableAnchors,
    pending,
    editResult,
    mapUnits,
    setEditingEnabled,
    setSelectedAnchorId,
    savePendingAnchorEdit,
    cancelPendingAnchorEdit,
    onClose,
  }: Pick<
    PansMapDataController,
    | "editingEnabled"
    | "selectedAnchorId"
    | "editableAnchors"
    | "editResult"
    | "mapUnits"
    | "setEditingEnabled"
    | "setSelectedAnchorId"
    | "savePendingAnchorEdit"
    | "cancelPendingAnchorEdit"
  > & {
    trackingActive: boolean;
    pending: PansMapDataController["pendingAnchorEdit"];
    onClose(): void;
  }) {
    const theme = useEight2FiveTheme();
    return (
      <SettingsSection title="Anchor editing">
        <SwitchRow
          label="Edit anchor position"
          value={editingEnabled}
          disabled={trackingActive}
          onChange={setEditingEnabled}
        />
        <SelectField
          testID="map-edit-anchor-select"
          label="Saved anchor"
          value={selectedAnchorId ?? ""}
          placeholder="Select an anchor"
          disabled={trackingActive || !editingEnabled}
          choices={editableAnchors.map((device) => ({
            label: getDeviceDisplayName(device),
            value: device.id,
          }))}
          onChange={setSelectedAnchorId}
        />
        <MapButton
          label="Close and place anchor"
          variant="outline"
          testID="map-place-anchor"
          isDisabled={trackingActive || !editingEnabled || !selectedAnchorId}
          onPress={onClose}
        />
        {pending ? (
          <AnchorEditConfirmation
            key={`${pending.anchorId}:${pending.coordinate.xMeters}:${pending.coordinate.yMeters}:${mapUnits}`}
            pending={pending}
            trackingActive={trackingActive}
            mapUnits={mapUnits}
            onSave={savePendingAnchorEdit}
            onCancel={cancelPendingAnchorEdit}
          />
        ) : null}
        {editResult ? (
          <Text selectable size="sm" style={{ color: theme.textMuted }}>
            {editResult}
          </Text>
        ) : null}
      </SettingsSection>
    );
  },
);

function AnchorEditConfirmation({
  pending,
  trackingActive,
  mapUnits,
  onSave,
  onCancel,
}: {
  pending: NonNullable<PansMapDataController["pendingAnchorEdit"]>;
  trackingActive: boolean;
  mapUnits: MapUnits;
  onSave: PansMapDataController["savePendingAnchorEdit"];
  onCancel: PansMapDataController["cancelPendingAnchorEdit"];
}) {
  const theme = useEight2FiveTheme();
  const unit = mapUnitAbbreviation(mapUnits);
  const [zMeters, setZMeters] = React.useState(
    formatMapCoordinate(pending.zMeters, mapUnits, 6),
  );
  const [quality, setQuality] = React.useState(
    pending.quality === 100 ? "" : String(pending.quality),
  );
  const zText = zMeters.trim();
  const qualityText = quality.trim();
  const zError = anchorCoordinateError(zText, "Enter the anchor height.");
  const qualityValue = parseAnchorQuality(qualityText);
  const qualityError = anchorQualityError(qualityText);
  return (
    <VStack
      testID="map-anchor-confirmation"
      style={{ gap: eight2FiveSpacing.sm }}
    >
      <Heading size="sm" style={{ color: theme.text }}>
        Confirm anchor position
      </Heading>
      <Text selectable style={{ color: theme.text }}>
        X {formatMapDistance(pending.coordinate.xMeters, mapUnits)} · Y{" "}
        {formatMapDistance(pending.coordinate.yMeters, mapUnits)}
      </Text>
      <NumericField
        testID="map-anchor-z-input"
        label={`Z (${unit})`}
        value={zMeters}
        onChange={setZMeters}
        helper={`Anchor height in ${
          mapUnits === "imperial" ? "feet" : "meters"
        }.`}
        error={zError}
      />
      <NumericField
        testID="map-anchor-quality-input"
        label="Quality (optional)"
        value={quality}
        placeholder="100"
        onChange={setQuality}
        helper="Integer from 1 to 100; blank uses 100."
        error={qualityError}
      />
      <Text selectable size="sm" style={{ color: theme.warning }}>
        Position writes are write-only over this BLE interface and cannot be
        read back for verification.
      </Text>
      <HStack style={{ gap: eight2FiveSpacing.sm }}>
        <MapButton
          label="Write position"
          testID="map-write-anchor-position"
          isDisabled={trackingActive || Boolean(zError || qualityError)}
          onPress={() =>
            void onSave(parseAnchorCoordinate(zText, mapUnits)!, qualityValue)
          }
        />
        <MapButton label="Cancel" variant="outline" onPress={onCancel} />
      </HStack>
    </VStack>
  );
}

function NumericField({
  testID,
  label,
  value,
  onChange,
  placeholder,
  helper,
  error,
}: {
  testID: string;
  label: string;
  value: string;
  onChange(value: string): void;
  placeholder?: string;
  helper?: string;
  error?: string;
}) {
  const theme = useEight2FiveTheme();
  return (
    <VStack style={{ gap: four }}>
      <Text style={{ color: theme.text }}>{label}</Text>
      <Input
        isInvalid={Boolean(error)}
        style={{ borderColor: error ? theme.danger : theme.border }}
      >
        <InputField
          testID={testID}
          value={value}
          placeholder={placeholder}
          onChangeText={onChange}
          keyboardType="numeric"
          style={{ color: theme.text }}
        />
      </Input>
      {error ? (
        <Text
          selectable
          size="sm"
          accessibilityRole="alert"
          style={{ color: theme.danger }}
        >
          {error}
        </Text>
      ) : helper ? (
        <Text selectable size="sm" style={{ color: theme.textMuted }}>
          {helper}
        </Text>
      ) : null}
    </VStack>
  );
}

const four = 4;
