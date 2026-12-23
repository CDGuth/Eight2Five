import React from "react";
import type {
  ManagedDevice,
  ManagedNetwork,
  PansConfigurationResult,
} from "@eight2five/mobile/pans-manager";
import {
  formatPanId,
  getNetworkDisplayName,
  resolveCachedProfileMatch,
} from "@eight2five/mobile/pans-manager";

import { useDeviceConfigurationActions } from "../actions/device-configuration-actions";
import { shouldAutoInspectDevice } from "../device-settings-form";
import type { useDeviceSettingsDraft } from "../hooks/use-device-settings-draft";
import { displayError } from "../manager-utils";

type Draft = ReturnType<typeof useDeviceSettingsDraft>;

function useDeviceInspection(
  deviceId: string,
  available: boolean,
  mergeInspection: Draft["mergeInspection"],
  mounted: React.RefObject<boolean>,
) {
  const { inspect: inspectDevice } = useDeviceConfigurationActions();
  const [inspecting, setInspecting] = React.useState(false);
  const [inspectionError, setInspectionError] = React.useState<string>();
  const inspectionAttempted = React.useRef(false);
  React.useEffect(() => {
    if (
      !deviceId ||
      !shouldAutoInspectDevice(true, available, inspectionAttempted.current)
    )
      return;
    inspectionAttempted.current = true;
    let inspectionStarted = false;
    const frame = requestAnimationFrame(() => {
      inspectionStarted = true;
      setInspecting(true);
      setInspectionError(undefined);
      inspectDevice(deviceId)
        .then((result) => {
          if (mounted.current) mergeInspection(result);
        })
        .catch((cause) => {
          if (mounted.current) setInspectionError(displayError(cause));
        })
        .finally(() => {
          if (mounted.current) setInspecting(false);
        });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (!inspectionStarted) inspectionAttempted.current = false;
    };
  }, [available, deviceId, mergeInspection, inspectDevice, mounted]);

  return { inspecting, inspectionError };
}

export function useDeviceSettingsOperations(
  device: ManagedDevice,
  available: boolean,
  networks: ManagedNetwork[],
  draft: Draft,
  onClose: () => void,
) {
  const {
    applyConfiguration: applyDeviceConfiguration,
    assignToNetwork,
    deleteOffline: deleteOfflineDevice,
    unassignOnline: unassignOnlineDevice,
  } = useDeviceConfigurationActions();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [configurationResult, setConfigurationResult] =
    React.useState<PansConfigurationResult>();
  const [confirmingDestructiveAction, setConfirmingDestructiveAction] =
    React.useState(false);
  const [destructiveBusy, setDestructiveBusy] = React.useState(false);
  /** User-selected saved network id, or `unassigned`. */
  const [selectedProfileNetworkId, setSelectedProfileNetworkId] =
    React.useState<string>("unassigned");
  const [profileSelectionDirty, setProfileSelectionDirty] =
    React.useState(false);
  const mounted = React.useRef(true);
  React.useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { inspecting, inspectionError } = useDeviceInspection(
    device.id,
    available,
    draft.mergeInspection,
    mounted,
  );
  const profile = React.useMemo(() => {
    const match = resolveCachedProfileMatch(networks, draft.form?.panId);
    const matches = match.matchingNetworkIds
      .map((id) => networks.find((network) => network.id === id))
      .filter((network) => network !== undefined);
    return {
      status: match.status,
      networkId: match.networkId,
      displayName: matches[0] ? getNetworkDisplayName(matches[0]) : undefined,
      conflictNames: matches.map(getNetworkDisplayName),
    };
  }, [draft.form?.panId, networks]);

  const baselineProfileNetworkId = profile.networkId ?? "unassigned";
  const profileNetworkId = profileSelectionDirty
    ? selectedProfileNetworkId
    : baselineProfileNetworkId;
  const hasUnsavedChanges =
    draft.dirty || profileNetworkId !== baselineProfileNetworkId;

  const profileChoices = React.useMemo(
    () => [
      { label: "Unassigned", value: "unassigned" },
      ...networks.map((network) => ({
        label: `${getNetworkDisplayName(network)} · ${formatPanId(
          network.panId,
        )}`,
        value: network.id,
      })),
    ],
    [networks],
  );

  const onProfileNetworkChange = React.useCallback((value: string) => {
    setProfileSelectionDirty(true);
    setSelectedProfileNetworkId(value);
  }, []);

  const save = async () => {
    if (draft.hasErrors) {
      setError("Correct the highlighted anchor position fields before saving.");
      return;
    }

    const hardwareChanges = draft.diff?.hardwareChanges ?? {};
    const assignmentTarget =
      profileSelectionDirty &&
      profileNetworkId !== baselineProfileNetworkId &&
      profileNetworkId !== "unassigned"
        ? profileNetworkId
        : undefined;
    const wantsUnassign =
      profileSelectionDirty &&
      profileNetworkId === "unassigned" &&
      baselineProfileNetworkId !== "unassigned";
    if (
      !Object.keys(hardwareChanges).length &&
      !assignmentTarget &&
      !wantsUnassign
    )
      return;
    setSaving(true);
    setError(undefined);
    setConfigurationResult(undefined);
    try {
      const failures: string[] = [];
      if (Object.keys(hardwareChanges).length) {
        if (!available)
          failures.push(
            "Hardware changes were not applied because the device is unavailable.",
          );
        else
          try {
            const result = await applyDeviceConfiguration(
              device.id,
              hardwareChanges,
            );
            if (!mounted.current) return;
            setConfigurationResult(result);
            draft.applySaveResult(result);
            if (result.error)
              failures.push(
                result.error.message ?? "Hardware configuration failed.",
              );
          } catch (cause) {
            failures.push(`Hardware: ${displayError(cause)}`);
          }
      }
      if (!mounted.current) return;
      if (wantsUnassign) {
        setSelectedProfileNetworkId(baselineProfileNetworkId);
        setProfileSelectionDirty(false);
        failures.push(
          "Clearing a saved network association requires Unassign device below, which writes the default PAN ID to hardware.",
        );
      } else if (assignmentTarget) {
        if (!available) {
          setSelectedProfileNetworkId(baselineProfileNetworkId);
          setProfileSelectionDirty(false);
          failures.push(
            "Profile assignment requires the device to be available.",
          );
        } else {
          try {
            const result = await assignToNetwork({
              deviceId: device.id,
              targetNetworkId: assignmentTarget,
            });
            if (!mounted.current) return;
            if (result.configuration) {
              setConfigurationResult(result.configuration);
              if (result.configuration.inspected)
                draft.applySaveResult(result.configuration);
            }
            if (result.outcome === "assigned") {
              setProfileSelectionDirty(false);
              setSelectedProfileNetworkId(assignmentTarget);
            } else {
              setSelectedProfileNetworkId(baselineProfileNetworkId);
              setProfileSelectionDirty(false);
              failures.push(
                result.error?.message ?? "Profile assignment failed.",
              );
            }
          } catch (cause) {
            if (!mounted.current) return;
            setSelectedProfileNetworkId(baselineProfileNetworkId);
            setProfileSelectionDirty(false);
            failures.push(`Profile assignment: ${displayError(cause)}`);
          }
        }
      }
      if (failures.length) setError(failures.join("\n"));
    } catch (cause) {
      if (mounted.current) setError(displayError(cause));
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  const runDestructiveAction = React.useCallback(async () => {
    setDestructiveBusy(true);
    setError(undefined);
    setConfigurationResult(undefined);
    try {
      if (!available) {
        await deleteOfflineDevice(device.id);
        if (mounted.current) onClose();
        return;
      }
      const result = await unassignOnlineDevice(device.id);
      if (!mounted.current) return;
      setConfigurationResult(result);
      if (result.error) {
        setError(result.error.message);
        return;
      }
      onClose();
    } catch (cause) {
      if (mounted.current) setError(displayError(cause));
    } finally {
      if (mounted.current) setDestructiveBusy(false);
    }
  }, [available, deleteOfflineDevice, device, onClose, unassignOnlineDevice]);
  const requestDestructive = React.useCallback(
    () => setConfirmingDestructiveAction(true),
    [],
  );
  const confirmDestructive = React.useCallback(() => {
    void runDestructiveAction();
  }, [runDestructiveAction]);
  const cancelDestructive = React.useCallback(() => {
    setConfirmingDestructiveAction(false);
  }, []);

  return {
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
  };
}
