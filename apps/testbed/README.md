# Eight2Five Testbed

Expo Router hardware test application for the DWM1001 PANS network manager.
The testbed opens directly into the manager; it no longer has a subapp registry,
selection screen, or sidebar.

## PANS Network Manager

The testbed can:

- discover compatible PANS advertisements automatically while active;
- persist local network profiles and device metadata in SQLite;
- assign PAN IDs and configure anchor/tag roles with read-back verification;
- run sequential, cancellable batch operations and PAN migrations;
- display anchor/tag positions on a pan-and-zoom Skia grid;
- inspect observed topology and structured diagnostics; and
- stream, persist, and export tag position logs.

Firmware update, bridge configuration, BLE disable, reset/factory reset,
encryption-key management, and auto-positioning remain unavailable pending
documented BLE support and physical hardware qualification.

The manager requires a custom development build because Expo Go cannot load
`expo-pans-ble-api`. Configuration writes require explicit user actions.
Both platforms expect a two-byte PANS presence payload.

Use the Networks and Devices tab to create or import a profile and open
manager settings. Expand a saved network to access its devices, settings,
topology, batch operations and position logs. History previews show the latest
50 samples. Exports include the full session. Automatic connection and log
retention are inactive, so the app does not purge old logs automatically.

## Routing

- Entry redirect: `app/index.tsx`
- Native tabs: `app/(tabs)/`
- Device routes: `app/devices/[deviceId]/`
- Network routes: `app/networks/`
- Root manager provider and toolbar shell: `app/_layout.tsx`
- Manager public entrypoint: `src/pans-manager/`

## Run

From the repository root:

```bash
npm run start:testbed
npm run android:testbed
npm run ios:testbed
```

## Optimized preview

The optional EAS build profile `preview-optimized` extends `preview` with
experimental Metro graph optimization and tree shaking. Use `preview` for
the baseline build. Before adopting the optimized build for field use,
compare cold launch on the same device and check icons, navigation,
discovery, the live map and log export on Android and iOS.

## Verification

```bash
npm run validate
```

Workspace-scoped checks:

```bash
npm run lint --workspace eight2five-testbed
npm run type-check --workspace eight2five-testbed
npm run test --workspace eight2five-testbed
```
