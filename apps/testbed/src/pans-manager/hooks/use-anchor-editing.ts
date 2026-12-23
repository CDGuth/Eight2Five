import React from "react";
import {
  getDeviceDisplayName,
  type GridPoint,
  type ManagedDevice,
  type ManagedNetwork,
} from "@eight2five/mobile/pans-manager";

import { useDeviceConfigurationActions } from "../actions/device-configuration-actions";
import { displayError } from "../manager-utils";
import type {
  PansMapTrackingStatus,
  PendingAnchorEdit,
} from "../manager-map-controller";

export function useAnchorEditing(
  devices: ManagedDevice[],
  networks: ManagedNetwork[],
  selectedNetworkIds: Set<string>,
  trackingStatus: PansMapTrackingStatus,
  setSelectedNodeId: (id: string) => void,
  editingEnabled: boolean,
  setEditingEnabledState: (value: boolean) => void,
) {
  const { applyConfiguration: applyDeviceConfiguration } =
    useDeviceConfigurationActions();
  const [selectedAnchorId, setSelectedAnchorId] = React.useState<string>();
  const [pendingAnchorEdit, setPendingAnchorEdit] =
    React.useState<PendingAnchorEdit>();
  const [editResult, setEditResult] = React.useState<string>();
  const setEditingEnabled = React.useCallback(
    (enabled: boolean) => {
      if (enabled && trackingStatus !== "stopped" && trackingStatus !== "error")
        return;
      setEditingEnabledState(enabled);
      if (!enabled) setPendingAnchorEdit(undefined);
    },
    [trackingStatus, setEditingEnabledState],
  );

  const editableAnchors = React.useMemo(
    () =>
      devices
        .filter(
          (device) =>
            Boolean(device.networkId) &&
            selectedNetworkIds.has(device.networkId!) &&
            (device.lastKnownConfig?.role === "anchor" ||
              device.role === "anchor"),
        )
        .sort((left, right) =>
          getDeviceDisplayName(left).localeCompare(getDeviceDisplayName(right)),
        ),
    [devices, selectedNetworkIds],
  );

  const setPendingAnchorCoordinate = React.useCallback(
    (coordinate: GridPoint) => {
      if (!editingEnabled || !selectedAnchorId) return;
      const device = editableAnchors.find(
        (anchor) => anchor.id === selectedAnchorId,
      );
      if (!device) return;
      const network = networks.find((item) => item.id === device.networkId);
      const existing =
        device.lastKnownConfig?.role === "anchor"
          ? device.lastKnownConfig.position
          : undefined;
      setPendingAnchorEdit({
        anchorId: device.id,
        coordinate,
        zMeters:
          existing?.zMeters ?? network?.settings.defaultAnchorHeightMeters ?? 0,
        quality: existing?.quality ?? 100,
      });
      setEditResult(undefined);
    },
    [editableAnchors, editingEnabled, networks, selectedAnchorId],
  );

  const savePendingAnchorEdit = React.useCallback(
    async (zMeters: number, quality = 100) => {
      if (
        !pendingAnchorEdit ||
        trackingStatus === "running" ||
        trackingStatus === "starting" ||
        trackingStatus === "stopping" ||
        !Number.isFinite(zMeters) ||
        !Number.isInteger(quality) ||
        quality < 1 ||
        quality > 100
      )
        return setEditResult(
          "Enter a finite Z coordinate and an optional integer quality from 1 to 100.",
        );
      try {
        const result = await applyDeviceConfiguration(
          pendingAnchorEdit.anchorId,
          {
            position: {
              xMeters: pendingAnchorEdit.coordinate.xMeters,
              yMeters: pendingAnchorEdit.coordinate.yMeters,
              zMeters,
              quality,
            },
          },
        );
        if (result.outcome === "failure")
          throw new Error(result.error?.message ?? "Position write failed.");
        setEditResult(
          "Position written. The BLE interface cannot read persisted coordinates back, so this write remains unverified.",
        );
        setPendingAnchorEdit(undefined);
      } catch (error) {
        setEditResult(displayError(error));
      }
    },
    [applyDeviceConfiguration, pendingAnchorEdit, trackingStatus],
  );

  const selectAnchor = React.useCallback(
    (anchorId: string | undefined) => {
      setSelectedAnchorId(anchorId);
      if (anchorId) setSelectedNodeId(anchorId);
    },
    [setSelectedNodeId],
  );
  const cancelPendingAnchorEdit = React.useCallback(
    () => setPendingAnchorEdit(undefined),
    [],
  );
  return {
    selectedAnchorId,
    setSelectedAnchorId: selectAnchor,
    editableAnchors,
    editingEnabled,
    setEditingEnabled,
    pendingAnchorEdit,
    setPendingAnchorCoordinate,
    cancelPendingAnchorEdit,
    savePendingAnchorEdit,
    editResult,
  };
}
