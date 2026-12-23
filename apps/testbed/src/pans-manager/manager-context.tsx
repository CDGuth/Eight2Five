import React from "react";
import { AppState, type AppStateStatus } from "react-native";
import type {
  AssignDeviceToNetworkProfileInput,
  AssignDeviceToNetworkProfileResult,
  DeviceConfigurationDiff,
  DeviceConfigurationSnapshot,
  DiscoveredDeviceSnapshot,
  ManagedDevice,
  ManagedDeviceConfig,
  ManagedNetwork,
  MigrateNetworkProfilePanInput,
  MigrateNetworkProfilePanResult,
  PansBatchOperationService,
  PansBatchRunOptions,
  PansBatchRunResult,
  PansConfigurationResult,
  PansConfigurationService,
  PansCommissioningService,
  PansDeviceSessionManager,
  PansDiagnosticsResult,
  PansDiagnosticsService,
  PansDiscoveryService,
  PansDiscoveryDiagnostics,
  PansDiscoveryState,
  PansInspectionResult,
  PansManagerRepository,
  PansManagerSettings,
  PansNetworkExport,
  PansNetworkExportService,
  PansPositionLogService,
  PansPositionStreamService,
  PansTopologyService,
  ObservedPansTopology,
  StartPositionLogOptions,
  AppendPositionSampleOptions,
  PositionLogIngestResult,
  PositionLogIngestionCounters,
  PositionLogSample,
  PositionLogSession,
  PansPosition,
} from "@eight2five/mobile/pans-manager";
import {
  assertNetworkProfilePanId,
  assertUniqueName,
} from "@eight2five/mobile/pans-manager";

import { displayError } from "./manager-utils";
import {
  DiscoveryStoreContext,
  PansDiscoveryStore,
  useDiscoveryStatus,
  usePansDiscoveryList,
  useDiscoveredDevice,
} from "./stores/discovery-store";
import {
  PersistedStoreContext,
  PansPersistedStore,
  useManagedDevice,
  useManagedDevices,
  useManagedDeviceSnapshots,
  useManagedDeviceSnapshot,
  useManagedNetwork,
  useManagedNetworks,
  useManagerSettings,
} from "./stores/persisted-store";
import {
  closePansManagerRuntime,
  trackRuntimeAction,
} from "./runtime/runtime-lifecycle";
import { createDefaultPansManagerRuntime } from "./runtime/default-runtime";
import {
  useAutoInspection,
  INSPECTION_COOLDOWN_MS,
} from "./runtime/auto-inspection";

import { useManagerDiscovery } from "./runtime/use-manager-discovery";
import { useCommissioning } from "./runtime/use-commissioning";
import {
  usePersistedState,
  managerSettingsWithDefaults,
  loadLatestDeviceSnapshots,
  reconcileCachedProfileMatches,
  removeRecordKey,
  mergeRecords,
  upsertRecord,
} from "./runtime/persisted-state";
export type ManagerStepStatus = "checking" | "opening" | "ready" | "error";

export interface ManagerPermissionStatus {
  bluetooth: "granted" | "denied" | "undetermined" | "unavailable";
  location?: "granted" | "denied" | "undetermined" | "unavailable";
  bluetoothState?: "enabled" | "disabled" | "unavailable";
  locationServices?: "enabled" | "disabled" | "unavailable";
  canAskAgain?: boolean;
}

export interface PansManagerRuntime {
  repository: PansManagerRepository;
  discovery: Pick<
    PansDiscoveryService,
    | "isScanning"
    | "state"
    | "desiredScanning"
    | "getPermissionStatus"
    | "requestPermissions"
    | "start"
    | "stop"
    | "clear"
    | "subscribe"
    | "subscribeErrors"
    | "subscribeDiagnostics"
    | "subscribeState"
    | "getDiagnostics"
  >;
  sessions: Pick<PansDeviceSessionManager, "closeDevice" | "closeAll">;
  configuration: Pick<
    PansConfigurationService,
    | "inspect"
    | "inspectAndCache"
    | "configureDevice"
    | "applyConfigurationDiff"
    | "assignPanId"
    | "unassignDeviceHardware"
  >;
  commissioning: Pick<
    PansCommissioningService,
    "assignDeviceToNetworkProfile" | "migrateNetworkProfilePan"
  >;
  diagnostics: Pick<PansDiagnosticsService, "inspect">;
  batch: PansBatchOperationService;
  logs: Pick<
    PansPositionLogService,
    | "flush"
    | "startSession"
    | "appendSample"
    | "ingestSample"
    | "getIngestionCounters"
    | "stopSession"
    | "exportCsv"
    | "exportJson"
  >;
  topology: PansTopologyService;
  createPositionStream(): PansPositionStreamService;
  networkExport: Pick<
    PansNetworkExportService,
    | "exportNetworkJson"
    | "exportNetworkCsv"
    | "validateImport"
    | "importNetwork"
  >;
  closeStorage(): Promise<void>;
}

