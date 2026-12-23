import React from "react";
import {
  unionGridBounds,
  DEFAULT_MANAGED_NETWORK_SETTINGS,
  getDeviceDisplayName,
  type GridBounds,
  type GridPoint,
  type GridSize,
  type GridViewport,
  type MapAreaMode,
  type MapUnits,
  type ManagedDevice,
  type ManagedNetwork,
  type ObservedPansTopology,
  type PansGridCameraSharedValues,
  type PansGridNode,
  type PansGridObservedEdge,
  type PansPositionStreamCounters,
} from "@eight2five/mobile/pans-manager";

import {
  useManagedDevices,
  useManagedNetworks,
  usePansLiveNetwork,
} from "./manager-context";
import { useRepositoryNetworkActions } from "./actions/repository-network-actions";

import { useMapCamera } from "./hooks/use-map-camera";
import { useMapTracking } from "./hooks/use-map-tracking";
import { useAnchorEditing } from "./hooks/use-anchor-editing";
import {
  buildVisibleAnchorNodes,
  buildVisibleTagNodes,
  indexAnchors,
  resolveRangingEdges,
} from "./map-nodes";
export {
  buildVisibleAnchorNodes,
  buildVisibleTagNodes,
  resolveRangingEdges,
  cacheTagPosition,
  removeCachedTagPosition,
  retainOnlyLiveTag,
} from "./map-nodes";

export interface PansMapVisibilityOptions {
  anchors: boolean;
  tags: boolean;
  initiators: boolean;
  offline: boolean;
  labels: boolean;
  panMismatchIndicators: boolean;
  rangingLines: boolean;
}

export interface PansMapGridOptions {
  showGrid: boolean;
  fixedIntervalMeters?: number;
  showOrigin: boolean;
}

export interface LastKnownTagPosition {
  position: GridPoint;
  receivedAt: number;
}

export interface PendingAnchorEdit {
  anchorId: string;
  coordinate: GridPoint;
  zMeters: number;
  quality: number;
}

export interface PansMapPipelineCounters extends PansPositionStreamCounters {
  mapPositionUpdates: number;
}

export type PansMapTrackingStatus =
  | "stopped"
  | "starting"
  | "running"
  | "stopping"
  | "error";

export interface PansMapDataController {
  networks: ManagedNetwork[];
  devices: ManagedDevice[];
  selectedNetworkIds: Set<string>;
  selectAllNetworks(): void;
  clearAllNetworks(): void;
  setNetworkVisible(networkId: string, visible: boolean): void;
  visibility: PansMapVisibilityOptions;
  setVisibility<K extends keyof PansMapVisibilityOptions>(
    key: K,
    value: PansMapVisibilityOptions[K],
  ): void;
  grid: PansMapGridOptions;
  setGrid(options: Partial<PansMapGridOptions>): void;
  mapUnits: MapUnits;
  mapAreaMode: MapAreaMode;
  selectedAreaBounds: GridBounds[];
  setMapUnits(units: MapUnits): Promise<void>;
  setMapAreaMode(mode: MapAreaMode): Promise<void>;
  gridSize: GridSize;
  setGridSize(size: GridSize): void;
  viewport: GridViewport;
  camera: PansGridCameraSharedValues;
  setViewport(viewport: GridViewport): void;
  fitVisible(): void;
  fitAnchors(): void;
  resetCamera(): void;
  nodes: PansGridNode[];
  anchors: PansGridNode[];
  rangingEdges: PansGridObservedEdge[];
  topologyCache: Readonly<Record<string, ObservedPansTopology>>;
  refreshNetworkTopology(networkId: string): Promise<void>;
  selectedNodeId?: string;
  setSelectedNodeId(nodeId: string | undefined): void;
  selectedAnchorId?: string;
  setSelectedAnchorId(anchorId: string | undefined): void;
  editableAnchors: ManagedDevice[];
  editingEnabled: boolean;
  setEditingEnabled(enabled: boolean): void;
  pendingAnchorEdit?: PendingAnchorEdit;
  setPendingAnchorCoordinate(point: GridPoint): void;
  cancelPendingAnchorEdit(): void;
  savePendingAnchorEdit(zMeters: number, quality?: number): Promise<void>;
  editResult?: string;
  trackingStatus: PansMapTrackingStatus;
  trackingSource: "none" | "direct-ble";
  trackingDiagnostic?: string;
  trackingCounters?: PansMapPipelineCounters;
  setTrackingDiagnosticsVisible(visible: boolean): void;
  selectedDirectTagId: string;
  setSelectedDirectTagId(deviceId: string): void;
  trackableTags: ManagedDevice[];
  follow: boolean;
  setFollow(value: boolean): void;
  retainLastKnown: boolean;
  setRetainLastKnown(value: boolean): void;
  lastKnownTagPositions: Readonly<Record<string, LastKnownTagPosition>>;
  clearLastKnown(): void;
  startDirectTracking(): Promise<void>;
  stopTracking(): Promise<void>;
  proxyStatus: "unavailable";
  proxyMessage: string;
}

