import React from "react";
import type {
  DeviceConfigurationSnapshot,
  DisplayDevice,
  ManagedNetwork,
  PansInspectionResult,
} from "@eight2five/mobile/pans-manager";
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionIcon,
  AccordionItem,
  AccordionTrigger,
} from "@eight2five/ui/components/accordion";
import {
  Button,
  ButtonIcon,
  ButtonSpinner,
  ButtonText,
} from "@eight2five/ui/components/button";
import { Divider } from "@eight2five/ui/components/divider";
import { HStack } from "@eight2five/ui/components/hstack";
import { Icon } from "@eight2five/ui/components/icon";
import { Text } from "@eight2five/ui/components/text";
import {
  eight2FiveFonts,
  eight2FiveSpacing,
  useEight2FiveTheme,
} from "@eight2five/ui/theme";
import { VStack } from "@eight2five/ui/components/vstack";
import {
  BluetoothOff,
  ChevronDown,
  RefreshCw,
  Settings,
} from "lucide-react-native";

import { displayError } from "../manager-utils";
import { getRssiSignalIcon } from "../rssi-signal";
import { SettingInfoCard } from "./setting-help";

import { DeviceDetails } from "./network-device-details";
import {
  formatRssi,
  profileStatusLabel,
  formatTimestamp,
} from "../network-device-format";
export interface NetworkDeviceRowProps {
  device: DisplayDevice;
  network?: ManagedNetwork;
  snapshot?: DeviceConfigurationSnapshot;
  expanded: boolean;
  onExpandedChange(expanded: boolean): void;
  onOpenSettings(): Promise<void>;
  onRefresh?(): Promise<PansInspectionResult>;
}

