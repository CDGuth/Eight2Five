import React from "react";
import type {
  AssignDeviceToNetworkProfileInput,
  DiscoveredDeviceSnapshot,
  ManagedNetwork,
  MigrateNetworkProfilePanInput,
  PansConfigurationResult,
} from "@eight2five/mobile/pans-manager";
import {
  assertNetworkProfilePanId,
  assertUniqueName,
  DEFAULT_MANAGED_NETWORK_SETTINGS,
} from "@eight2five/mobile/pans-manager";

import { createManagerId } from "../manager-utils";

import type {
  PansManagerRuntime,
  NetworkCreationInput,
  NetworkCreationResult,
} from "../manager-context";
import type { usePersistedState } from "./persisted-state";
export function useCommissioning(
  runtime: PansManagerRuntime | undefined,
  discoveries: DiscoveredDeviceSnapshot[],
  clearSelection: () => void,
  {
    persistDiscovery,
    publishDevice,
    publishNetwork,
    refreshPersisted,
  }: Pick<
    ReturnType<typeof usePersistedState>,
    "persistDiscovery" | "publishDevice" | "publishNetwork" | "refreshPersisted"
  >,
) {
  const assignDiscoveries = React.useCallback(
    async (networkId: string, ids: string[]) => {
      if (!runtime) throw new Error("Manager is not ready.");
      for (const id of ids) {
        const discovery = discoveries.find(
          (item) => item.transportDeviceId === id,
        );
        if (!discovery) continue;
        const device = await persistDiscovery(discovery);
        const assignment =
          await runtime.commissioning.assignDeviceToNetworkProfile({
            deviceId: device.id,
            targetNetworkId: networkId,
          });
        if (assignment.device)
          await publishDevice(assignment.device.id, assignment.device);
        if (assignment.network) {
          publishNetwork(assignment.network);
        }
        if (assignment.outcome !== "assigned") {
          throw new Error(
            assignment.error?.message ?? "Network profile assignment failed.",
          );
        }
      }
      clearSelection();
    },
    [
      clearSelection,
      discoveries,
      persistDiscovery,
      publishNetwork,
      publishDevice,
      runtime,
    ],
  );

  const createNetwork = React.useCallback(
    async (input: NetworkCreationInput): Promise<NetworkCreationResult> => {
      if (!runtime) throw new Error("Manager is not ready.");

      assertNetworkProfilePanId(input.panId);
      const currentProfiles = await runtime.repository.listNetworks();
      if (currentProfiles.some((n) => n.panId === input.panId))
        throw new Error("Another saved network uses this ID.");
      assertUniqueName(
        input.name,
        currentProfiles.map((network) => network.name),
      );
      const now = Date.now();
      const network: ManagedNetwork = {
        id: createManagerId("network"),
        name: input.name.trim(),
        panId: input.panId,
        settings: DEFAULT_MANAGED_NETWORK_SETTINGS,
        ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
      };
      // Persist the profile before touching hardware so partial commissioning is recoverable.
      const savedNetwork = await runtime.repository.saveNetwork(network);
      publishNetwork(savedNetwork);
      const configurations: PansConfigurationResult[] = [];
      for (const discovery of input.discoveries) {
        const device = await persistDiscovery(discovery);
        const assignment =
          await runtime.commissioning.assignDeviceToNetworkProfile({
            deviceId: device.id,
            targetNetworkId: network.id,
          });
        configurations.push(
          assignment.configuration ?? {
            deviceId: device.id,
            transportDeviceId: device.transportDeviceId,
            outcome: "failure",
            writes: [],
            warnings: [],
            error: assignment.error ?? {
              code: "UNKNOWN",
              message: "Network profile assignment failed.",
            },
          },
        );
        if (assignment.device)
          await publishDevice(assignment.device.id, assignment.device, [
            ...currentProfiles,
            savedNetwork,
          ]);
      }
      clearSelection();
      return { network: savedNetwork, configurations };
    },
    [clearSelection, persistDiscovery, publishNetwork, publishDevice, runtime],
  );

  const assignDeviceToNetworkProfile = React.useCallback(
    async (input: AssignDeviceToNetworkProfileInput) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const result =
        await runtime.commissioning.assignDeviceToNetworkProfile(input);
      if (result.device) await publishDevice(result.device.id, result.device);
      else await publishDevice(input.deviceId);
      if (result.network) {
        publishNetwork(result.network);
      }
      return result;
    },
    [publishNetwork, publishDevice, runtime],
  );

  const migrateNetworkProfilePan = React.useCallback(
    async (input: MigrateNetworkProfilePanInput) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const result =
        await runtime.commissioning.migrateNetworkProfilePan(input);
      // Reconcile against the committed profile, never the pre-migration render.
      if (result.network || result.deviceResults.length)
        await refreshPersisted();
      return result;
    },
    [refreshPersisted, runtime],
  );

  return {
    assignDiscoveries,
    createNetwork,
    assignDeviceToNetworkProfile,
    migrateNetworkProfilePan,
  };
}