export interface RuntimeStatusReporter {
  module(status: ManagerStepStatus): void;
  storage(status: ManagerStepStatus): void;
}

export type PansManagerRuntimeFactory = (
  reporter: RuntimeStatusReporter,
) => Promise<PansManagerRuntime>;

export interface NetworkCreationInput {
  name: string;
  panId: number;
  notes?: string;
  discoveries: DiscoveredDeviceSnapshot[];
}

export interface NetworkCreationResult {
  network: ManagedNetwork;
  configurations: PansConfigurationResult[];
}

export interface PansManagerContextValue {
  initialization: "initializing" | "ready" | "error";
  moduleStatus: ManagerStepStatus;
  storageStatus: ManagerStepStatus;
  permission: ManagerPermissionStatus | undefined;
  initializationError?: string;
  retryInitialization(): void;
  networks: ManagedNetwork[];
  devices: ManagedDevice[];
  deviceSnapshots: Record<string, DeviceConfigurationSnapshot>;
  refreshPersisted(): Promise<void>;
  discoveries: DiscoveredDeviceSnapshot[];
  isScanning: boolean;
  discoveryState: PansDiscoveryState;
  desiredScanning: boolean;
  discoveryError?: string;
  discoveryDiagnostics: PansDiscoveryDiagnostics | undefined;
  selectedDiscoveryIds: Set<string>;
  toggleDiscoverySelection(id: string): void;
  clearDiscoverySelection(): void;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  clearDiscovery(): void;
  persistDiscovery(discovery: DiscoveredDeviceSnapshot): Promise<ManagedDevice>;
  assignDiscoveries(networkId: string, ids: string[]): Promise<void>;
  createNetwork(input: NetworkCreationInput): Promise<NetworkCreationResult>;
  saveNetwork(network: ManagedNetwork): Promise<void>;
  updateNetworkMapSettings(
    networkIds: string[],
    settings: Partial<
      Pick<ManagedNetwork["settings"], "mapUnits" | "mapAreaMode">
    >,
  ): Promise<void>;
  saveNetworkLocalDetails(input: {
    networkId: string;
    name: string;
    notes?: string;
  }): Promise<ManagedNetwork>;
  deleteNetwork(networkId: string): Promise<void>;
  deleteOfflineDevice(deviceId: string): Promise<void>;
  unassignOnlineDevice(deviceId: string): Promise<PansConfigurationResult>;
  inspectDevice(
    deviceId: string,
    force?: boolean,
  ): Promise<PansInspectionResult>;
  inspectDiagnostics(deviceId: string): Promise<PansDiagnosticsResult>;
  configureDevice(
    deviceId: string,
    config: ManagedDeviceConfig,
  ): Promise<PansConfigurationResult>;
  applyDeviceConfiguration(
    deviceId: string,
    hardwareChanges: DeviceConfigurationDiff["hardwareChanges"],
  ): Promise<PansConfigurationResult>;
  assignDeviceToNetworkProfile(
    input: AssignDeviceToNetworkProfileInput,
  ): Promise<AssignDeviceToNetworkProfileResult>;
  migrateNetworkProfilePan(
    input: MigrateNetworkProfilePanInput,
  ): Promise<MigrateNetworkProfilePanResult>;
  disconnectDevice(deviceId: string): Promise<void>;
  exportNetworkJson(networkId: string): Promise<string>;
  exportNetwork(networkId: string, format: "csv" | "json"): Promise<string>;
  importNetwork(input: string): Promise<PansNetworkExport>;
  managerSettings: PansManagerSettings | undefined;
  saveManagerSettings(settings: PansManagerSettings): Promise<void>;
  refreshTopology(networkId: string): Promise<ObservedPansTopology>;
  createPositionStream(): PansPositionStreamService;
  runBatch<T>(options: PansBatchRunOptions<T>): Promise<PansBatchRunResult<T>>;
  startPositionLog(
    options: StartPositionLogOptions,
  ): Promise<PositionLogSession>;
  appendPositionSample(
    sessionId: string,
    position: PansPosition,
    options: AppendPositionSampleOptions,
  ): Promise<PositionLogSample>;
  ingestPositionSample(
    sessionId: string,
    position: PansPosition,
    options: AppendPositionSampleOptions,
  ): PositionLogIngestResult;
  getPositionLogCounters(sessionId: string): PositionLogIngestionCounters;
  stopPositionLog(sessionId: string): Promise<PositionLogSession | undefined>;
  listPositionLogs(networkId: string): Promise<PositionLogSession[]>;
  listPositionSamples(
    sessionId: string,
    limit?: number,
  ): Promise<PositionLogSample[]>;
  exportPositionLog(sessionId: string, format: "csv" | "json"): Promise<string>;
}