export function NetworkDeviceRow({
  device,
  network,
  snapshot,
  expanded,
  onExpandedChange,
  onOpenSettings,
  onRefresh,
}: NetworkDeviceRowProps) {
  const theme = useEight2FiveTheme();
  const [settingsLoading, setSettingsLoading] = React.useState(false);
  const [settingsError, setSettingsError] = React.useState<string>();
  const [refreshLoading, setRefreshLoading] = React.useState(false);
  const [refreshError, setRefreshError] = React.useState<string>();
  const [refreshResult, setRefreshResult] =
    React.useState<PansInspectionResult>();
  const rawRssi = device.discovery?.rssi;
  const stale = device.discovery?.stale === true;
  const RssiIcon = getRssiSignalIcon(rawRssi, stale);
  const rssiMuted = stale || !Number.isFinite(rawRssi);
  const rssiLabel = formatRssi(rawRssi, stale);
  const profileStatus = profileStatusLabel(device);

  const openSettings = async () => {
    setSettingsLoading(true);
    setSettingsError(undefined);
    try {
      await onOpenSettings();
    } catch (error) {
      setSettingsError(displayError(error));
    } finally {
      setSettingsLoading(false);
    }
  };

  const refresh = async () => {
    if (!onRefresh) return;
    setRefreshLoading(true);
    setRefreshError(undefined);
    setRefreshResult(undefined);
    try {
      setRefreshResult(await onRefresh());
    } catch (error) {
      setRefreshError(displayError(error));
    } finally {
      setRefreshLoading(false);
    }
  };

  const trigger = (
    <AccordionTrigger
      testID={`device-toggle-${device.key}`}
      className="min-h-11 flex-1"
      accessibilityLabel={`${device.displayName} details, ${profileStatus}, ${rssiLabel}`}
      accessibilityHint={
        expanded ? "Collapse device details" : "Expand device details"
      }
      accessibilityState={{ expanded }}
    >
      <VStack className="flex-1" style={{ gap: eight2FiveSpacing.xs }}>
        <Text
          size="lg"
          style={{
            color: device.available ? theme.text : theme.textMuted,
            fontFamily: eight2FiveFonts.styleSemibold,
          }}
        >
          {device.displayName}
        </Text>
        <Text
          selectable
          size="sm"
          style={{
            color: theme.textMuted,
          }}
        >
          {device.canonicalIdentifier}
        </Text>
        {device.status !== "assigned-matching" || !device.available ? (
          <Text
            testID={`device-profile-status-${device.id}`}
            selectable
            size="sm"
            style={{
              color:
                device.status === "pan-conflict"
                  ? theme.danger
                  : theme.textMuted,
            }}
          >
            {profileStatus}
          </Text>
        ) : null}
      </VStack>
      <HStack
        testID={device.available ? undefined : `device-offline-${device.id}`}
        accessible
        accessibilityRole="image"
        accessibilityLabel={device.available ? rssiLabel : "Bluetooth offline"}
      >
        <Icon
          as={device.available ? RssiIcon : BluetoothOff}
          size="lg"
          style={{
            color:
              !device.available || rssiMuted ? theme.textMuted : theme.icon,
          }}
        />
      </HStack>
    </AccordionTrigger>
  );

  return (
    <Accordion
      type="multiple"
      value={expanded ? [device.key] : []}
      onValueChange={(values) => onExpandedChange(values.includes(device.key))}
      isCollapsible
    >
      <AccordionItem value={device.key}>
        <AccordionHeader className="m-0 py-0">
          <HStack
            className="w-full items-center"
            style={{ paddingVertical: eight2FiveSpacing.sm }}
          >
            {trigger}
            <Button
              testID={`device-settings-${device.key}`}
              size="icon"
              variant="ghost"
              isDisabled={settingsLoading}
              accessibilityLabel={`Settings for ${device.displayName}`}
              accessibilityHint="Opens hardware-derived device settings"
              accessibilityState={{
                disabled: settingsLoading,
              }}
              onPress={() => void openSettings()}
            >
              <ButtonIcon
                as={Settings}
                style={{
                  color: device.available ? theme.icon : theme.textMuted,
                }}
              />
            </Button>
            <AccordionIcon
              as={ChevronDown}
              style={{ color: device.available ? theme.icon : theme.textMuted }}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </HStack>
        </AccordionHeader>
        <Divider style={{ backgroundColor: theme.border }} />
        <AccordionContent className="pb-0">
          {device.status === "pan-conflict" ? (
            <SettingInfoCard
              tone="error"
              testID={`device-profile-conflict-${device.id}`}
            >
              This hardware PAN ID matches more than one saved profile. Repair
              the duplicate PAN profiles before managing this device.
            </SettingInfoCard>
          ) : null}
          <DeviceDetails
            device={device}
            network={network}
            snapshot={snapshot}
            rssiLabel={rssiLabel}
          />
          {onRefresh ? (
            <Button
              testID={`refresh-device-${device.savedDevice!.id}`}
              size="sm"
              variant="ghost"
              className="self-start"
              isDisabled={refreshLoading}
              accessibilityLabel={`Refresh ${device.displayName} from device`}
              accessibilityState={{
                busy: refreshLoading,
                disabled: refreshLoading,
              }}
              onPress={() => void refresh()}
            >
              {refreshLoading ? (
                <ButtonSpinner color={theme.textMuted} />
              ) : (
                <ButtonIcon as={RefreshCw} style={{ color: theme.icon }} />
              )}
              <ButtonText style={{ color: theme.text }}>
                Refresh from device
              </ButtonText>
            </Button>
          ) : null}
          {refreshError ? (
            <InlineResult tone="error" message={refreshError} />
          ) : null}
          {refreshResult ? (
            <InlineResult
              tone="muted"
              message={`Refreshed ${formatTimestamp(
                refreshResult.inspectedAt,
              )}`}
            />
          ) : null}
          {settingsError ? (
            <InlineResult tone="error" message={settingsError} />
          ) : null}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export const networkDeviceRowPropsEqual = (
  previous: NetworkDeviceRowProps,
  next: NetworkDeviceRowProps,
) =>
  previous.device.key === next.device.key &&
  previous.device.id === next.device.id &&
  previous.device.displayName === next.device.displayName &&
  previous.device.canonicalIdentifier === next.device.canonicalIdentifier &&
  previous.device.status === next.device.status &&
  previous.device.cachedPanId === next.device.cachedPanId &&
  previous.device.available === next.device.available &&
  previous.device.savedDevice === next.device.savedDevice &&
  previous.device.discovery === next.device.discovery &&
  previous.network === next.network &&
  previous.snapshot === next.snapshot &&
  previous.expanded === next.expanded &&
  Boolean(previous.onRefresh) === Boolean(next.onRefresh);

export const MemoizedNetworkDeviceRow = React.memo(
  NetworkDeviceRow,
  networkDeviceRowPropsEqual,
);

function InlineResult({
  tone,
  message,
}: {
  tone: "error" | "muted";
  message: string;
}) {
  const theme = useEight2FiveTheme();
  return (
    <Text
      selectable
      size="sm"
      style={{
        color: tone === "error" ? theme.danger : theme.textMuted,
        paddingBottom: eight2FiveSpacing.sm,
      }}
    >
      {message}
    </Text>
  );
}
