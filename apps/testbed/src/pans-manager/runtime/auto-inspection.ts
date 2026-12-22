import React from "react";
import type {
  ManagedDevice,
  PansInspectionResult,
} from "@eight2five/mobile/pans-manager";
import type { PansManagerRuntime } from "../manager-context";
import { trackRuntimeAction } from "./runtime-lifecycle";
import type { DiscoveredDeviceSnapshot } from "@eight2five/mobile/pans-manager";

export const AUTO_INSPECTION_RETRY_BASE_MS = 1_000;
export const AUTO_INSPECTION_RETRY_MAX_MS = 30_000;
export const INSPECTION_COOLDOWN_MS = 5_000;

export function autoInspectionRetryDelay(failureCount: number) {
  return Math.min(
    AUTO_INSPECTION_RETRY_BASE_MS * 2 ** (failureCount - 1),
    AUTO_INSPECTION_RETRY_MAX_MS,
  );
}

export function availableDiscoveryTransportIds(
  discoveries: DiscoveredDeviceSnapshot[],
) {
  return new Set(
    discoveries
      .filter(
        (item) =>
          item.stale !== true &&
          item.compatibility !== "malformed" &&
          item.transportDeviceId,
      )
      .map((item) => item.transportDeviceId),
  );
}

export function useAutoInspection(
  runtime: PansManagerRuntime | undefined,
  devices: ManagedDevice[],
  discoveries: DiscoveredDeviceSnapshot[],
  inspectDevice: (id: string) => Promise<PansInspectionResult>,
) {
  const autoInspectedDeviceIdsRef = React.useRef(new Set<string>());
  const autoInspectionRuntimeGenerationRef = React.useRef(0);
  const autoInspectionFailureCountRef = React.useRef(new Map<string, number>());
  const autoInspectionRetryTimersRef = React.useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const [autoInspectionRetryGeneration, setAutoInspectionRetryGeneration] =
    React.useState(0);
  React.useEffect(() => {
    const generation = ++autoInspectionRuntimeGenerationRef.current;
    const retryTimers = autoInspectionRetryTimersRef.current;
    autoInspectedDeviceIdsRef.current.clear();
    autoInspectionFailureCountRef.current.clear();
    for (const timer of retryTimers.values()) clearTimeout(timer);
    retryTimers.clear();

    return () => {
      if (autoInspectionRuntimeGenerationRef.current === generation)
        autoInspectionRuntimeGenerationRef.current += 1;
      for (const timer of retryTimers.values()) clearTimeout(timer);
      retryTimers.clear();
    };
  }, [runtime]);

  React.useEffect(() => {
    if (!runtime) return;
    const availableTransportIds = availableDiscoveryTransportIds(discoveries);
    const runtimeGeneration = autoInspectionRuntimeGenerationRef.current;
    const trackedDeviceIds = new Set([
      ...autoInspectedDeviceIdsRef.current,
      ...autoInspectionFailureCountRef.current.keys(),
      ...autoInspectionRetryTimersRef.current.keys(),
    ]);
    const byId = new Map(devices.map((d) => [d.id, d]));
    for (const deviceId of trackedDeviceIds) {
      const device = byId.get(deviceId);
      if (device && availableTransportIds.has(device.transportDeviceId))
        continue;
      autoInspectedDeviceIdsRef.current.delete(deviceId);
      autoInspectionFailureCountRef.current.delete(deviceId);
      const retryTimer = autoInspectionRetryTimersRef.current.get(deviceId);
      if (retryTimer) clearTimeout(retryTimer);
      autoInspectionRetryTimersRef.current.delete(deviceId);
    }
    for (const device of devices) {
      if (
        autoInspectedDeviceIdsRef.current.has(device.id) ||
        autoInspectionRetryTimersRef.current.has(device.id) ||
        !availableTransportIds.has(device.transportDeviceId)
      )
        continue;
      autoInspectedDeviceIdsRef.current.add(device.id);
      void trackRuntimeAction(runtime, () => inspectDevice(device.id))
        .then(() => {
          if (autoInspectionRuntimeGenerationRef.current !== runtimeGeneration)
            return;
          autoInspectionFailureCountRef.current.delete(device.id);
          const retryTimer = autoInspectionRetryTimersRef.current.get(
            device.id,
          );
          if (retryTimer) clearTimeout(retryTimer);
          autoInspectionRetryTimersRef.current.delete(device.id);
        })
        .catch(() => {
          if (autoInspectionRuntimeGenerationRef.current !== runtimeGeneration)
            return;
          autoInspectedDeviceIdsRef.current.delete(device.id);
          const failureCount =
            (autoInspectionFailureCountRef.current.get(device.id) ?? 0) + 1;
          autoInspectionFailureCountRef.current.set(device.id, failureCount);
          if (autoInspectionRetryTimersRef.current.has(device.id)) return;
          const delayMs = autoInspectionRetryDelay(failureCount);
          const timer = setTimeout(() => {
            if (
              autoInspectionRuntimeGenerationRef.current !== runtimeGeneration
            )
              return;
            autoInspectionRetryTimersRef.current.delete(device.id);
            setAutoInspectionRetryGeneration((generation) => generation + 1);
          }, delayMs);
          autoInspectionRetryTimersRef.current.set(device.id, timer);
        });
    }
  }, [
    autoInspectionRetryGeneration,
    devices,
    discoveries,
    inspectDevice,
    runtime,
  ]);
}