const PansManagerContext = React.createContext<PansManagerContextValue | null>(
  null,
);

const actionKeys = [
  "retryInitialization",
  "refreshPersisted",
  "toggleDiscoverySelection",
  "clearDiscoverySelection",
  "startDiscovery",
  "stopDiscovery",
  "clearDiscovery",
  "persistDiscovery",
  "assignDiscoveries",
  "createNetwork",
  "saveNetwork",
  "updateNetworkMapSettings",
  "saveNetworkLocalDetails",
  "deleteNetwork",
  "deleteOfflineDevice",
  "unassignOnlineDevice",
  "inspectDevice",
  "inspectDiagnostics",
  "configureDevice",
  "applyDeviceConfiguration",
  "assignDeviceToNetworkProfile",
  "migrateNetworkProfilePan",
  "disconnectDevice",
  "exportNetworkJson",
  "exportNetwork",
  "importNetwork",
  "saveManagerSettings",
  "refreshTopology",
  "createPositionStream",
  "runBatch",
  "startPositionLog",
  "appendPositionSample",
  "ingestPositionSample",
  "getPositionLogCounters",
  "stopPositionLog",
  "listPositionLogs",
  "listPositionSamples",
  "exportPositionLog",
] as const satisfies readonly (keyof PansManagerContextValue)[];
type PansActionKey = (typeof actionKeys)[number];
export type PansActions = Pick<PansManagerContextValue, PansActionKey>;

interface ReadinessValue {
  initialization: PansManagerContextValue["initialization"];
  moduleStatus: ManagerStepStatus;
  storageStatus: ManagerStepStatus;
  permission: ManagerPermissionStatus | undefined;
  error?: string;
  retry(): void;
}
const ReadinessContext = React.createContext<ReadinessValue | null>(null);
const ActionsContext = React.createContext<PansActions | null>(null);
const DiscoveryDiagnosticsContext = React.createContext<
  PansDiscoveryDiagnostics | undefined
>(undefined);
interface DiscoverySelectionValue {
  selectedIds: Set<string>;
  toggle(id: string): void;
  clear(): void;
}
const DiscoverySelectionContext =
  React.createContext<DiscoverySelectionValue | null>(null);

export interface PansManagerProviderProps {
  children: React.ReactNode;
  createRuntime?: PansManagerRuntimeFactory;
  appState?: PansManagerAppState;
}

export interface PansManagerAppState {
  readonly currentState: AppStateStatus | null;
  addEventListener(
    type: "change",
    listener: (state: AppStateStatus) => void,
  ): { remove(): void };
}

