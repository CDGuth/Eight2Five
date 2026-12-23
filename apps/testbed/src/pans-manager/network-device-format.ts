import type {
  DisplayDevice,
  ManagedDeviceConfig,
  ManagedNetwork,
} from "@eight2five/mobile/pans-manager";
import {
  formatMapDistance,
  formatPanId,
} from "@eight2five/mobile/pans-manager";
export function formatRssi(rawRssi: number | undefined, stale: boolean) {
  return Number.isFinite(rawRssi)
    ? `RSSI ${rawRssi} dBm${stale ? ", stale" : ""}`
    : "RSSI unavailable";
}
export function profileStatusLabel(device: DisplayDevice): string {
  const offline = device.available ? "" : "Offline · cached hardware state · ";
  if (device.status === "pan-conflict")
    return `${offline}Profile conflict for ${formatPanId(device.cachedPanId!)}`;
  if (device.status === "pan-unverified")
    return `${offline}Hardware PAN not verified`;
  if (device.status === "unassigned" && device.cachedPanId !== undefined)
    return `${offline}Unassigned · no profile matches ${formatPanId(
      device.cachedPanId,
    )}`;
  if (!device.available) return "Offline · cached hardware state";
  return "Hardware PAN matches saved profile";
}

export function formatBoolean(value: boolean | undefined): string | undefined {
  return value === undefined ? undefined : value ? "On" : "Off";
}

export function formatMilliseconds(
  value: number | undefined,
): string | undefined {
  return value === undefined ? undefined : `${value} ms`;
}

export function formatAnchorPosition(
  config: ManagedDeviceConfig | undefined,
  units: ManagedNetwork["settings"]["mapUnits"],
): string | undefined {
  if (config?.role !== "anchor" || !config.position) return undefined;
  const { xMeters, yMeters, zMeters, quality } = config.position;
  return `${formatMapDistance(xMeters, units)}, ${formatMapDistance(
    yMeters,
    units,
  )}, ${formatMapDistance(zMeters, units)} · quality ${quality}`;
}

export function formatPanStatus(
  network: ManagedNetwork | undefined,
  config: ManagedDeviceConfig | undefined,
): string {
  if (!network) return "Unassigned";
  if (config?.panId === undefined) return "Unavailable to verify";
  if (config.panId === network.panId) return "Matches saved profile";
  return `Mismatch · ${formatPanId(config.panId)} read, ${formatPanId(
    network.panId,
  )} saved`;
}

export function formatTimestamp(timestamp: number | undefined): string {
  if (timestamp === undefined || !Number.isFinite(timestamp)) return "—";
  return new Date(timestamp).toLocaleString();
}
