import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import type { ManagedDevice } from "@eight2five/mobile/pans-manager";

import { DeviceSettingsModal } from "../device-settings-modal";
import { useManagedNetworks } from "../manager-context";

jest.mock("expo-pans-ble-api", () => ({}));
jest.mock("@eight2five/ui/components/modal", () => {
  const MockReact = jest.requireActual<typeof import("react")>("react");
  const { View: MockView } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const Wrapper = ({ children, ...props }: any) =>
    MockReact.createElement(MockView, props, children);
  return {
    Modal: ({ isOpen, children, ...props }: any) =>
      MockReact.createElement(MockView, props, isOpen ? children : null),
    ModalBackdrop: Wrapper,
    ModalBody: Wrapper,
    ModalCloseButton: Wrapper,
    ModalContent: Wrapper,
    ModalFooter: Wrapper,
    ModalHeader: Wrapper,
  };
});
jest.mock("../manager-context", () => ({
  useManagedNetworks: jest.fn(),
  usePansActions: jest.fn(),
}));

const mockUseManagedNetworks = jest.mocked(useManagedNetworks);
const mockUsePansActions = jest.mocked(
  jest.requireMock("../manager-context").usePansActions,
);
const inspectDevice = jest.fn(() => new Promise<never>(() => {}));

describe("DeviceSettingsModal lazy behavior", () => {
  beforeEach(() => {
    inspectDevice.mockClear();
    mockUseManagedNetworks.mockReturnValue([]);
    mockUsePansActions.mockReturnValue({
      inspectDevice,
      applyDeviceConfiguration: jest.fn(),
      assignDeviceToNetworkProfile: jest.fn(),
      deleteOfflineDevice: jest.fn(),
      unassignOnlineDevice: jest.fn(),
    });
  });

  const pending = () => {
    let finish!: (value: unknown) => void;
    let fail!: (error: Error) => void;
    const promise = new Promise((resolve, reject) => {
      finish = resolve;
      fail = reject;
    });
    return { promise, finish, fail };
  };
  const editor = (id: string, onClose: () => void, isOpen = true) => (
    <DeviceSettingsModal
      device={{
        ...device,
        id,
        lastKnownConfig: { ...device.lastKnownConfig!, label: id },
      }}
      isOpen={isOpen}
      available
      onClose={onClose}
    />
  );

  test.each(["success", "failure"])(
    "ignores a late inspection %s while reading the next device",
    async (outcome) => {
      jest.useFakeTimers();
      const first = pending();
      const second = pending();
      const inspect = jest
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      mockUsePansActions.mockReturnValue({ inspectDevice: inspect });
      const onClose = jest.fn();
      let tree!: TestRenderer.ReactTestRenderer;
      try {
        await act(async () => {
          tree = TestRenderer.create(editor("A", onClose));
        });
        act(() => {
          jest.advanceTimersByTime(32);
        });
        await act(async () => tree.update(editor("A", onClose, false)));
        await act(async () => tree.update(editor("B", onClose)));
        act(() => {
          jest.advanceTimersByTime(32);
        });
        expect(inspect.mock.calls).toEqual([["A"], ["B"]]);
        await act(async () => {
          if (outcome === "success")
            first.finish({
              deviceId: "A",
              label: "Old",
              operationMode: device.lastKnownConfig,
            });
          else first.fail(new Error("Old inspection"));
        });
        const label = () =>
          tree.root.findByProps({ testID: "device-hardware-label-input" }).props
            .hardwareLabel;
        expect(label()).toBe("B");
        expect(findText(tree, "Reading device…")).toBe(true);
        expect(
          findText(
            tree,
            "Inspection failed; cached values retained. Old inspection",
          ),
        ).toBe(false);
        expect(onClose).not.toHaveBeenCalled();
        await act(async () =>
          second.finish({
            deviceId: "B",
            label: "New",
            operationMode: device.lastKnownConfig,
          }),
        );
        expect(label()).toBe("New");
        expect(findText(tree, "Reading device…")).toBe(false);
      } finally {
        await act(async () => tree.unmount());
        jest.useRealTimers();
      }
    },
  );
  test.each(["success", "failure"])(
    "isolates a late device A unassignment %s while B is busy",
    async (outcome) => {
      const onClose = jest.fn();
      const unassignOnlineDevice = jest.fn();
      const first = pending();
      const second = pending();
      unassignOnlineDevice
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      mockUsePansActions.mockReturnValue({
        inspectDevice,
        unassignOnlineDevice,
      });
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = TestRenderer.create(editor("A", onClose));
      });
      const button = (action: string) =>
        tree.root.findByProps({ testID: action + "-device-destructive-action" })
          .props;
      act(() => button("request").onPress());
      expect(unassignOnlineDevice).not.toHaveBeenCalled();
      act(() => button("confirm").onPress());
      expect(unassignOnlineDevice).toHaveBeenCalledWith("A");
      await act(async () => tree.update(editor("A", onClose, false)));
      await act(async () => tree.update(editor("B", onClose)));
      const label = () =>
        tree.root.findByProps({ testID: "device-hardware-label-input" }).props;
      expect(label().hardwareLabel).toBe("B");
      act(() => label().onChangeText("B edited"));
      act(() => button("request").onPress());
      act(() => button("confirm").onPress());
      expect(unassignOnlineDevice).toHaveBeenCalledWith("B");
      await act(async () => {
        if (outcome === "success") first.finish({ writes: [] });
        else first.fail(new Error("A failed"));
      });
      expect(onClose).not.toHaveBeenCalled();
      expect(label().hardwareLabel).toBe("B edited");
      expect(button("confirm").isDisabled).toBe(true);
      expect(findText(tree, "A failed")).toBe(false);
      await act(async () =>
        second.finish({ writes: [], error: { message: "Readback mismatch" } }),
      );
      expect(onClose).not.toHaveBeenCalled();
      expect(findText(tree, "Readback mismatch")).toBe(true);
      expect(button("confirm").isDisabled).toBe(false);
      await act(async () => tree.unmount());
    },
  );

  test("defers and deduplicates online inspection until the first frame", async () => {
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 1;
    globalThis.requestAnimationFrame = (callback) => {
      const frame = nextFrame++;
      frames.set(frame, callback);
      return frame;
    };
    globalThis.cancelAnimationFrame = (frame) =>
      typeof frame === "number" && frames.delete(frame);

    let tree!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = TestRenderer.create(modal(true));
      });
      expect(inspectDevice).not.toHaveBeenCalled();
      expect(frames.size).toBe(1);

      await act(async () => {
        const pendingFrames = [...frames.values()];
        frames.clear();
        pendingFrames.forEach((callback) => callback(0));
      });
      expect(inspectDevice).toHaveBeenCalledTimes(1);
      expect(inspectDevice).toHaveBeenCalledWith("device-1");

      await act(async () => tree.update(modal(true)));
      expect(inspectDevice).toHaveBeenCalledTimes(1);
    } finally {
      if (tree) await act(async () => tree.unmount());
      globalThis.requestAnimationFrame = originalRequestAnimationFrame;
      globalThis.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  test("keeps advanced settings mounted through collapse and then unmounts them", async () => {
    jest.useFakeTimers();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(modal(false));
    });
    expect(findText(tree, "Transport ID")).toBe(false);

    act(() => advancedButton(tree).props.onPress());
    expect(findText(tree, "Transport ID")).toBe(true);

    act(() => advancedButton(tree).props.onPress());
    expect(findText(tree, "Transport ID")).toBe(true);
    act(() => jest.advanceTimersByTime(200));
    expect(findText(tree, "Transport ID")).toBe(false);

    await act(async () => tree.unmount());
  });
});

function modal(available: boolean) {
  return (
    <DeviceSettingsModal
      device={device}
      isOpen
      available={available}
      onClose={jest.fn()}
    />
  );
}

function findText(tree: TestRenderer.ReactTestRenderer, text: string) {
  return tree.root
    .findAllByType("Text" as never)
    .some((node) => node.props.children === text);
}

function advancedButton(tree: TestRenderer.ReactTestRenderer) {
  return tree.root
    .findAllByProps({ testID: "toggle-device-advanced" })
    .find((node) => typeof node.props.onPress === "function")!;
}

const device = {
  id: "device-1",
  transportDeviceId: "transport-1",
  label: "Test device",
  lastKnownConfig: {
    label: "Test device",
    panId: 1,
    role: "tag",
    uwbMode: "active",
    selectedFirmware: 1,
    ledEnabled: true,
    firmwareUpdateEnabled: false,
    locationEngineEnabled: true,
    lowPowerModeEnabled: false,
    stationaryDetectionEnabled: true,
  },
} as ManagedDevice;
