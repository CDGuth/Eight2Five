import React from "react";
import { HStack } from "@eight2five/ui/components/hstack";

import { Text } from "@eight2five/ui/components/text";
import { eight2FiveSpacing, useEight2FiveTheme } from "@eight2five/ui/theme";
import { getDeviceDisplayName } from "@eight2five/mobile/pans-manager";

import type { PansMapDataController } from "../../manager-map-controller";
import { SelectField } from "../manager-ui";
import { SettingHelp } from "../setting-help";

import { SettingsSection, SwitchRow, MapButton, KeyValue } from "./controls";
export const TrackingSettingsSection = React.memo(
  function TrackingSettingsSection({
    trackingSource,
    trackingStatus,
    selectedDirectTagId,
    trackableTags,
    proxyMessage,
    follow,
    retainLastKnown,
    editingEnabled,
    trackingDiagnostic,
    setSelectedDirectTagId,
    setFollow,
    setRetainLastKnown,
    startDirectTracking,
    stopTracking,
    clearLastKnown,
  }: Pick<
    PansMapDataController,
    | "trackingSource"
    | "trackingStatus"
    | "selectedDirectTagId"
    | "trackableTags"
    | "proxyMessage"
    | "follow"
    | "retainLastKnown"
    | "editingEnabled"
    | "trackingDiagnostic"
    | "setSelectedDirectTagId"
    | "setFollow"
    | "setRetainLastKnown"
    | "startDirectTracking"
    | "stopTracking"
    | "clearLastKnown"
  >) {
    const theme = useEight2FiveTheme();
    const active =
      trackingStatus === "running" ||
      trackingStatus === "starting" ||
      trackingStatus === "stopping";
    return (
      <SettingsSection title="Tracking">
        <KeyValue
          label="Active source"
          value={trackingSource === "direct-ble" ? "Direct BLE" : "None"}
        />
        <KeyValue label="Status" value={trackingStatus} />
        <SelectField
          testID="map-direct-tag-select"
          label="Direct BLE tag"
          value={selectedDirectTagId}
          placeholder="Select one saved tag"
          disabled={active}
          choices={trackableTags.map((device) => ({
            label: getDeviceDisplayName(device),
            value: device.id,
          }))}
          onChange={setSelectedDirectTagId}
        />
        <Text selectable size="sm" style={{ color: theme.textMuted }}>
          {proxyMessage}
        </Text>
        <SwitchRow
          label="Follow active tag"
          value={follow}
          onChange={setFollow}
        />
        <SwitchRow
          label="Retain last-known positions"
          value={retainLastKnown}
          onChange={setRetainLastKnown}
        />
        <HStack className="flex-wrap" style={{ gap: eight2FiveSpacing.sm }}>
          {active ? (
            <MapButton
              label="Stop tracking"
              variant="outline"
              testID="map-stop-tracking"
              onPress={stopTracking}
            />
          ) : (
            <MapButton
              label="Start direct tracking"
              testID="map-start-tracking"
              isDisabled={!selectedDirectTagId || editingEnabled}
              onPress={startDirectTracking}
            />
          )}
          <MapButton
            label="Clear last-known"
            variant="outline"
            testID="map-clear-last-known"
            onPress={clearLastKnown}
          />
        </HStack>
        {trackingDiagnostic ? (
          <Text selectable size="sm" style={{ color: theme.warning }}>
            {trackingDiagnostic}
          </Text>
        ) : null}
      </SettingsSection>
    );
  },
);

export const LiveDiagnosticsSettingsSection = React.memo(
  function LiveDiagnosticsSettingsSection({
    counters,
  }: {
    counters: NonNullable<PansMapDataController["trackingCounters"]>;
  }) {
    return (
      <SettingsSection title="Live pipeline">
        <KeyValue
          label="Native notifications"
          value={String(counters.notificationEvents)}
        />
        <KeyValue
          label="Matching device"
          value={String(counters.matchingDeviceNotifications)}
        />
        <KeyValue
          label="Decoded frames"
          value={String(counters.decodedFrames)}
        />
        <KeyValue
          label="Position frames"
          value={String(counters.positionFrames)}
        />
        <KeyValue
          label="Map position updates"
          value={String(counters.mapPositionUpdates)}
        />
        <KeyValue
          label="Decode failures"
          value={String(counters.decodeFailures)}
        />
        <KeyValue
          label="Native sequence discontinuities"
          value={String(counters.nativeSequenceDiscontinuities)}
        />
        {counters.negotiatedMtu !== undefined ? (
          <KeyValue
            label="Negotiated MTU"
            value={String(counters.negotiatedMtu)}
          />
        ) : null}
        <SettingHelp title="Pipeline counters">
          Counters separate native callbacks, device-ID filtering, decoding,
          position-bearing frames, and SharedValue map updates. A sequence
          discontinuity is diagnostic evidence, not proof of a dropped frame,
          because the native sequence is process-wide.
        </SettingHelp>
      </SettingsSection>
    );
  },
);
