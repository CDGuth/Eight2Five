import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { State } from "react-native-gesture-handler";
import {
  fireGestureHandler,
  getByGestureTestId,
} from "react-native-gesture-handler/jest-utils";
import { PansNetworkGrid } from "@eight2five/mobile/pans-manager";

import { BatchResults } from "../components/batch-results";
import { DeviceFirmwareScreen } from "../screens/device-firmware-screen";
import { SwitchField } from "../components/manager-ui";
import { Switch } from "@eight2five/ui/components/switch";
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ deviceId: "test" }),
}));
jest.mock("../manager-context", () => ({ useManagedDevice: () => undefined }));

jest.mock("expo-pans-ble-api", () => ({}));

describe("advanced DWM1001 manager UI", () => {
  test("renders batch success, cancellation, and retry states", async () => {
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <BatchResults
          items={[
            {
              batchId: "b",
              deviceId: "a",
              index: 0,
              status: "succeeded",
              attempts: 1,
            },
            {
              batchId: "b",
              deviceId: "b",
              index: 1,
              status: "skipped",
              attempts: 0,
              error: { code: "OPERATION_CANCELLED", message: "cancelled" },
            },
            {
              batchId: "b",
              deviceId: "c",
              index: 2,
              status: "failed",
              attempts: 2,
              error: { code: "GATT_FAILURE", message: "retry available" },
            },
          ]}
        />,
      );
    });
    const text = tree.root
      .findAllByType("Text" as never)
      .map((node) => node.props.children)
      .flat(Infinity)
      .join(" ");
    expect(text).toContain("succeeded");
    expect(text).toContain("skipped");
    expect(text).toContain("2 attempts");
    await act(async () => tree.unmount());
  });

  test("smoke renders the Skia network grid", async () => {
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <PansNetworkGrid
          palette={{
            background: "background",
            grid: "grid",
            anchor: "anchor",
            tag: "tag",
            initiator: "initiator",
            selected: "selected",
            offline: "offline",
            warning: "warning",
            error: "error",
            label: "label",
            edge: "edge",
          }}
          nodes={[
            {
              id: "anchor",
              role: "anchor",
              position: { xMeters: 0, yMeters: 0 },
              initiator: true,
            },
            { id: "tag", role: "tag", position: { xMeters: 2, yMeters: 3 } },
          ]}
        />,
      );
    });
    const grid = tree.root.findByProps({ testID: "pans-network-grid" });
    await act(async () => {
      grid.props.onLayout({
        nativeEvent: { layout: { width: 320, height: 420 } },
      });
    });
    expect(
      tree.root.findByProps({ testID: "pans-network-grid-canvas" }),
    ).toBeTruthy();
    expect(grid.props).toMatchObject({
      accessible: true,
      accessibilityRole: "image",
      accessibilityLabel: "PANS network map",
      accessibilityValue: { text: "2 nodes" },
    });
    await act(async () => tree.unmount());
  });

  test("commits a pan viewport once at gesture end instead of every frame", async () => {
    const onViewportChange = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <PansNetworkGrid
          testID="gesture-grid"
          palette={{
            background: "background",
            grid: "grid",
            anchor: "anchor",
            tag: "tag",
            initiator: "initiator",
            selected: "selected",
            offline: "offline",
            warning: "warning",
            error: "error",
            label: "label",
            edge: "edge",
          }}
          nodes={[]}
          onViewportChange={onViewportChange}
        />,
      );
    });

    act(() => {
      fireGestureHandler(getByGestureTestId("gesture-grid-pan-gesture"), [
        { state: State.BEGAN, translationX: 0, translationY: 0 },
        { state: State.ACTIVE, translationX: 10, translationY: 5 },
        { state: State.ACTIVE, translationX: 20, translationY: 10 },
        { state: State.END, translationX: 20, translationY: 10 },
      ]);
    });
    expect(onViewportChange).toHaveBeenCalledTimes(1);
    expect(onViewportChange.mock.calls[0][0]).toEqual({
      centerXMeters: -2,
      centerYMeters: 1,
      metersPerPixel: 0.1,
    });
    await act(async () => tree.unmount());
  });

  test("ignores one-pointer pinch updates until a two-pointer focal point is valid", async () => {
    const onViewportChange = jest.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <PansNetworkGrid
          testID="pinch-grid"
          palette={{
            background: "background",
            grid: "grid",
            anchor: "anchor",
            tag: "tag",
            initiator: "initiator",
            selected: "selected",
            offline: "offline",
            warning: "warning",
            error: "error",
            label: "label",
            edge: "edge",
          }}
          nodes={[]}
          onViewportChange={onViewportChange}
        />,
      );
    });
    act(() => {
      fireGestureHandler(getByGestureTestId("pinch-grid-pinch-gesture"), [
        {
          state: State.BEGAN,
          numberOfPointers: 1,
          focalX: 0,
          focalY: 0,
          scale: 1,
        },
        {
          state: State.ACTIVE,
          numberOfPointers: 1,
          focalX: 0,
          focalY: 0,
          scale: 1.5,
        },
        {
          state: State.ACTIVE,
          numberOfPointers: 2,
          focalX: 0,
          focalY: 0,
          scale: 1,
        },
        {
          state: State.ACTIVE,
          numberOfPointers: 2,
          focalX: 0,
          focalY: 0,
          scale: 2,
        },
        {
          state: State.END,
          numberOfPointers: 2,
          focalX: 0,
          focalY: 0,
          scale: 2,
        },
      ]);
    });

    expect(onViewportChange).toHaveBeenCalledTimes(1);
    expect(onViewportChange.mock.calls[0][0]).toEqual({
      centerXMeters: 0,
      centerYMeters: 0,
      metersPerPixel: 0.05,
    });
    await act(async () => tree.unmount());
  });

  test("shows firmware availability and labels the underlying switch", async () => {
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <>
          <DeviceFirmwareScreen />
          <SwitchField label="Grid" value disabled onChange={jest.fn()} />
        </>,
      );
    });
    expect(
      tree.root.findAllByProps({
        message: "Firmware update is disabled in this release.",
      }).length,
    ).toBeGreaterThan(0);
    expect(tree.root.findByType(Switch).props).toMatchObject({
      accessibilityLabel: "Grid",
      disabled: true,
      value: true,
    });
    await act(async () => tree.unmount());
  });
});
