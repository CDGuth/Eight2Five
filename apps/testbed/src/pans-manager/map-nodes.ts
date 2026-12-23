import {
  getDeviceDisplayName,
  type GridPoint,
  type ManagedDevice,
  type ManagedNetwork,
  type PansDistance,
  type PansGridNode,
  type PansGridObservedEdge,
} from "@eight2five/mobile/pans-manager";
import { type SharedValue } from "react-native-reanimated";
import type {
  PansMapVisibilityOptions,
  LastKnownTagPosition,
} from "./manager-map-controller";
export function buildVisibleAnchorNodes(options: {
  networks: ManagedNetwork[];
  devices: ManagedDevice[];
  visibility: PansMapVisibilityOptions;
  now?: number;
}): PansGridNode[] {
  const { networks, devices, visibility, now = Date.now() } = options;
  const networkById = new Map(networks.map((network) => [network.id, network]));
  return devices.flatMap((device) => {
    const network = device.networkId
      ? networkById.get(device.networkId)
      : undefined;
    const config = device.lastKnownConfig;
    if (
      !network ||
      config?.role !== "anchor" ||
      !isFiniteAnchorPosition(config.position)
    )
      return [];
    const offline = isDeviceOffline(device, network, now);
    if (offline && !visibility.offline) return [];
    const panMismatch =
      typeof config.panId === "number" && config.panId !== network.panId;
    return [
      {
        id: device.id,
        ...(device.nodeIdHex ? { nodeIdHex: device.nodeIdHex } : {}),
        label: getDeviceDisplayName(device),
        role: "anchor" as const,
        position: {
          xMeters: config.position.xMeters,
          yMeters: config.position.yMeters,
        },
        initiator: visibility.initiators && config.initiatorEnabled,
        panMismatch: visibility.panMismatchIndicators && panMismatch,
        status: offline ? ("offline" as const) : ("normal" as const),
      },
    ];
  });
}

export function buildVisibleTagNodes(options: {
  networks: ManagedNetwork[];
  devices: ManagedDevice[];
  cache: Readonly<Record<string, LastKnownTagPosition>>;
  visibility: PansMapVisibilityOptions;
  activeTagId?: string;
  activeSampleTagId?: string;
  livePosition?: SharedValue<GridPoint>;
  now?: number;
}): PansGridNode[] {
  const {
    networks,
    devices,
    cache,
    visibility,
    activeTagId,
    activeSampleTagId,
    livePosition,
    now = Date.now(),
  } = options;
  const networkById = new Map(networks.map((network) => [network.id, network]));
  return devices.flatMap((device) => {
    const network = device.networkId
      ? networkById.get(device.networkId)
      : undefined;
    const cached = cache[device.id];
    if (
      !network ||
      !cached ||
      (device.lastKnownConfig?.role !== "tag" && device.role !== "tag")
    )
      return [];
    const isLive =
      device.id === activeTagId &&
      device.id === activeSampleTagId &&
      Boolean(livePosition);
    const offline =
      !isLive &&
      now - cached.receivedAt > network.settings.staleDeviceTimeoutMs;
    if (offline && !visibility.offline) return [];
    const config = device.lastKnownConfig;
    const panMismatch =
      typeof config?.panId === "number" && config.panId !== network.panId;
    return [
      {
        id: device.id,
        ...(device.nodeIdHex ? { nodeIdHex: device.nodeIdHex } : {}),
        label: getDeviceDisplayName(device),
        role: "tag" as const,
        position: cached.position,
        ...(isLive ? { livePosition } : {}),
        panMismatch: visibility.panMismatchIndicators && panMismatch,
        status: offline ? ("offline" as const) : ("normal" as const),
      },
    ];
  });
}

export function indexAnchors(anchors: readonly PansGridNode[]) {
  const index = new Map<string, PansGridNode>();
  for (const anchor of anchors)
    if (anchor.nodeIdHex) index.set(normalizeNodeId(anchor.nodeIdHex), anchor);
  return index;
}

export function resolveRangingEdges(
  tagId: string,
  distances: readonly PansDistance[],
  visibleAnchors: readonly PansGridNode[] | Map<string, PansGridNode>,
): PansGridObservedEdge[] {
  const anchorsByNodeId =
    visibleAnchors instanceof Map
      ? visibleAnchors
      : indexAnchors(visibleAnchors);
  // Grid nodes intentionally use managed IDs; callers may attach a source node ID
  // privately while resolving actual ranging frames.
  const targets = new Set<string>();
  return distances.flatMap((distance) => {
    if (
      !Number.isFinite(distance.distanceMeters) ||
      distance.distanceMeters < 0
    )
      return [];
    const anchor =
      anchorsByNodeId.get(normalizeNodeId(distance.anchorKey)) ??
      anchorsByNodeId.get(normalizeNodeId(distance.nodeId.toString(16)));
    if (!anchor || targets.has(anchor.id)) return [];
    targets.add(anchor.id);
    return [
      {
        sourceId: tagId,
        targetId: anchor.id,
        distanceMeters: distance.distanceMeters,
        quality: distance.quality,
      },
    ];
  });
}

export function cacheTagPosition(
  cache: Readonly<Record<string, LastKnownTagPosition>>,
  tagId: string,
  position: GridPoint,
  receivedAt: number,
): Record<string, LastKnownTagPosition> {
  return {
    ...cache,
    [tagId]: { position: { ...position }, receivedAt },
  };
}

export function removeCachedTagPosition(
  cache: Readonly<Record<string, LastKnownTagPosition>>,
  tagId: string,
): Record<string, LastKnownTagPosition> {
  const next = { ...cache };
  delete next[tagId];
  return next;
}

export function retainOnlyLiveTag(
  cache: Readonly<Record<string, LastKnownTagPosition>>,
  liveTagId?: string,
): Record<string, LastKnownTagPosition> {
  return liveTagId && cache[liveTagId] ? { [liveTagId]: cache[liveTagId] } : {};
}

function isFiniteAnchorPosition(
  position:
    | { xMeters: number; yMeters: number; zMeters: number; quality: number }
    | undefined,
): position is {
  xMeters: number;
  yMeters: number;
  zMeters: number;
  quality: number;
} {
  return Boolean(
    position &&
    Number.isFinite(position.xMeters) &&
    Number.isFinite(position.yMeters) &&
    Number.isFinite(position.zMeters) &&
    Number.isFinite(position.quality),
  );
}

function isDeviceOffline(
  device: ManagedDevice,
  network: ManagedNetwork,
  now: number,
): boolean {
  return (
    !device.lastSeenAt ||
    now - device.lastSeenAt > network.settings.staleDeviceTimeoutMs
  );
}

function normalizeNodeId(value: string): string {
  return value
    .trim()
    .replace(/^0x/i, "")
    .replace(/^uwb-anchor-/i, "")
    .toUpperCase()
    .slice(-4)
    .padStart(4, "0");
}