const DEFAULT_VISIBILITY: PansMapVisibilityOptions = {
  anchors: true,
  tags: true,
  initiators: true,
  offline: true,
  labels: true,
  panMismatchIndicators: true,
  rangingLines: true,
};

const DEFAULT_GRID: PansMapGridOptions = {
  showGrid: true,
  showOrigin: true,
};

export function usePansMapDataController(
  initialNetworkId?: string,
): PansMapDataController {
  const networks = useManagedNetworks();
  const devices = useManagedDevices();
  const { updateNetworkMapSettings } = useRepositoryNetworkActions();
  const { createPositionStream, refreshTopology } = usePansLiveNetwork();
  const [selectedNetworkIds, setSelectedNetworkIds] = React.useState(
    () => new Set<string>(),
  );
  const initializedSelection = React.useRef(false);
  const [visibility, setVisibilityState] = React.useState(DEFAULT_VISIBILITY);
  const [grid, setGridState] = React.useState(DEFAULT_GRID);
  const [selectedNodeId, setSelectedNodeId] = React.useState<string>();
  const [editingEnabled, setEditingEnabledState] = React.useState(false);
  const [topologyCache, setTopologyCache] = React.useState<
    Record<string, ObservedPansTopology>
  >({});
  React.useEffect(() => {
    if (initializedSelection.current || networks.length === 0) return;
    initializedSelection.current = true;
    const validInitial = networks.some(
      (network) => network.id === initialNetworkId,
    )
      ? initialNetworkId
      : undefined;
    setSelectedNetworkIds(
      new Set(
        validInitial
          ? [validInitial]
          : initialNetworkId
            ? []
            : networks.map((network) => network.id),
      ),
    );
  }, [initialNetworkId, networks]);

  const selectedNetworks = React.useMemo(
    () => networks.filter((network) => selectedNetworkIds.has(network.id)),
    [networks, selectedNetworkIds],
  );
  const mapUnits =
    selectedNetworks[0]?.settings.mapUnits ??
    DEFAULT_MANAGED_NETWORK_SETTINGS.mapUnits;
  const mapAreaMode =
    selectedNetworks.length > 0 &&
    selectedNetworks.every(
      (network) => network.settings.mapAreaMode === "bounded",
    )
      ? "bounded"
      : "infinite";
  const selectedAreaBounds = React.useMemo(
    () =>
      selectedNetworks
        .filter((network) => network.settings.mapAreaMode === "bounded")
        .map((network) => ({
          minXMeters: network.settings.coordinateBounds.minXMeters,
          maxXMeters: network.settings.coordinateBounds.maxXMeters,
          minYMeters: network.settings.coordinateBounds.minYMeters,
          maxYMeters: network.settings.coordinateBounds.maxYMeters,
        })),
    [selectedNetworks],
  );
  const anchors = React.useMemo(
    () =>
      visibility.anchors
        ? buildVisibleAnchorNodes({
            networks: selectedNetworks,
            devices,
            visibility,
          })
        : [],
    [devices, selectedNetworks, visibility],
  );
  const bounds = React.useMemo(
    () =>
      mapAreaMode === "bounded"
        ? unionGridBounds(selectedAreaBounds)
        : undefined,
    [mapAreaMode, selectedAreaBounds],
  );
  const {
    gridSize,
    setGridSize,
    viewport,
    camera,
    setViewport,
    fitNodes,
    resetCamera,
    follow,
    setFollow,
    followPosition,
  } = useMapCamera(bounds);
  const {
    activeTagId,
    activeSampleTagId,
    liveTagPosition,
    distances,
    refreshDistances,
    ...tracking
  } = useMapTracking(
    devices,
    networks,
    createPositionStream,
    setSelectedNodeId,
    followPosition,
    editingEnabled,
    visibility.rangingLines,
  );
  React.useLayoutEffect(refreshDistances, [
    refreshDistances,
    bounds,
    gridSize,
    viewport,
  ]);
  const { trackingStatus, lastKnownTagPositions } = tracking;
  const editing = useAnchorEditing(
    devices,
    networks,
    selectedNetworkIds,
    trackingStatus,
    setSelectedNodeId,
    editingEnabled,
    setEditingEnabledState,
  );
  const anchorIndex = React.useMemo(() => indexAnchors(anchors), [anchors]);
  const rangingEdges = React.useMemo(
    () =>
      activeTagId && visibility.rangingLines
        ? resolveRangingEdges(activeTagId, distances, anchorIndex)
        : [],
    [activeTagId, distances, anchorIndex, visibility.rangingLines],
  );
  const trackableTags = React.useMemo(
    () =>
      devices
        .filter(
          (device) =>
            Boolean(device.networkId) &&
            selectedNetworkIds.has(device.networkId!) &&
            (device.lastKnownConfig?.role === "tag" || device.role === "tag"),
        )
        .sort((left, right) =>
          getDeviceDisplayName(left).localeCompare(getDeviceDisplayName(right)),
        ),
    [devices, selectedNetworkIds],
  );
  const tagNodes = React.useMemo(
    () =>
      visibility.tags
        ? buildVisibleTagNodes({
            networks: selectedNetworks,
            devices,
            cache: lastKnownTagPositions,
            visibility,
            activeTagId,
            activeSampleTagId,
            livePosition: liveTagPosition,
          })
        : [],
    [
      activeSampleTagId,
      activeTagId,
      devices,
      lastKnownTagPositions,
      liveTagPosition,
      selectedNetworks,
      visibility,
    ],
  );
  const nodes = React.useMemo(
    () => [...anchors, ...tagNodes],
    [anchors, tagNodes],
  );

  const updateSelectedNetworkMapSetting = React.useCallback(
    async (
      setting: "mapUnits" | "mapAreaMode",
      value: MapUnits | MapAreaMode,
    ) => {
      await updateNetworkMapSettings(
        selectedNetworks.map((network) => network.id),
        { [setting]: value },
      );
    },
    [selectedNetworks, updateNetworkMapSettings],
  );
  const selectAllNetworks = React.useCallback(
    () => setSelectedNetworkIds(new Set(networks.map((network) => network.id))),
    [networks],
  );
  const clearAllNetworks = React.useCallback(
    () => setSelectedNetworkIds(new Set()),
    [],
  );
  const setNetworkVisible = React.useCallback(
    (networkId: string, visible: boolean) =>
      setSelectedNetworkIds((current) => {
        const next = new Set(current);
        if (visible) next.add(networkId);
        else next.delete(networkId);
        return next;
      }),
    [],
  );
  const setVisibility = React.useCallback(
    <K extends keyof PansMapVisibilityOptions>(
      key: K,
      value: PansMapVisibilityOptions[K],
    ) => setVisibilityState((current) => ({ ...current, [key]: value })),
    [],
  );
  const setGrid = React.useCallback(
    (options: Partial<PansMapGridOptions>) =>
      setGridState((current) => ({ ...current, ...options })),
    [],
  );
  const fitVisible = React.useCallback(
    () => fitNodes(nodes),
    [fitNodes, nodes],
  );
  const fitAnchors = React.useCallback(
    () => fitNodes(anchors),
    [anchors, fitNodes],
  );
  const refreshNetworkTopology = React.useCallback(
    async (networkId: string) => {
      if (
        trackingStatus === "running" ||
        trackingStatus === "starting" ||
        trackingStatus === "stopping"
      )
        return;
      const topology = await refreshTopology(networkId);
      setTopologyCache((current) => ({ ...current, [networkId]: topology }));
    },
    [refreshTopology, trackingStatus],
  );
  const setMapUnits = React.useCallback(
    async (units: MapUnits) =>
      await updateSelectedNetworkMapSetting("mapUnits", units),
    [updateSelectedNetworkMapSetting],
  );
  const setMapAreaMode = React.useCallback(
    async (mode: MapAreaMode) =>
      await updateSelectedNetworkMapSetting("mapAreaMode", mode),
    [updateSelectedNetworkMapSetting],
  );
  return {
    networks,
    devices,
    selectedNetworkIds,
    selectAllNetworks,
    clearAllNetworks,
    setNetworkVisible,
    visibility,
    setVisibility,
    grid,
    setGrid,
    mapUnits,
    mapAreaMode,
    selectedAreaBounds,
    setMapUnits,
    setMapAreaMode,
    gridSize,
    setGridSize,
    viewport,
    camera,
    setViewport,
    fitVisible,
    fitAnchors,
    resetCamera,
    nodes,
    anchors,
    rangingEdges,
    topologyCache,
    refreshNetworkTopology,
    selectedNodeId,
    setSelectedNodeId,
    ...editing,
    ...tracking,
    trackingSource:
      trackingStatus === "running" || trackingStatus === "starting"
        ? "direct-ble"
        : "none",
    trackableTags,
    follow,
    setFollow,
    proxyStatus: "unavailable",
    proxyMessage:
      "Proxy tracking is unavailable in this build. Only one direct BLE tag stream is supported.",
  };
}
