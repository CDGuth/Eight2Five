import React from "react";
import type {
  DiscoveredDeviceSnapshot,
  PansDiscoveryDiagnostics,
  PansDiscoveryState,
} from "@eight2five/mobile/pans-manager";

import { displayError } from "../manager-utils";
import { PansDiscoveryStore } from "../stores/discovery-store";

import type {
  PansManagerRuntime,
  ManagerPermissionStatus,
  PansManagerAppState,
} from "../manager-context";

export function useManagerDiscovery(
  runtime: PansManagerRuntime | undefined,
  appState: PansManagerAppState,
  discoveryStore: PansDiscoveryStore,
) {
  const [permission, setPermission] = React.useState<ManagerPermissionStatus>();
  const [discoveries, setDiscoveries] = React.useState<
    DiscoveredDeviceSnapshot[]
  >([]);
  const [isScanning, setIsScanning] = React.useState(false);
  const [discoveryState, setDiscoveryState] =
    React.useState<PansDiscoveryState>("idle");
  const [desiredScanning, setDesiredScanning] = React.useState(true);
  const [discoveryError, setDiscoveryError] = React.useState<string>();
  const [discoveryDiagnostics, setDiscoveryDiagnostics] =
    React.useState<PansDiscoveryDiagnostics>();
  const [selectedDiscoveryIds, setSelectedDiscoveryIds] = React.useState(
    () => new Set<string>(),
  );
  const desiredScanningRef = React.useRef(true);
  const appIsActiveRef = React.useRef(
    appState.currentState !== "background" &&
      appState.currentState !== "inactive",
  );
  const permissionRequestAttemptedRef = React.useRef(false);
  const discoveryGenerationRef = React.useRef(0);
  React.useEffect(() => {
    discoveryStore.setList(discoveries);
  }, [discoveries, discoveryStore]);
  React.useEffect(() => {
    discoveryStore.updateStatus({
      isScanning,
      state: discoveryState,
      desiredScanning,
      error: discoveryError,
    });
  }, [
    desiredScanning,
    discoveryError,
    discoveryState,
    discoveryStore,
    isScanning,
  ]);
  React.useEffect(() => {
    if (!runtime) return;
    const subscription = runtime.discovery.subscribe((next) => {
      setDiscoveries(next);
      setIsScanning(runtime.discovery.isScanning);
    });
    const errorSubscription = runtime.discovery.subscribeErrors((error) => {
      setDiscoveryError(displayError(error));
      setIsScanning(runtime.discovery.isScanning);
    });
    const diagnosticsSubscription = runtime.discovery.subscribeDiagnostics(
      (diagnostics) => {
        setDiscoveryDiagnostics(diagnostics);
        setIsScanning(runtime.discovery.isScanning);
      },
    );
    const stateSubscription = runtime.discovery.subscribeState((state) => {
      setDiscoveryState(state);
      setIsScanning(state === "scanning");
    });
    return () => {
      subscription.remove();
      errorSubscription.remove();
      diagnosticsSubscription.remove();
      stateSubscription.remove();
    };
  }, [runtime]);

  const reconcileDiscovery = React.useCallback(
    async (allowPermissionRequest: boolean) => {
      if (!runtime) return;
      const generation = ++discoveryGenerationRef.current;
      const isCurrent = () =>
        generation === discoveryGenerationRef.current &&
        desiredScanningRef.current &&
        appIsActiveRef.current;

      if (!desiredScanningRef.current || !appIsActiveRef.current) {
        if (runtime.discovery.state !== "idle") setDiscoveryState("stopping");
        await runtime.discovery.stop();
        if (generation === discoveryGenerationRef.current) {
          setDiscoveryState("idle");
          setIsScanning(false);
        }
        return;
      }

      setDiscoveryError(undefined);
      try {
        let status = runtime.discovery.getPermissionStatus();
        setPermission(status);
        if (
          !permissionsGranted(status) &&
          allowPermissionRequest &&
          shouldRequestPermissions(status) &&
          !permissionRequestAttemptedRef.current
        ) {
          permissionRequestAttemptedRef.current = true;
          setDiscoveryState("starting");
          status = await runtime.discovery.requestPermissions();
          if (!isCurrent()) return;
          setPermission(status);
        }
        if (!permissionsGranted(status)) {
          setDiscoveryState("idle");
          setIsScanning(false);
          setDiscoveryError(permissionFailureMessage(status));
          return;
        }
        if (!isCurrent()) return;
        setDiscoveryState("starting");
        await runtime.discovery.start();
        if (!isCurrent()) {
          setDiscoveryState("stopping");
          await runtime.discovery.stop();
          if (generation === discoveryGenerationRef.current)
            setDiscoveryState("idle");
          return;
        }
        setDiscoveryState("scanning");
        setIsScanning(true);
      } catch (error) {
        if (generation !== discoveryGenerationRef.current) return;
        setDiscoveryError(displayError(error));
        setDiscoveryState("error");
        setIsScanning(false);
      }
    },
    [runtime],
  );

  const startDiscovery = React.useCallback(async () => {
    desiredScanningRef.current = true;
    setDesiredScanning(true);
    await reconcileDiscovery(true);
  }, [reconcileDiscovery]);

  const stopDiscovery = React.useCallback(async () => {
    desiredScanningRef.current = false;
    setDesiredScanning(false);
    discoveryGenerationRef.current += 1;
    if (!runtime) return;
    if (runtime.discovery.state !== "idle") setDiscoveryState("stopping");
    await runtime.discovery.stop();
    setDiscoveryState("idle");
    setIsScanning(false);
  }, [runtime]);

  React.useEffect(() => {
    if (!runtime) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return reconcileDiscovery(true);
    });
    return () => {
      active = false;
      discoveryGenerationRef.current += 1;
    };
  }, [reconcileDiscovery, runtime]);

  React.useEffect(() => {
    const subscription = appState.addEventListener("change", (nextState) => {
      appIsActiveRef.current = nextState === "active";
      if (nextState === "active") {
        const status = runtime?.discovery.getPermissionStatus();
        if (status) setPermission(status);
        if (desiredScanningRef.current) void reconcileDiscovery(false);
        return;
      }
      discoveryGenerationRef.current += 1;
      if (!runtime) return;
      if (runtime.discovery.state !== "idle") setDiscoveryState("stopping");
      void Promise.resolve(runtime.discovery.stop()).finally(() => {
        if (!appIsActiveRef.current) {
          setDiscoveryState("idle");
          setIsScanning(false);
        }
      });
    });
    return () => subscription.remove();
  }, [appState, reconcileDiscovery, runtime]);

  const clearDiscovery = React.useCallback(() => {
    runtime?.discovery.clear();
    setDiscoveries([]);
    setSelectedDiscoveryIds(new Set());
  }, [runtime]);

  return {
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
  };
}
function permissionsGranted(status: ManagerPermissionStatus): boolean {
  return (
    status.bluetooth === "granted" &&
    (!status.location || status.location === "granted") &&
    (!status.bluetoothState || status.bluetoothState === "enabled") &&
    (!status.locationServices || status.locationServices === "enabled")
  );
}

function permissionFailureMessage(status: ManagerPermissionStatus): string {
  if (status.bluetoothState === "disabled") {
    return "Enable Bluetooth before starting discovery.";
  }
  if (status.locationServices === "disabled") {
    return "Enable Location services before starting discovery.";
  }
  if (status.location && status.location !== "granted") {
    return "Precise location permission is required to receive PANS scan results.";
  }
  return "Nearby Devices permission is required to discover PANS devices.";
}

function shouldRequestPermissions(status: ManagerPermissionStatus): boolean {
  if (status.canAskAgain === false) return false;
  return (
    status.bluetooth === "undetermined" ||
    status.bluetooth === "denied" ||
    status.location === "undetermined" ||
    status.location === "denied"
  );
}
