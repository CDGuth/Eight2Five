import React from "react";
import type {
  DeviceConfigurationSnapshot,
  DiscoveredDeviceSnapshot,
  ManagedDevice,
  ManagedNetwork,
  PansManagerRepository,
  PansManagerSettings,
} from "@eight2five/mobile/pans-manager";
import { reconcileDeviceCachedProfileMatch } from "@eight2five/mobile/pans-manager";

import { deviceFromDiscovery } from "../manager-utils";
import { PansPersistedStore } from "../stores/persisted-store";

import type { PansManagerRuntime } from "../manager-context";

export function usePersistedState(
  runtime: PansManagerRuntime | undefined,
  persistedStore: PansPersistedStore,
) {
  const [networks, setNetworks] = React.useState<ManagedNetwork[]>([]);
  const [devices, setDevices] = React.useState<ManagedDevice[]>([]);
  const [deviceSnapshots, setDeviceSnapshots] = React.useState<
    Record<string, DeviceConfigurationSnapshot>
  >({});
  const [managerSettings, setManagerSettings] =
    React.useState<PansManagerSettings>();
  React.useEffect(() => {
    persistedStore.replace({
      networks,
      devices,
      snapshots: deviceSnapshots,
      settings: managerSettings,
    });
  }, [deviceSnapshots, devices, managerSettings, networks, persistedStore]);

  const refreshPersisted = React.useCallback(async () => {
    if (!runtime) return;
    const [nextNetworks, storedDevices, savedSettings] = await Promise.all([
      runtime.repository.listNetworks(),
      runtime.repository.listDevices(),
      runtime.repository.getSettings(),
    ]);
    const nextDevices = await reconcileCachedProfileMatches(
      runtime.repository,
      nextNetworks,
      storedDevices,
    );
    const snapshots = await loadLatestDeviceSnapshots(
      runtime.repository,
      nextDevices,
    );
    const settings = managerSettingsWithDefaults(savedSettings);
    persistedStore.replace({
      networks: nextNetworks,
      devices: nextDevices,
      snapshots,
      settings,
    });
    setNetworks(nextNetworks);
    setDevices(nextDevices);
    setDeviceSnapshots(snapshots);
    setManagerSettings(settings);
  }, [persistedStore, runtime]);

  const publishDevice = React.useCallback(
    async (
      deviceId: string,
      canonical?: ManagedDevice,
      profiles = networks,
    ) => {
      if (!runtime) throw new Error("Manager is not ready.");
      let device = canonical ?? (await runtime.repository.getDevice(deviceId));
      const snapshotPromise =
        runtime.repository.getLatestDeviceSnapshot(deviceId);
      if (!device) {
        persistedStore.removeDevice(deviceId);
        setDevices((current) => current.filter((item) => item.id !== deviceId));
        setDeviceSnapshots((current) => removeRecordKey(current, deviceId));
        return;
      }
      device = await reconcileProfile(
        runtime.repository,
        profiles,
        device,
        Date.now(),
      );
      const snapshot = await snapshotPromise;
      persistedStore.upsertDeviceWithSnapshot(device, snapshot);
      setDevices((current) => upsertRecord(current, device));
      setDeviceSnapshots((current) =>
        snapshot
          ? { ...current, [deviceId]: snapshot }
          : removeRecordKey(current, deviceId),
      );
    },
    [networks, persistedStore, runtime],
  );

  const persistDiscovery = React.useCallback(
    async (discovery: DiscoveredDeviceSnapshot) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const existing = devices.find(
        (item) => item.transportDeviceId === discovery.transportDeviceId,
      );
      const device = deviceFromDiscovery(discovery, existing);
      const saved = await runtime.repository.saveDevice(device);
      persistedStore.upsertDevice(saved);
      setDevices((current) => upsertRecord(current, saved));
      return saved;
    },
    [devices, persistedStore, runtime],
  );

  const publishNetwork = React.useCallback(
    (network: ManagedNetwork) => {
      persistedStore.upsertNetwork(network);
      setNetworks((current) => upsertRecord(current, network));
    },
    [persistedStore],
  );
  return {
    networks,
    setNetworks,
    devices,
    setDevices,
    deviceSnapshots,
    setDeviceSnapshots,
    managerSettings,
    setManagerSettings,
    refreshPersisted,
    publishDevice,
    persistDiscovery,
    publishNetwork,
  };
}
export function managerSettingsWithDefaults(
  settings: Partial<PansManagerSettings> | undefined,
): PansManagerSettings {
  const compatible = { ...(settings ?? {}) } as Partial<PansManagerSettings> &
    Record<string, unknown>;
  delete compatible.discoveryScanDurationMs;
  return {
    discoveryStaleAfterMs: 10_000,
    connectionTimeoutMs: 10_000,
    positionLogMemoryCap: 1_000,
    positionLogFlushSize: 100,
    discoveryRssiCutoff: -75,
    ...compatible,
  };
}

export async function loadLatestDeviceSnapshots(
  repository: PansManagerRepository,
  devices: ManagedDevice[],
): Promise<Record<string, DeviceConfigurationSnapshot>> {
  const snapshots = await repository.getLatestDeviceSnapshots(
    devices.map((device) => device.id),
  );
  return Object.fromEntries(
    Object.entries(snapshots).filter(
      (entry): entry is [string, DeviceConfigurationSnapshot] =>
        entry[1] !== undefined,
    ),
  );
}

export async function reconcileCachedProfileMatches(
  repository: PansManagerRepository,
  networks: ManagedNetwork[],
  devices: ManagedDevice[],
): Promise<ManagedDevice[]> {
  const updatedAt = Date.now();

  return Promise.all(
    devices.map((device) =>
      reconcileProfile(repository, networks, device, updatedAt),
    ),
  );
}
async function reconcileProfile(
  repository: PansManagerRepository,
  networks: ManagedNetwork[],
  device: ManagedDevice,
  updatedAt: number,
) {
  const next = reconcileDeviceCachedProfileMatch(device, networks, updatedAt);
  if (next === device) return device;
  if (next.networkId) {
    return await repository.associateDevice({
      networkId: next.networkId,
      deviceId: device.id,
      associatedAt: updatedAt,
    });
  } else if (device.networkId) {
    return await repository.dissociateDevice(
      device.networkId,
      device.id,
      updatedAt,
    );
  }
  return next;
}
export function upsertRecord<T extends { id: string }>(
  records: T[],
  record: T,
): T[] {
  const index = records.findIndex((item) => item.id === record.id);
  return index < 0
    ? [...records, record]
    : records.map((item, itemIndex) => (itemIndex === index ? record : item));
}

export function mergeRecords<T extends { id: string }>(
  records: T[],
  incoming: T[],
): T[] {
  return incoming.reduce(upsertRecord, records);
}

export function removeRecordKey<T>(record: Record<string, T>, id: string) {
  if (!(id in record)) return record;
  const next = { ...record };
  delete next[id];
  return next;
}