export function PansManagerProvider({
  children,
  createRuntime = createDefaultPansManagerRuntime,
  appState = AppState,
}: PansManagerProviderProps) {
  const [discoveryStore] = React.useState(() => new PansDiscoveryStore());
  const [persistedStore] = React.useState(() => new PansPersistedStore());
  const [initialization, setInitialization] =
    React.useState<PansManagerContextValue["initialization"]>("initializing");
  const [moduleStatus, setModuleStatus] =
    React.useState<ManagerStepStatus>("checking");
  const [storageStatus, setStorageStatus] =
    React.useState<ManagerStepStatus>("checking");
  const [initializationError, setInitializationError] =
    React.useState<string>();
  const [runtime, setRuntime] = React.useState<PansManagerRuntime>();
  const [runtimeAttempt, setRuntimeAttempt] = React.useState(0);
  const {
    permission,
    setPermission,
    discoveries,
    isScanning,
    discoveryState,
    desiredScanning,
    discoveryError,
    discoveryDiagnostics,
    setDiscoveryDiagnostics,
    selectedDiscoveryIds,
    setSelectedDiscoveryIds,
    startDiscovery,
    stopDiscovery,
    clearDiscovery,
  } = useManagerDiscovery(runtime, appState, discoveryStore);
  const persisted = usePersistedState(runtime, persistedStore);
  const {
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
  } = persisted;
  const clearSelection = React.useCallback(
    () => setSelectedDiscoveryIds(new Set()),
    [setSelectedDiscoveryIds],
  );
  const {
    assignDiscoveries,
    createNetwork,
    assignDeviceToNetworkProfile,
    migrateNetworkProfilePan,
  } = useCommissioning(runtime, discoveries, clearSelection, persisted);
  const inspectionPromisesRef = React.useRef(
    new Map<string, Promise<PansInspectionResult>>(),
  );
  const inspectionCacheRef = React.useRef(
    new Map<
      string,
      { inspection: PansInspectionResult; completedAt: number }
    >(),
  );

  const retryInitialization = React.useCallback(() => {
    setInitialization("initializing");
    setInitializationError(undefined);
    setModuleStatus("checking");
    setStorageStatus("checking");
    setRuntimeAttempt((attempt) => attempt + 1);
  }, []);

  React.useEffect(() => {
    let active = true;
    let opened: PansManagerRuntime | undefined;
    let closePromise: Promise<void> | undefined;
    const closeOpenedRuntime = () => {
      if (!opened) return Promise.resolve();
      closePromise ??= closePansManagerRuntime(opened);
      return closePromise;
    };
    const initializing = createRuntime({
      module: (status) => active && setModuleStatus(status),
      storage: (status) => active && setStorageStatus(status),
    })
      .then(async (created) => {
        opened = created;
        if (!active) return await closeOpenedRuntime();
        const [savedNetworks, storedDevices, storedSettings] =
          await Promise.all([
            created.repository.listNetworks(),
            created.repository.listDevices(),
            created.repository.getSettings(),
          ]);
        if (!active) return await closeOpenedRuntime();
        const savedDevices = await reconcileCachedProfileMatches(
          created.repository,
          savedNetworks,
          storedDevices,
        );
        if (!active) return await closeOpenedRuntime();
        setNetworks(savedNetworks);
        setDevices(savedDevices);
        const settings = managerSettingsWithDefaults(storedSettings);
        setManagerSettings(settings);
        persistedStore.replace({
          networks: savedNetworks,
          devices: savedDevices,
          snapshots: {},
          settings,
        });
        setRuntime(created);
        setPermission(created.discovery.getPermissionStatus());
        setDiscoveryDiagnostics(created.discovery.getDiagnostics());
        setInitialization("ready");
        let savedSnapshots: Record<string, DeviceConfigurationSnapshot>;
        try {
          savedSnapshots = await loadLatestDeviceSnapshots(
            created.repository,
            savedDevices,
          );
        } catch (error) {
          if (active) {
            setInitializationError(
              `Saved device snapshots could not be loaded: ${displayError(
                error,
              )}`,
            );
          }
          return;
        }
        if (!active) return await closeOpenedRuntime();
        persistedStore.upsertSnapshots(Object.values(savedSnapshots));
        setDeviceSnapshots(savedSnapshots);
      })
      .catch((error) => {
        if (!active) return;
        setInitializationError(displayError(error));
        setInitialization("error");
        setModuleStatus((status) => (status === "checking" ? "error" : status));
        setStorageStatus((status) => (status === "opening" ? "error" : status));
      });
    return () => {
      active = false;
      void initializing
        .then(closeOpenedRuntime)
        .catch((error) => console.warn("PANS shutdown failed", error));
    };
  }, [
    createRuntime,
    persistedStore,
    runtimeAttempt,
    setNetworks,
    setDevices,
    setManagerSettings,
    setPermission,
    setDiscoveryDiagnostics,
    setDeviceSnapshots,
  ]);
  const saveNetwork = React.useCallback(
    async (network: ManagedNetwork) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const latest = await runtime.repository.getNetwork(network.id);
      if (!latest) throw new Error("Network profile not found.");
      assertNetworkProfilePanId(latest.panId);
      if (network.panId !== latest.panId) {
        throw new Error(
          "PANS Network ID changes must use the network PAN migration workflow.",
        );
      }
      assertUniqueName(
        network.name.trim(),
        networks.map((item) => item.name),
        latest.name,
      );
      const saved = await runtime.repository.saveNetwork({
        ...latest,
        ...network,
        name: network.name.trim(),
        panId: latest.panId,
      });
      persistedStore.upsertNetwork(saved);
      setNetworks((current) => upsertRecord(current, saved));
    },
    [networks, persistedStore, runtime, setNetworks],
  );

  const updateNetworkMapSettings = React.useCallback(
    async (
      networkIds: string[],
      settings: Partial<
        Pick<ManagedNetwork["settings"], "mapUnits" | "mapAreaMode">
      >,
    ) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const selected = new Set(networkIds);
      const now = Date.now();
      const updates = networks
        .filter((network) => selected.has(network.id))
        .map((network) => ({
          ...network,
          settings: { ...network.settings, ...settings },
          updatedAt: now,
        }));
      if (!updates.length) return;
      const saved = await runtime.repository.saveNetworks(updates);
      persistedStore.upsertNetworks(saved);
      setNetworks((current) => mergeRecords(current, saved));
    },
    [networks, persistedStore, runtime, setNetworks],
  );

  const saveNetworkLocalDetails = React.useCallback(
    async (input: { networkId: string; name: string; notes?: string }) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const latest = await runtime.repository.getNetwork(input.networkId);
      if (!latest) throw new Error("Network profile not found.");
      const name = input.name.trim();
      assertUniqueName(
        name,
        networks.map((item) => item.name),
        latest.name,
      );
      const saved: ManagedNetwork = {
        ...latest,
        name,
        ...(Object.prototype.hasOwnProperty.call(input, "notes")
          ? { notes: input.notes?.trim() || undefined }
          : {}),
        updatedAt: Date.now(),
      };
      const canonical = await runtime.repository.saveNetwork(saved);
      persistedStore.upsertNetwork(canonical);
      setNetworks((current) => upsertRecord(current, canonical));
      return canonical;
    },
    [networks, persistedStore, runtime, setNetworks],
  );

  const deleteNetwork = React.useCallback(
    async (networkId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const affectedIds = devices
        .filter((device) => device.networkId === networkId)
        .map((device) => device.id);
      await runtime.repository.deleteNetwork(networkId);
      const affectedDevices = (
        await Promise.all(
          affectedIds.map((deviceId) => runtime.repository.getDevice(deviceId)),
        )
      ).filter((device): device is ManagedDevice => device !== undefined);
      persistedStore.removeNetwork(networkId, affectedDevices);
      setNetworks((current) => current.filter((item) => item.id !== networkId));
      setDevices((current) => mergeRecords(current, affectedDevices));
    },
    [devices, persistedStore, runtime, setDevices, setNetworks],
  );

  const deleteOfflineDevice = React.useCallback(
    async (deviceId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const device = await runtime.repository.getDevice(deviceId);
      if (!device) throw new Error("Managed device not found.");
      const available = discoveries.some(
        (discovery) =>
          discovery.transportDeviceId === device.transportDeviceId &&
          discovery.stale !== true,
      );
      if (available) {
        throw new Error(
          "Available devices must verify passive UWB mode and the PANS default PAN ID 0 unassigned state before their saved match can be removed.",
        );
      }
      await runtime.repository.deleteDevice(deviceId);
      persistedStore.removeDevice(deviceId);
      setDevices((current) => current.filter((item) => item.id !== deviceId));
      setDeviceSnapshots((current) => removeRecordKey(current, deviceId));
    },
    [discoveries, persistedStore, runtime, setDevices, setDeviceSnapshots],
  );

  const unassignOnlineDevice = React.useCallback(
    async (deviceId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const device = await runtime.repository.getDevice(deviceId);
      if (!device) throw new Error("Managed device not found.");
      const available = discoveries.some(
        (discovery) =>
          discovery.transportDeviceId === device.transportDeviceId &&
          discovery.stale !== true,
      );
      if (!available) {
        throw new Error(
          "The device is offline. Delete its saved phone record instead.",
        );
      }
      const result =
        await runtime.configuration.unassignDeviceHardware(deviceId);
      await publishDevice(deviceId);
      return result;
    },
    [discoveries, publishDevice, runtime],
  );

  const inspectDevice = React.useCallback(
    async (deviceId: string, force = false) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const inFlight = inspectionPromisesRef.current.get(deviceId);
      if (inFlight) return await inFlight;
      const cached = inspectionCacheRef.current.get(deviceId);
      if (
        !force &&
        cached &&
        Date.now() - cached.completedAt < INSPECTION_COOLDOWN_MS
      )
        return cached.inspection;
      inspectionCacheRef.current.delete(deviceId);
      const inspectionPromise = (async () => {
        const inspection =
          await runtime.configuration.inspectAndCache(deviceId);
        await publishDevice(deviceId);
        inspectionCacheRef.current.set(deviceId, {
          inspection,
          completedAt: Date.now(),
        });
        return inspection;
      })();
      inspectionPromisesRef.current.set(deviceId, inspectionPromise);
      try {
        return await inspectionPromise;
      } finally {
        if (inspectionPromisesRef.current.get(deviceId) === inspectionPromise)
          inspectionPromisesRef.current.delete(deviceId);
      }
    },
    [publishDevice, runtime],
  );

  React.useEffect(() => {
    inspectionPromisesRef.current.clear();
    inspectionCacheRef.current.clear();
  }, [runtime]);
  useAutoInspection(runtime, devices, discoveries, inspectDevice);
  const inspectDiagnostics = React.useCallback(
    async (deviceId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const device = devices.find((item) => item.id === deviceId);
      if (!device) throw new Error("Managed device not found.");
      return await runtime.diagnostics.inspect(
        device.id,
        device.transportDeviceId,
      );
    },
    [devices, runtime],
  );

  const configureDevice = React.useCallback(
    async (deviceId: string, config: ManagedDeviceConfig) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const result = await runtime.configuration.configureDevice(
        deviceId,
        config,
      );
      await publishDevice(deviceId);
      return result;
    },
    [publishDevice, runtime],
  );

  const applyDeviceConfiguration = React.useCallback(
    async (
      deviceId: string,
      hardwareChanges: DeviceConfigurationDiff["hardwareChanges"],
    ) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const result = await runtime.configuration.applyConfigurationDiff(
        deviceId,
        hardwareChanges,
      );
      await publishDevice(deviceId);
      return result;
    },
    [publishDevice, runtime],
  );

  const disconnectDevice = React.useCallback(
    async (deviceId: string) => {
      if (!runtime) return;
      const device = devices.find((item) => item.id === deviceId);
      if (device) await runtime.sessions.closeDevice(device.transportDeviceId);
    },
    [devices, runtime],
  );

  const exportNetworkJson = React.useCallback(
    async (networkId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return await runtime.networkExport.exportNetworkJson(networkId);
    },
    [runtime],
  );

  const exportNetwork = React.useCallback(
    async (networkId: string, format: "csv" | "json") => {
      if (!runtime) throw new Error("Manager is not ready.");
      return format === "csv"
        ? await runtime.networkExport.exportNetworkCsv(networkId)
        : await runtime.networkExport.exportNetworkJson(networkId);
    },
    [runtime],
  );

  const importNetwork = React.useCallback(
    async (input: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const imported = await runtime.networkExport.importNetwork(input);
      await refreshPersisted();
      return imported;
    },
    [refreshPersisted, runtime],
  );

  const saveManagerSettings = React.useCallback(
    async (settings: PansManagerSettings) => {
      if (!runtime) throw new Error("Manager is not ready.");
      const saved = await runtime.repository.saveSettings(settings);
      persistedStore.upsertSettings(saved);
      setManagerSettings(saved);
    },
    [persistedStore, runtime, setManagerSettings],
  );

  const refreshTopology = React.useCallback(
    async (networkId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return await runtime.topology.refresh(
        devices.filter(
          (device) =>
            device.networkId === networkId && device.role === "anchor",
        ),
      );
    },
    [devices, runtime],
  );

  const createPositionStream = React.useCallback(() => {
    if (!runtime) throw new Error("Manager is not ready.");
    return runtime.createPositionStream();
  }, [runtime]);

  const runBatch = React.useCallback(
    async <T,>(options: PansBatchRunOptions<T>) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return await runtime.batch.run(options);
    },
    [runtime],
  );

  const startPositionLog = React.useCallback(
    async (options: StartPositionLogOptions) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return await runtime.logs.startSession(options);
    },
    [runtime],
  );

  const appendPositionSample = React.useCallback(
    async (
      sessionId: string,
      position: PansPosition,
      options: AppendPositionSampleOptions,
    ) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return await runtime.logs.appendSample(sessionId, position, options);
    },
    [runtime],
  );

  const ingestPositionSample = React.useCallback(
    (
      sessionId: string,
      position: PansPosition,
      options: AppendPositionSampleOptions,
    ) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return runtime.logs.ingestSample(sessionId, position, options);
    },
    [runtime],
  );

  const getPositionLogCounters = React.useCallback(
    (sessionId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return runtime.logs.getIngestionCounters(sessionId);
    },
    [runtime],
  );

  const stopPositionLog = React.useCallback(
    async (sessionId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return await runtime.logs.stopSession(sessionId);
    },
    [runtime],
  );

  const listPositionLogs = React.useCallback(
    async (networkId: string) => {
      if (!runtime) throw new Error("Manager is not ready.");
      return (await runtime.repository.listPositionLogSessions()).filter(
        (session) => session.networkId === networkId,
      );
    },
    [runtime],
  );

  const listPositionSamples = React.useCallback(
    async (sessionId: string, limit?: number) => {
      if (!runtime) throw new Error("Manager is not ready.");
      await runtime.logs.flush(sessionId);
      return await runtime.repository.listPositionLogSamples(sessionId, limit);
    },
    [runtime],
  );

  const exportPositionLog = React.useCallback(
    async (sessionId: string, format: "csv" | "json") => {
      if (!runtime) throw new Error("Manager is not ready.");
      return format === "csv"
        ? await runtime.logs.exportCsv(sessionId)
        : await runtime.logs.exportJson(sessionId);
    },
    [runtime],
  );

  const value = React.useMemo<PansManagerContextValue>(
    () => ({
      initialization,
      moduleStatus,
      storageStatus,
      permission,
      initializationError,
      retryInitialization,
      networks,
      devices,
      deviceSnapshots,
      refreshPersisted,
      discoveries,
      isScanning,
      discoveryState,
      desiredScanning,
      discoveryError,
      discoveryDiagnostics,
      selectedDiscoveryIds,
      toggleDiscoverySelection: (id) =>
        setSelectedDiscoveryIds((current) => {
          const next = new Set(current);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        }),
      clearDiscoverySelection: () => setSelectedDiscoveryIds(new Set()),
      startDiscovery,
      stopDiscovery,
      clearDiscovery,
      persistDiscovery,
      assignDiscoveries,
      createNetwork,
      saveNetwork,
      updateNetworkMapSettings,
      saveNetworkLocalDetails,
      deleteNetwork,
      deleteOfflineDevice,
      unassignOnlineDevice,
      inspectDevice,
      inspectDiagnostics,
      configureDevice,
      applyDeviceConfiguration,
      assignDeviceToNetworkProfile,
      migrateNetworkProfilePan,
      disconnectDevice,
      exportNetworkJson,
      exportNetwork,
      importNetwork,
      managerSettings,
      saveManagerSettings,
      refreshTopology,
      createPositionStream,
      runBatch,
      startPositionLog,
      appendPositionSample,
      ingestPositionSample,
      getPositionLogCounters,
      stopPositionLog,
      listPositionLogs,
      listPositionSamples,
      exportPositionLog,
    }),
    [
      setSelectedDiscoveryIds,
      initialization,
      moduleStatus,
      storageStatus,
      permission,
      initializationError,
      retryInitialization,
      networks,
      devices,
      deviceSnapshots,
      refreshPersisted,
      discoveries,
      isScanning,
      discoveryState,
      desiredScanning,
      discoveryError,
      discoveryDiagnostics,
      selectedDiscoveryIds,
      startDiscovery,
      stopDiscovery,
      clearDiscovery,
      persistDiscovery,
      assignDiscoveries,
      createNetwork,
      saveNetwork,
      updateNetworkMapSettings,
      saveNetworkLocalDetails,
      deleteNetwork,
      deleteOfflineDevice,
      unassignOnlineDevice,
      inspectDevice,
      inspectDiagnostics,
      configureDevice,
      applyDeviceConfiguration,
      assignDeviceToNetworkProfile,
      migrateNetworkProfilePan,
      disconnectDevice,
      exportNetworkJson,
      exportNetwork,
      importNetwork,
      managerSettings,
      saveManagerSettings,
      refreshTopology,
      createPositionStream,
      runBatch,
      startPositionLog,
      appendPositionSample,
      ingestPositionSample,
      getPositionLogCounters,
      stopPositionLog,
      listPositionLogs,
      listPositionSamples,
      exportPositionLog,
    ],
  );

  const actionRuntimeRef = React.useRef(runtime);
  const actionImplementationsRef = React.useRef(value);
  React.useEffect(() => {
    actionImplementationsRef.current = value;
    actionRuntimeRef.current = runtime;
  }, [value, runtime]);
  const [actions] = React.useState<PansActions>(
    () =>
      Object.fromEntries(
        actionKeys.map((key) => [
          key,
          (...args: unknown[]) =>
            trackRuntimeAction(actionRuntimeRef.current, () =>
              (
                actionImplementationsRef.current[key] as (
                  ...values: unknown[]
                ) => unknown
              )(...args),
            ),
        ]),
      ) as PansActions,
  );
  const readiness = React.useMemo<ReadinessValue>(
    () => ({
      initialization,
      moduleStatus,
      storageStatus,
      permission,
      error: initializationError,
      retry: actions.retryInitialization,
    }),
    [
      actions.retryInitialization,
      initialization,
      initializationError,
      moduleStatus,
      permission,
      storageStatus,
    ],
  );
  const selection = React.useMemo<DiscoverySelectionValue>(
    () => ({
      selectedIds: selectedDiscoveryIds,
      toggle: actions.toggleDiscoverySelection,
      clear: actions.clearDiscoverySelection,
    }),
    [
      actions.clearDiscoverySelection,
      actions.toggleDiscoverySelection,
      selectedDiscoveryIds,
    ],
  );

  return (
    <ReadinessContext.Provider value={readiness}>
      <PersistedStoreContext.Provider value={persistedStore}>
        <DiscoveryStoreContext.Provider value={discoveryStore}>
          <DiscoveryDiagnosticsContext.Provider value={discoveryDiagnostics}>
            <DiscoverySelectionContext.Provider value={selection}>
              <ActionsContext.Provider value={actions}>
                <PansManagerContext.Provider value={value}>
                  {children}
                </PansManagerContext.Provider>
              </ActionsContext.Provider>
            </DiscoverySelectionContext.Provider>
          </DiscoveryDiagnosticsContext.Provider>
        </DiscoveryStoreContext.Provider>
      </PersistedStoreContext.Provider>
    </ReadinessContext.Provider>
  );
}

