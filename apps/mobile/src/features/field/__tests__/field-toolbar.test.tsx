import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { FieldToolbar } from "../field-toolbar";

jest.mock("expo-router", () => ({
  useRouter: () => ({ navigate: jest.fn() }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 12, right: 12 }),
}));
jest.mock("@eight2five/ui/components/hstack", () => ({ HStack: "Row" }));
jest.mock("@eight2five/ui/components/text", () => ({ Text: "Text" }));
jest.mock("@eight2five/ui/components/pressable", () => ({
  Pressable: "Pressable",
}));
jest.mock("@eight2five/ui/theme", () => ({
  eight2FiveFonts: {},
  useEight2FiveTheme: () => ({}),
}));
jest.mock("lucide-react-native", () => ({
  Folder: "Folder",
  CircleUserRound: "Performer",
  Menu: "Menu",
  ChevronLeft: "Left",
  ChevronRight: "Right",
  BluetoothConnected: "Connected",
  BluetoothOff: "Disconnected",
  BluetoothSearching: "Connecting",
  Radio: "Live",
  RadioTower: "Paused",
  RefreshCw: "Refresh",
}));
const props = {
  compact: false,
  drillsEnabled: true,
  performer: "T12",
  canSelectPerformer: true,
  connection: "connected" as const,
  paused: false,
  mock: false,
  onFolder: jest.fn(),
  onPerformer: jest.fn(),
  onConnection: jest.fn(),
  onToggle: jest.fn(),
  onRefresh: jest.fn(),
};
describe("field toolbar", () => {
  let view: TestRenderer.ReactTestRenderer;
  const buttons = (label: string) =>
    view.root.findAllByProps({ accessibilityLabel: label });
  const tap = (label: string) =>
    act(() => {
      buttons(label)[0].props.onPress();
    });
  beforeEach(() => {
    jest.clearAllMocks();
    act(() => {
      view = TestRenderer.create(<FieldToolbar {...props} />);
    });
  });
  afterEach(() => {
    act(() => view.unmount());
  });
  test("keeps navigation and a reverse chevron when collapsed", () => {
    tap("Collapse toolbar");
    expect(buttons("Navigation")).toHaveLength(1);
    expect(buttons("Select drill")).toHaveLength(0);
    expect(
      buttons("Expand toolbar")[0].findAll((n) => String(n.type) === "Left"),
    ).toHaveLength(1);
    tap("Expand toolbar");
    tap("Select performer T12");
    expect(props.onPerformer).toHaveBeenCalled();
  });
  test("refresh appears only while paused and connected", () => {
    expect(buttons("Refresh position")).toHaveLength(0);
    tap("Pause live position updates");
    expect(props.onToggle).toHaveBeenCalled();
    act(() => view.update(<FieldToolbar {...props} paused />));
    tap("Refresh position");
    expect(props.onRefresh).toHaveBeenCalled();
    tap("Resume live position updates");
    expect(props.onToggle).toHaveBeenCalledTimes(2);
    act(() =>
      view.update(<FieldToolbar {...props} connection="disconnected" />),
    );
    expect(buttons("Refresh position")).toHaveLength(0);
    expect(buttons("Pause live position updates")).toHaveLength(0);
    tap("Tag disconnected, open tag connection");
    expect(props.onConnection).toHaveBeenCalled();
  });
});
