import React from "react";
import type {
  DiscoveredDeviceSnapshot,
  ManagedDevice,
} from "@eight2five/mobile/pans-manager";
import { mapUnitAbbreviation } from "@eight2five/mobile/pans-manager";
import { AnimatedHeight } from "@eight2five/ui/components/accordion";
import {
  Button,
  ButtonIcon,
  ButtonSpinner,
  ButtonText,
} from "@eight2five/ui/components/button";
import { Divider } from "@eight2five/ui/components/divider";
import { Heading } from "@eight2five/ui/components/heading";
import { Icon } from "@eight2five/ui/components/icon";
import {
  Modal,
  ModalBackdrop,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@eight2five/ui/components/modal";
import { Text } from "@eight2five/ui/components/text";
import { VStack } from "@eight2five/ui/components/vstack";
import {
  eight2FiveRadii,
  eight2FiveSpacing,
  useEight2FiveTheme,
} from "@eight2five/ui/theme";
import { ChevronDown, ChevronUp, X } from "lucide-react-native";

import { AnchorConfigurationSection } from "./components/device-settings/anchor-configuration-section";
import { DestructiveActionSection } from "./components/device-settings/destructive-action-section";
import { FirmwareDiagnosticsSection } from "./components/device-settings/firmware-diagnostics-section";
import { IdentitySection } from "./components/device-settings/identity-section";
import { NetworkPanSection } from "./components/device-settings/network-pan-section";
import { TagConfigurationSection } from "./components/device-settings/tag-configuration-section";
import { useDeviceSettingsDraft } from "./hooks/use-device-settings-draft";
import { useManagedNetworks } from "./manager-context";

import { useDeviceSettingsOperations } from "./hooks/use-device-settings-operations";
import { useDeviceSettingsFields } from "./hooks/use-device-settings-fields";
export interface DeviceSettingsModalProps {
  device?: ManagedDevice;
  discovery?: DiscoveredDeviceSnapshot;
  isOpen: boolean;
  available: boolean;
  onClose(): void;
}

export function DeviceSettingsModal(props: DeviceSettingsModalProps) {
  if (!props.isOpen || !props.device) return null;
  return (
    <DeviceSettingsEditor
      key={props.device.id}
      {...props}
      device={props.device}
    />
  );
}

function DeviceSettingsEditor({
  device,
  discovery,
  isOpen,
  available,
  onClose,
}: DeviceSettingsModalProps & { device: ManagedDevice }) {
  const theme = useEight2FiveTheme();
  const networks = useManagedNetworks();
  const displayNetwork = device?.networkId
    ? networks.find((network) => network.id === device.networkId)
    : undefined;
  const mapUnits = displayNetwork?.settings.mapUnits ?? "metric";
  const draft = useDeviceSettingsDraft({
    device,
    advertisedName: discovery?.name,
    isOpen,
    mapUnits,
  });
  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  const fields = useDeviceSettingsFields(draft);
  const {
    inspecting,
    inspectionError,
    error,
    configurationResult,
    saving,
    save,
    hasUnsavedChanges,
    profile,
    profileChoices,
    profileNetworkId,
    onProfileNetworkChange,
    confirmingDestructiveAction,
    destructiveBusy,
    requestDestructive,
    confirmDestructive,
    cancelDestructive,
  } = useDeviceSettingsOperations(device, available, networks, draft, onClose);
  const form = draft.form;
  const baseline = draft.baseline;
  if (!form || !baseline) return null;
  const hardwareEditable = available && !inspecting;
  const roleFieldsEditable =
    hardwareEditable && baseline.role === form.role && form.role !== undefined;
  const unavailableFieldsText = form.unavailableHardwareFields.length
    ? form.unavailableHardwareFields.join(", ")
    : "None";

  return (
    <Modal
      testID="device-settings-modal-root"
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      avoidKeyboard
    >
      <ModalBackdrop />
      <ModalContent
        testID="device-settings-modal"
        className="shadow-none"
        style={{
          maxHeight: "92%",
          backgroundColor: theme.background,
          borderColor: theme.border,
          borderRadius: eight2FiveRadii.md,
        }}
      >
        <ModalHeader>
          <VStack style={{ gap: 2 }}>
            <Heading size="lg" style={{ color: theme.text }}>
              Device settings
            </Heading>
            <Text selectable size="sm" style={{ color: theme.textMuted }}>
              {available
                ? inspecting
                  ? "Reading device…"
                  : form.source === "actual"
                    ? form.unavailableHardwareFields.length
                      ? "Device read complete · unavailable fields use cached values"
                      : "Values read from device"
                    : "Cached values"
                : "Unavailable · cached values"}
            </Text>
          </VStack>
          <ModalCloseButton accessibilityLabel="Close device settings">
            <Icon as={X} size="xl" style={{ color: theme.icon }} />
          </ModalCloseButton>
        </ModalHeader>
        <ModalBody
          scrollEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: eight2FiveSpacing.lg }}
        >
          <IdentitySection
            testID="device-hardware-label-input"
            hardwareLabel={form.hardwareLabel}
            advertisedName={form.advertisedName}
            source={form.source}
            unavailableFields={form.unavailableHardwareFields}
            available={available}
            editable={hardwareEditable}
            onChangeText={fields.onHardwareLabelChange}
          />
          <NetworkPanSection
            panId={form.panId}
            source={form.source}
            unavailableFields={form.unavailableHardwareFields}
            profileStatus={profile.status}
            profileDisplayName={profile.displayName}
            conflictingProfileNames={profile.conflictNames}
            profileNetworkId={profileNetworkId}
            profileChoices={profileChoices}
            profileSelectDisabled={
              !available || profile.status === "conflict" || inspecting
            }
            onProfileNetworkChange={onProfileNetworkChange}
            role={form.role}
            uwbMode={form.uwbMode}
            ledEnabled={form.ledEnabled}
            hardwareEditable={hardwareEditable}
            roleBaselineAvailable={baseline.role !== undefined}
            onRoleChange={fields.onRoleChange}
            onUwbModeChange={fields.onUwbModeChange}
            onLedEnabledChange={fields.onLedChange}
          />
          {form.role === "anchor" ? (
            <AnchorConfigurationSection
              initiatorEnabled={form.initiatorEnabled}
              positionX={draft.positionInputs.x}
              positionY={draft.positionInputs.y}
              positionZ={draft.positionInputs.z}
              positionQuality={form.positionQuality ?? ""}
              coordinateUnit={mapUnitAbbreviation(mapUnits)}
              imperial={mapUnits === "imperial"}
              editable={roleFieldsEditable}
              errors={draft.errors}
              onInitiatorChange={fields.onInitiatorChange}
              onPositionXChange={fields.onPositionXChange}
              onPositionYChange={fields.onPositionYChange}
              onPositionZChange={fields.onPositionZChange}
              onPositionQualityChange={fields.onQualityChange}
            />
          ) : null}
          {form.role === "tag" ? (
            <TagConfigurationSection
              locationEngineEnabled={form.locationEngineEnabled}
              lowPowerModeEnabled={form.lowPowerModeEnabled}
              stationaryDetectionEnabled={form.stationaryDetectionEnabled}
              locationDataMode={form.locationDataMode}
              movingUpdateRateMs={form.movingUpdateRateMs}
              stationaryUpdateRateMs={form.stationaryUpdateRateMs}
              source={form.source}
              unavailableFields={form.unavailableHardwareFields}
              editable={roleFieldsEditable}
              onLocationEngineChange={fields.onLocationEngineChange}
              onLowPowerModeChange={fields.onLowPowerChange}
              onStationaryDetectionChange={fields.onStationaryChange}
              onLocationDataModeChange={fields.onLocationDataModeChange}
            />
          ) : null}
          <Button
            testID="toggle-device-advanced"
            variant="ghost"
            className="justify-between"
            onPress={() => setAdvancedOpen((value) => !value)}
          >
            <ButtonText>Firmware and diagnostics</ButtonText>
            <ButtonIcon
              as={advancedOpen ? ChevronUp : ChevronDown}
              style={{ color: theme.icon }}
            />
          </Button>
          <AnimatedHeight isExpanded={advancedOpen} duration={200}>
            <FirmwareDiagnosticsSection
              selectedFirmware={form.selectedFirmware}
              firmwareUpdateEnabled={form.firmwareUpdateEnabled}
              hardwareEditable={hardwareEditable}
              transportDeviceId={device.transportDeviceId}
              nodeIdHex={device.nodeIdHex}
              unavailableFieldsText={unavailableFieldsText}
              onSelectedFirmwareChange={fields.onFirmwareSlotChange}
              onFirmwareUpdateChange={fields.onFirmwareUpdateChange}
            />
          </AnimatedHeight>
          <DestructiveActionSection
            available={available}
            confirmationVisible={confirmingDestructiveAction}
            busy={destructiveBusy}
            onRequest={requestDestructive}
            onConfirm={confirmDestructive}
            onCancel={cancelDestructive}
          />
          {inspectionError ? (
            <ResultText
              tone="warning"
              message={`Inspection failed; cached values retained. ${inspectionError}`}
            />
          ) : null}
          {configurationResult ? (
            <VStack testID="device-configuration-results" style={{ gap: 4 }}>
              {configurationResult.writes.map((write) => (
                <ResultText
                  key={write.field}
                  tone={write.warning ? "warning" : "muted"}
                  message={`${write.field}: ${write.status}${
                    write.actual === undefined
                      ? ""
                      : ` · readback ${String(write.actual)}`
                  }${write.warning ? ` — ${write.warning}` : ""}`}
                />
              ))}
            </VStack>
          ) : null}
          {error ? <ResultText tone="error" message={error} /> : null}
        </ModalBody>
        <Divider style={{ backgroundColor: theme.border }} />
        <ModalFooter className="pt-4">
          <Button variant="ghost" onPress={onClose}>
            <ButtonText>Close</ButtonText>
          </Button>
          {saving || hasUnsavedChanges ? (
            <Button
              testID="save-device-settings"
              isDisabled={saving || draft.hasErrors}
              onPress={() => void save()}
            >
              {saving ? <ButtonSpinner color={theme.raw.white} /> : null}
              <ButtonText>Save</ButtonText>
            </Button>
          ) : null}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

function ResultText({
  tone,
  message,
}: {
  tone: "error" | "warning" | "success" | "muted";
  message: string;
}) {
  const theme = useEight2FiveTheme();
  const color = {
    error: theme.danger,
    warning: theme.warning,
    success: theme.success,
    muted: theme.textMuted,
  }[tone];
  return (
    <Text
      selectable
      accessibilityRole={tone === "error" ? "alert" : undefined}
      size="sm"
      style={{ color }}
    >
      {message}
    </Text>
  );
}
