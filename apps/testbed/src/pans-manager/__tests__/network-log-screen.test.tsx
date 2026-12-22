import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { NetworkLogScreen } from "../screens/network-log-screen";
import { ManagerButton, SelectField } from "../components/manager-ui";
jest.mock("expo-pans-ble-api", () => ({}));
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ networkId: "n" }),
}));
const mockNetwork = { id: "n", panId: 1, settings: { mapUnits: "metric" } };
const mockStart = jest.fn();
const mockStop = jest.fn().mockResolvedValue(undefined);
const mockList = jest.fn().mockResolvedValue([]);
const mockSamples = jest.fn();
const mockStream = jest.fn();
jest.mock("../manager-context", () => ({
  useManagedNetwork: () => ({
    network: mockNetwork,
    devices: [{ id: "tag", role: "tag", transportDeviceId: "radio" }],
  }),
  usePansLiveNetwork: () => ({ createPositionStream: mockStream }),
  usePansActions: () => ({
    startPositionLog: mockStart,
    stopPositionLog: mockStop,
    listPositionLogs: mockList,
    listPositionSamples: mockSamples,
    getPositionLogCounters: () => undefined,
  }),
}));
async function render() {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<NetworkLogScreen />);
  });
  return tree;
}
test("unmount during session creation closes the late session without starting BLE", async () => {
  let resolve!: (value: { id: string }) => void;
  mockStart.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const tree = await render();
  act(() =>
    tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Tag")!
      .props.onChange("tag"),
  );
  act(() =>
    tree.root
      .findAllByType(ManagerButton)
      .find((b) => b.props.label === "Start live log session")!
      .props.onPress(),
  );
  await act(async () => tree.unmount());
  await act(async () => {
    resolve({ id: "late" });
  });
  expect(mockStop).toHaveBeenCalledWith("late");
  expect(mockStream).not.toHaveBeenCalled();
});
test("older history responses cannot replace the selected session", async () => {
  let resolve!: (rows: unknown[]) => void;
  mockSamples
    .mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    )
    .mockResolvedValueOnce([]);
  const tree = await render();
  const choose = (id: string) =>
    tree.root
      .findAllByType(SelectField)
      .find((f) => f.props.label === "Session")!
      .props.onChange(id);
  await act(async () => {
    choose("a");
    choose("b");
  });
  await act(async () => {
    resolve([{ sessionId: "a", sequence: 1 }]);
  });
  expect(mockSamples).toHaveBeenLastCalledWith("b", 50);
  expect(
    tree.root.findByProps({ testID: "position-log-sample-list" }).props.data,
  ).toEqual([]);
  await act(async () => tree.unmount());
});
