import React from "react";
import type {
  DeviceConfigurationSnapshot,
  DisplayDevice,
  ManagedDeviceConfig,
  ManagedNetwork,
} from "@eight2five/mobile/pans-manager";
import {
  formatPanId,
  getNetworkDisplayName,
} from "@eight2five/mobile/pans-manager";
import { Divider } from "@eight2five/ui/components/divider";
import { HStack } from "@eight2five/ui/components/hstack";
import { Text } from "@eight2five/ui/components/text";
import {
  eight2FiveFonts,
  eight2FiveSpacing,
  useEight2FiveTheme,
} from "@eight2five/ui/theme";
import { VStack } from "@eight2five/ui/components/vstack";

import {
  formatAnchorPosition,
  formatBoolean,
  formatMilliseconds,
  formatPanStatus,
  formatTimestamp,
} from "../network-device-format";
export function DeviceDetails({
  device,
  network,
  snapshot,
  rssiLabel,
}: {
  device: DisplayDevice;
  network?: ManagedNetwork;
  snapshot?: DeviceConfigurationSnapshot;
  rssiLabel: string;
}) {
  const config = device.savedDevice?.lastKnownConfig ?? snapshot?.config;
  const inspection = snapshot?.inspection;
  const lastSeen =
    device.discovery?.lastSeenAt ?? device.savedDevice?.lastSeenAt;
  const warnings = [
    ...(inspection?.warnings ?? []),
    ...(device.discovery?.reason ? [device.discovery.reason] : []),
  ];

  return (
    <VStack style={{ paddingVertical: eight2FiveSpacing.sm }}>
      <DetailSection title="Identity">
        <DetailRow
          label="Node ID"
          value={
            inspection?.deviceInfo?.nodeIdHex ?? device.savedDevice?.nodeIdHex
          }
        />
        <DetailRow label="Transport" value="BLE" />
        <DetailRow
          label="Transport ID"
          value={device.transportDeviceId || undefined}
        />
        <DetailRow
          label="Hardware label"
          value={
            inspection?.label ?? config?.label ?? device.savedDevice?.label
          }
        />
        <DetailRow label="Last seen" value={formatTimestamp(lastSeen)} />
        <DetailRow label="RSSI" value={rssiLabel} />
      </DetailSection>

      <DetailSection title="Configuration">
        <DetailRow
          label="Saved profile"
          value={network ? getNetworkDisplayName(network) : "Unassigned"}
        />
        <DetailRow
          label="Last-read PAN"
          value={
            config?.panId === undefined ? undefined : formatPanId(config.panId)
          }
        />
        <DetailRow
          label="Role"
          value={config?.role ?? device.savedDevice?.role}
        />
        <DetailRow label="UWB" value={config?.uwbMode} />
        <DetailRow label="LED" value={formatBoolean(config?.ledEnabled)} />
        <DetailRow
          label="Initiator"
          value={
            config?.role === "anchor"
              ? formatBoolean(config.initiatorEnabled)
              : undefined
          }
        />
        <DetailRow
          label="Firmware selection"
          value={
            (inspection?.operationMode.selectedFirmware ??
              config?.selectedFirmware) === undefined
              ? undefined
              : `Slot ${
                  inspection?.operationMode.selectedFirmware ??
                  config?.selectedFirmware
                }`
          }
        />
        <DetailRow
          label="Firmware update"
          value={formatBoolean(config?.firmwareUpdateEnabled)}
        />
        <TagModeRows config={config} />
        <DetailRow
          label="Anchor saved position"
          value={formatAnchorPosition(
            config,
            network?.settings.mapUnits ?? "metric",
          )}
        />
      </DetailSection>

      <DetailSection title="Status" last>
        <DetailRow
          label="Availability"
          value={device.available ? "Available" : "Not detected"}
        />
        <DetailRow label="Connection" value="Disconnected · cached details" />
        <DetailRow
          label="Snapshot"
          value={formatTimestamp(
            inspection?.inspectedAt ?? snapshot?.capturedAt,
          )}
        />
        <DetailRow
          label="PAN status"
          value={formatPanStatus(network, config)}
        />
        <DetailRow
          label="Warnings"
          value={warnings.length ? warnings.join(" · ") : "—"}
        />
      </DetailSection>
    </VStack>
  );
}

function TagModeRows({ config }: { config: ManagedDeviceConfig | undefined }) {
  const tag = config?.role === "tag" ? config : undefined;
  return (
    <>
      <DetailRow
        label="Location engine"
        value={formatBoolean(tag?.locationEngineEnabled)}
      />
      <DetailRow
        label="Low power"
        value={formatBoolean(tag?.lowPowerModeEnabled)}
      />
      <DetailRow
        label="Stationary detection"
        value={formatBoolean(tag?.stationaryDetectionEnabled)}
      />
      <DetailRow label="Location data mode" value={tag?.locationDataMode} />
      <DetailRow
        label="Moving update"
        value={formatMilliseconds(tag?.movingUpdateRateMs)}
      />
      <DetailRow
        label="Stationary update"
        value={formatMilliseconds(tag?.stationaryUpdateRateMs)}
      />
    </>
  );
}

function DetailSection({
  title,
  children,
  last = false,
}: {
  title: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  const theme = useEight2FiveTheme();
  return (
    <VStack style={{ gap: eight2FiveSpacing.xs }}>
      <Text
        size="sm"
        style={{
          color: theme.text,
          fontFamily: eight2FiveFonts.styleSemibold,
          paddingTop: eight2FiveSpacing.sm,
        }}
      >
        {title}
      </Text>
      {children}
      {!last ? (
        <Divider
          style={{
            backgroundColor: theme.border,
            marginTop: eight2FiveSpacing.sm,
          }}
        />
      ) : null}
    </VStack>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode | undefined;
}) {
  const theme = useEight2FiveTheme();
  return (
    <HStack
      className="min-h-7 items-start justify-between"
      style={{ gap: eight2FiveSpacing.md }}
    >
      <Text size="sm" style={{ color: theme.textMuted }}>
        {label}
      </Text>
      <Text
        selectable
        size="sm"
        className="shrink text-right"
        style={{
          color: theme.text,
          fontFamily: eight2FiveFonts.utilitySemibold,
          fontVariant: ["tabular-nums"],
        }}
      >
        {value ?? "Unavailable"}
      </Text>
    </HStack>
  );
}
