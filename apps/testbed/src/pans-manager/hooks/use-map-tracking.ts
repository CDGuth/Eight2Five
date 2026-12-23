import React from "react";
import {
  DEFAULT_MANAGED_NETWORK_SETTINGS,
  type GridPoint,
  type ManagedDevice,
  type ManagedNetwork,
  type PansDistance,
  type PansPositionStreamSample,
} from "@eight2five/mobile/pans-manager";
import { useSharedValue, type SharedValue } from "react-native-reanimated";

import type { usePansLiveNetwork } from "../manager-context";
import { displayError } from "../manager-utils";
import type {
  PansMapTrackingStatus,
  LastKnownTagPosition,
  PansMapPipelineCounters,
} from "../manager-map-controller";

import {
  cacheTagPosition,
  removeCachedTagPosition,
  retainOnlyLiveTag,
} from "../map-nodes";
const STALE_FIX_MESSAGE = "No recent position. Waiting for the next fix.";
export function useMapTracking(
  devices: ManagedDevice[],
  networks: ManagedNetwork[],
  createPositionStream: ReturnType<
    typeof usePansLiveNetwork
  >["createPositionStream"],
  setSelectedNodeId: (id: string) => void,
  onFollow: (position: GridPoint) => void,
  editingEnabled: boolean,
  lines: boolean,
) {
  const liveTagPosition = useSharedValue<GridPoint>({
    xMeters: 0,
    yMeters: 0,
  });
  const [trackingStatus, setTrackingStatus] =
    React.useState<PansMapTrackingStatus>("stopped");
  const [trackingDiagnostic, setTrackingDiagnostic] = React.useState<string>();
  const [trackingCounters, setTrackingCounters] =
    React.useState<PansMapPipelineCounters>();
  const trackingCountersRef = React.useRef<PansMapPipelineCounters | undefined>(
    undefined,
  );
  const mapPositionUpdatesRef = React.useRef(0);
  const trackingDiagnosticsVisibleRef = React.useRef(false);
  const trackingDiagnosticRef = React.useRef<string | undefined>(undefined);
  const [selectedDirectTagId, setSelectedDirectTagIdState] = React.useState("");
  const [activeTagId, setActiveTagId] = React.useState<string>();
  const [activeSampleTagId, setActiveSampleTagId] = React.useState<string>();
  const activeSampleTagIdRef = React.useRef<string | undefined>(undefined);
  const [retainLastKnown, setRetainLastKnownState] = React.useState(true);
  const retainLastKnownRef = React.useRef(true);
  const lastKnownRef = React.useRef<Record<string, LastKnownTagPosition>>({});
  const [lastKnownTagPositions, setLastKnownTagPositions] = React.useState<
    Record<string, LastKnownTagPosition>
  >({});
  const latestDistances = React.useRef<readonly PansDistance[]>([]);
  const [distances, setDistances] = React.useState<readonly PansDistance[]>([]);
  const distanceTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const staleTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const clearSampleTimers = React.useCallback(() => {
    clearTimeout(distanceTimer.current);
    clearTimeout(staleTimer.current);
    distanceTimer.current = undefined;
    latestDistances.current = [];
  }, []);
  const streamRef = React.useRef<
    ReturnType<typeof createPositionStream> | undefined
  >(undefined);
  const startRequestedRef = React.useRef(false);
  const stopPromiseRef = React.useRef<Promise<void> | undefined>(undefined);
  const mountedRef = React.useRef(true);

  React.useEffect(
    () => () => {
      mountedRef.current = false;
      clearSampleTimers();
      startRequestedRef.current = false;
      const stream = streamRef.current;
      streamRef.current = undefined;
      void stream?.stop();
    },
    [clearSampleTimers],
  );

  const linesVisible = React.useRef(lines);
  const refreshDistances = React.useCallback(() => {
    linesVisible.current = lines;
    if (lines) setDistances(latestDistances.current);
  }, [lines]);
  const setTrackingDiagnosticsVisible = React.useCallback(
    (visible: boolean) => {
      trackingDiagnosticsVisibleRef.current = visible;
      if (visible && mountedRef.current) {
        const counters = trackingCountersRef.current;
        setTrackingCounters(counters ? { ...counters } : undefined);
      }
    },
    [],
  );

  const stopTracking = React.useCallback(async () => {
    if (stopPromiseRef.current) return await stopPromiseRef.current;
    const operation = (async () => {
      const stream = streamRef.current;
      if (!stream && !startRequestedRef.current) {
        if (mountedRef.current) setTrackingStatus("stopped");
        return;
      }
      startRequestedRef.current = false;
      if (mountedRef.current) setTrackingStatus("stopping");
      await stream?.stop().catch((error) => {
        if (mountedRef.current) setTrackingDiagnostic(displayError(error));
      });
      if (streamRef.current === stream) streamRef.current = undefined;
      if (!retainLastKnownRef.current && activeSampleTagIdRef.current) {
        lastKnownRef.current = removeCachedTagPosition(
          lastKnownRef.current,
          activeSampleTagIdRef.current,
        );
      }
      activeSampleTagIdRef.current = undefined;
      if (mountedRef.current) {
        setActiveTagId(undefined);
        setActiveSampleTagId(undefined);
        clearSampleTimers();
        setDistances([]);
        setLastKnownTagPositions(lastKnownRef.current);
        setTrackingStatus("stopped");
      }
    })();
    stopPromiseRef.current = operation;
    try {
      await operation;
    } finally {
      if (stopPromiseRef.current === operation)
        stopPromiseRef.current = undefined;
    }
  }, [clearSampleTimers]);

  const startDirectTracking = React.useCallback(async () => {
    if (
      editingEnabled ||
      !selectedDirectTagId ||
      startRequestedRef.current ||
      trackingStatus === "running" ||
      trackingStatus === "starting" ||
      trackingStatus === "stopping"
    ) {
      if (editingEnabled)
        setTrackingDiagnostic("Disable anchor editing before tracking.");
      return;
    }
    const device = devices.find((item) => item.id === selectedDirectTagId);
    if (!device) {
      setTrackingDiagnostic("Select a saved tag for direct BLE tracking.");
      return;
    }
    startRequestedRef.current = true;
    setTrackingStatus("starting");
    setTrackingDiagnostic(undefined);
    trackingCountersRef.current = undefined;
    mapPositionUpdatesRef.current = 0;
    if (trackingDiagnosticsVisibleRef.current) setTrackingCounters(undefined);
    trackingDiagnosticRef.current = undefined;
    setActiveTagId(device.id);
    setSelectedNodeId(device.id);
    let stream: ReturnType<typeof createPositionStream> | undefined;
    try {
      stream = createPositionStream();
      streamRef.current = stream;
      await stream.start({
        deviceId: device.id,
        transportDeviceId: device.transportDeviceId,
        onSample: (sample) => {
          if (streamRef.current !== stream) return;
          acceptDirectSample({
            sample,
            device,
            liveTagPosition,
            lastKnownRef,
            onFirstPosition: () => {
              setTrackingDiagnostic((current) =>
                current === STALE_FIX_MESSAGE ? undefined : current,
              );
              activeSampleTagIdRef.current = device.id;
              setActiveSampleTagId(device.id);
              setLastKnownTagPositions(lastKnownRef.current);
            },
            hasLiveSample: () => activeSampleTagIdRef.current === device.id,
            onFollow,
            onInitialDiagnostic: (message) =>
              setInitialTrackingDiagnostic(
                trackingDiagnosticRef,
                setTrackingDiagnostic,
                message,
              ),
          });
          if (sample.distances.length || latestDistances.current.length) {
            latestDistances.current = sample.distances;
            if (linesVisible.current && !distanceTimer.current) {
              distanceTimer.current = setTimeout(() => {
                distanceTimer.current = undefined;
                if (linesVisible.current) setDistances(latestDistances.current);
              }, 100);
            }
          }
          if (sample.position) {
            clearTimeout(staleTimer.current);
            staleTimer.current = setTimeout(
              () => {
                if (streamRef.current !== stream) return;
                activeSampleTagIdRef.current = undefined;
                setActiveSampleTagId(undefined);
                setLastKnownTagPositions(lastKnownRef.current);
                setTrackingDiagnostic(STALE_FIX_MESSAGE);
              },
              (networks.find((n) => n.id === device.networkId)?.settings
                .staleDeviceTimeoutMs ??
                DEFAULT_MANAGED_NETWORK_SETTINGS.staleDeviceTimeoutMs) + 1,
            );
            mapPositionUpdatesRef.current += 1;
            if (trackingCountersRef.current) {
              trackingCountersRef.current = {
                ...trackingCountersRef.current,
                mapPositionUpdates: mapPositionUpdatesRef.current,
              };
            }
          }
        },
        onCounters: (counters) => {
          if (streamRef.current !== stream) return;
          const snapshot = {
            ...counters,
            mapPositionUpdates: mapPositionUpdatesRef.current,
          };
          trackingCountersRef.current = snapshot;
          if (mountedRef.current && trackingDiagnosticsVisibleRef.current) {
            setTrackingCounters(snapshot);
          }
        },
        onDisconnected: (message) => {
          if (streamRef.current !== stream) return;
          setTrackingDiagnostic(message);
          void stopTracking();
        },
        onDiagnostic: (message) => {
          if (streamRef.current === stream) {
            trackingDiagnosticRef.current = message;
            setTrackingDiagnostic(message);
          }
        },
      });
      if (streamRef.current === stream && mountedRef.current)
        setTrackingStatus("running");
    } catch (error) {
      if (streamRef.current === stream) streamRef.current = undefined;
      await stream?.stop().catch(() => undefined);
      if (mountedRef.current) {
        setActiveTagId(undefined);
        setTrackingDiagnostic(displayError(error));
        setTrackingStatus("error");
      }
    } finally {
      startRequestedRef.current = false;
    }
  }, [
    networks,
    onFollow,
    setSelectedNodeId,
    editingEnabled,
    devices,

    liveTagPosition,
    createPositionStream,
    selectedDirectTagId,
    stopTracking,
    trackingStatus,
  ]);

  const setRetainLastKnown = React.useCallback((value: boolean) => {
    retainLastKnownRef.current = value;
    setRetainLastKnownState(value);
  }, []);

  const clearLastKnown = React.useCallback(() => {
    lastKnownRef.current = retainOnlyLiveTag(
      lastKnownRef.current,
      activeSampleTagIdRef.current,
    );
    setLastKnownTagPositions(lastKnownRef.current);
  }, []);

  const setSelectedDirectTagId = React.useCallback(
    (deviceId: string) => {
      if (trackingStatus === "stopped" || trackingStatus === "error")
        setSelectedDirectTagIdState(deviceId);
    },
    [trackingStatus],
  );

  return {
    trackingStatus,
    trackingDiagnostic,
    trackingCounters,
    setTrackingDiagnosticsVisible,
    selectedDirectTagId,
    setSelectedDirectTagId,
    retainLastKnown,
    setRetainLastKnown,
    lastKnownTagPositions,
    clearLastKnown,
    startDirectTracking,
    stopTracking,
    activeTagId,
    activeSampleTagId,
    liveTagPosition,
    distances,
    refreshDistances,
  };
}
function acceptDirectSample(options: {
  sample: PansPositionStreamSample;
  device: ManagedDevice;

  liveTagPosition: SharedValue<GridPoint>;
  lastKnownRef: React.MutableRefObject<Record<string, LastKnownTagPosition>>;
  onFirstPosition(): void;
  hasLiveSample(): boolean;
  onFollow(position: GridPoint): void;
  onInitialDiagnostic(message: string): void;
}) {
  const { sample, device } = options;
  if (sample.position) {
    const position = {
      xMeters: sample.position.xMeters,
      yMeters: sample.position.yMeters,
    };
    options.liveTagPosition.set(position);
    options.lastKnownRef.current = cacheTagPosition(
      options.lastKnownRef.current,
      device.id,
      position,
      sample.receivedAt,
    );
    if (!options.hasLiveSample()) options.onFirstPosition();
    options.onFollow(position);
  }
  const toleratedExtensionMessages = new Set(
    sample.decoderDiagnostics
      .filter((diagnostic) => diagnostic.code === "TRAILING_BYTES")
      .map((diagnostic) => diagnostic.message),
  );
  const actionableDiagnostics = sample.diagnostics.filter(
    (message) => !toleratedExtensionMessages.has(message),
  );
  if (actionableDiagnostics.length)
    options.onInitialDiagnostic(actionableDiagnostics.join("; "));
}

function setInitialTrackingDiagnostic(
  diagnosticRef: React.MutableRefObject<string | undefined>,
  setDiagnostic: React.Dispatch<React.SetStateAction<string | undefined>>,
  message: string,
) {
  if (diagnosticRef.current) return;
  diagnosticRef.current = message;
  setDiagnostic(message);
}
