import React from "react";
import type { useDeviceSettingsDraft } from "./use-device-settings-draft";

export function useDeviceSettingsFields({
  updateField: update,
  updatePosition,
}: Pick<
  ReturnType<typeof useDeviceSettingsDraft>,
  "updateField" | "updatePosition"
>) {
  return React.useMemo(
    () => ({
      onHardwareLabelChange: (value: string) => update("hardwareLabel", value),
      onRoleChange: (value: "anchor" | "tag") => update("role", value),
      onUwbModeChange: (value: "active" | "passive" | "off") =>
        update("uwbMode", value),
      onLedChange: (value: boolean) => update("ledEnabled", value),
      onInitiatorChange: (value: boolean) => update("initiatorEnabled", value),
      onQualityChange: (value: string) => update("positionQuality", value),
      onLocationEngineChange: (value: boolean) =>
        update("locationEngineEnabled", value),
      onLowPowerChange: (value: boolean) =>
        update("lowPowerModeEnabled", value),
      onStationaryChange: (value: boolean) =>
        update("stationaryDetectionEnabled", value),
      onLocationDataModeChange: (value: 0 | 1 | 2) =>
        update("locationDataMode", value),
      onFirmwareSlotChange: (value: 1 | 2) => update("selectedFirmware", value),
      onFirmwareUpdateChange: (value: boolean) =>
        update("firmwareUpdateEnabled", value),
      onPositionXChange: (value: string) => updatePosition("x", value),
      onPositionYChange: (value: string) => updatePosition("y", value),
      onPositionZChange: (value: string) => updatePosition("z", value),
    }),
    [update, updatePosition],
  );
}