/** @deprecated Compatibility facade for legacy tests. Production consumers should use focused selectors and usePansActions. */
export function usePansManager(): PansManagerContextValue {
  const value = React.useContext(PansManagerContext);
  if (!value)
    throw new Error("usePansManager must be used inside PansManagerProvider.");
  return value;
}

export function usePansActions(): PansActions {
  const actions = React.useContext(ActionsContext);
  if (!actions)
    throw new Error("usePansActions must be used inside PansManagerProvider.");
  return actions;
}

export function useManagerReadiness() {
  const readiness = React.useContext(ReadinessContext);
  if (!readiness)
    throw new Error(
      "useManagerReadiness must be used inside PansManagerProvider.",
    );
  return readiness;
}

/** Native discovery diagnostics without subscribing to discovery devices. */
export function useManagerDiagnostics() {
  return React.useContext(DiscoveryDiagnosticsContext);
}

/** Discovery selection state, kept separate from discovery list updates. */
export function useDiscoverySelection() {
  const selection = React.useContext(DiscoverySelectionContext);
  if (!selection)
    throw new Error(
      "useDiscoverySelection must be used inside PansManagerProvider.",
    );
  return selection;
}

/** Stable discovery lifecycle and persistence controls. */
export function useDiscoveryActions() {
  const actions = usePansActions();
  return React.useMemo(
    () => ({
      start: actions.startDiscovery,
      stop: actions.stopDiscovery,
      clear: actions.clearDiscovery,
      persist: actions.persistDiscovery,
      assign: actions.assignDiscoveries,
    }),
    [actions],
  );
}

