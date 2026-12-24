import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { SetRuler } from "../set-ruler";

jest.mock("@eight2five/ui/components/text", () => ({ Text: "Text" }));
jest.mock("@eight2five/ui/components/pressable", () => ({
  Pressable: "Pressable",
}));
jest.mock("@eight2five/ui/theme", () => ({
  eight2FiveFonts: {},
  useEight2FiveTheme: () => ({
    raw: { white: "white" },
    accent: "blue",
    surfaceRaised: "surface",
  }),
}));
jest.mock("lucide-react-native", () => ({ Minus: "Minus", Plus: "Plus" }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => undefined }));
jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) =>
    fn(...args),
}));
jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: { View: "Track" },
  useAnimatedStyle: (style: () => unknown) => style(),
  useSharedValue: (value: number) => {
    const ref = jest.requireActual("react").useRef({
      value,
      get() {
        return this.value;
      },
      set(v: number) {
        this.value = v;
      },
    });
    return ref.current;
  },
  withTiming: (value: number) => value,
}));
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: "GestureDetector",
  Gesture: {
    Pan: () => ({
      withTestId() {
        return this;
      },
      enabled() {
        return this;
      },
      minDistance() {
        return this;
      },
      onStart(start: unknown) {
        return Object.assign(this, { start });
      },
      onUpdate(move: unknown) {
        return Object.assign(this, { move });
      },
      onFinalize(end: unknown) {
        return Object.assign(this, { end });
      },
    }),
  },
}));
jest.mock("react-native-svg", () => ({
  __esModule: true,
  default: "Svg",
  Path: "Path",
}));

describe("set selection", () => {
  let view: TestRenderer.ReactTestRenderer;
  const select = jest.fn();
  const button = (label: string) =>
    view.root.findByProps({ accessibilityLabel: label });
  const expanded = () => button("Set").props.accessibilityState.expanded;
  const render = (vertical: boolean) => {
    act(() => {
      view = TestRenderer.create(
        <SetRuler
          labels={["1", "2", "2A", "3", "4"]}
          term="Set"
          vertical={vertical}
          selectedIndex={1}
          available={375}
          onSelect={select}
        />,
      );
    });
  };
  beforeEach(() => {
    jest.useFakeTimers();
    select.mockReset();
  });
  afterEach(() => {
    act(() => view.unmount());
    jest.useRealTimers();
  });
  test("step buttons never open the ruler, the center opens it and a label selects precisely", () => {
    render(false);
    act(() => button("Next set").props.onPress());
    expect(select).toHaveBeenCalledWith(2);
    expect(expanded()).toBe(false);
    act(() => button("Previous set").props.onPress());
    expect(select).toHaveBeenCalledWith(0);
    expect(expanded()).toBe(false);
    act(() => button("Set").props.onPress());
    expect(expanded()).toBe(true);
    expect(
      button("Set").findAll((node) => String(node.type) === "Svg"),
    ).toHaveLength(0);
    act(() => button("Set 2A").props.onPress());
    expect(select).toHaveBeenLastCalledWith(2);
    act(() => jest.advanceTimersByTime(500));
    expect(expanded()).toBe(false);
  });
  test.each([false, true])(
    "drag previews without writing until release, vertical %s",
    (vertical) => {
      render(vertical);
      const gesture = view.root.findByProps({ testID: "set-ruler" }).parent!
        .props.gesture;
      act(() => gesture.start());
      expect(expanded()).toBe(true);
      act(() =>
        gesture.move({
          translationX: vertical ? 0 : -100,
          translationY: vertical ? 100 : 0,
        }),
      );
      expect(select).not.toHaveBeenCalled();
      act(() => gesture.end({}, true));
      expect(select).toHaveBeenCalledWith(3);
      act(() => jest.advanceTimersByTime(500));
      expect(expanded()).toBe(false);
    },
  );
});