export function usePansDiscovery() {
  const discoveries = usePansDiscoveryList();
  const status = useDiscoveryStatus();
  const diagnostics = React.useContext(DiscoveryDiagnosticsContext);
  const selection = React.useContext(DiscoverySelectionContext);
  const actions = usePansActions();
  if (!selection)
    throw new Error(
      "usePansDiscovery must be used inside PansManagerProvider.",
    );
  return {
    discoveries,
    isScanning: status.isScanning,
    state: status.state,
    desiredScanning: status.desiredScanning,
    error: status.error,
    diagnostics,
    selectedIds: selection.selectedIds,
    toggleSelection: selection.toggle,
    clearSelection: selection.clear,
    start: actions.startDiscovery,
    stop: actions.stopDiscovery,
    clear: actions.clearDiscovery,
    persist: actions.persistDiscovery,
    assign: actions.assignDiscoveries,
  };
}

export {
  usePansDiscoveryList,
  useDiscoveredDevice,
  useDiscoveryStatus,
  useManagedNetworks,
  useManagedDevices,
  useManagerSettings,
  useManagedNetwork,
  useManagedDevice,
  useManagedDeviceSnapshots,
  useManagedDeviceSnapshot,
};

export function usePansLiveNetwork() {
  const actions = usePansActions();
  return React.useMemo(
    () => ({
      refreshTopology: actions.refreshTopology,
      createPositionStream: actions.createPositionStream,
    }),
    [actions],
  );
}
