import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import Svg, { Path } from "react-native-svg";
import { Minus, Plus } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { Pressable } from "@eight2five/ui/components/pressable";
import { Text } from "@eight2five/ui/components/text";
import { eight2FiveFonts, useEight2FiveTheme } from "@eight2five/ui/theme";
import {
  RULER_PITCH as pitch,
  rulerPosition,
  rulerSpan,
  rulerTicks,
} from "./ruler-geometry";

function haptic() {
  void Haptics.selectionAsync().catch(() => undefined);
}

function Graduations({
  index,
  count,
  vertical,
}: {
  index: number;
  count: number;
  vertical: boolean;
}) {
  const theme = useEight2FiveTheme();
  const width = vertical ? 54 : pitch,
    height = vertical ? pitch : 48;
  const path = rulerTicks(index, count, vertical)
    .map((offset) => {
      const a = pitch / 2 + offset;
      const length = offset === 0 ? 9 : 4;
      return vertical
        ? `M2 ${a}h${length} M${width - 2} ${a}h-${length}`
        : `M${a} 2v${length} M${a} ${height - 2}v-${length}`;
    })
    .join(" ");
  return (
    <Svg
      style={{ position: "absolute" }}
      width={width}
      height={height}
      pointerEvents="none"
    >
      <Path d={path} stroke={theme.textMuted} strokeWidth={1.2} />
    </Svg>
  );
}

interface Props {
  labels: readonly string[];
  selectedIndex: number;
  term: string;
  vertical: boolean;
  available: number;
  onSelect: (index: number) => void;
}

export function SetRuler({
  labels,
  selectedIndex,
  term,
  vertical,
  available,
  onSelect,
}: Props) {
  const theme = useEight2FiveTheme();
  // A null timeout keeps the ruler open while a finger owns the gesture.
  const [session, setSession] = React.useState<{ delay: number | null }>();
  const open = session !== undefined;
  React.useEffect(() => {
    if (!session || session.delay === null) return;
    const timer = setTimeout(() => setSession(undefined), session.delay);
    return () => clearTimeout(timer);
  }, [session]);
  const count = labels.length;
  const selected = Math.max(0, selectedIndex);
  const pos = useSharedValue(selected);
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);
  const span = rulerSpan(available);
  // Render only labels reachable within a full-screen swipe plus the
  // visible half of the ruler. Long shows can contain hundreds of sets.
  const { width, height } = useWindowDimensions();
  const radius =
    Math.ceil(((vertical ? height : width) + span / 2) / pitch) + 1;
  const first = Math.max(0, selected - radius);
  const last = Math.min(count - 1, selected + radius);
  const slice = labels.slice(first, last + 1);
  const skipped = vertical ? count - 1 - last : first;
  React.useEffect(() => {
    if (!dragging.get()) pos.set(withTiming(selected, { duration: 145 }));
  }, [selected, dragging, pos]);
  const closeSoon = React.useCallback(
    (delay: number) => setSession({ delay }),
    [],
  );
  const begin = React.useCallback(() => setSession({ delay: null }), []);
  const choose = React.useCallback(
    (index: number) => {
      if (index < 0 || index >= count) return;
      pos.set(withTiming(index, { duration: 145 }));
      if (index !== selectedIndex) {
        haptic();
        onSelect(index);
      }
      if (open) closeSoon(420);
    },
    [open, closeSoon, count, onSelect, pos, selectedIndex],
  );
  const pan = Gesture.Pan()
    .withTestId("set-ruler-pan")
    .enabled(count > 1)
    .minDistance(5)
    .onStart(() => {
      dragging.set(true);
      start.set(pos.value);
      scheduleOnRN(begin);
    })
    .onUpdate((event) => {
      const next = rulerPosition(
        start.value,
        vertical ? event.translationY : event.translationX,
        count,
        vertical,
      );
      if (Math.round(next) !== Math.round(pos.value)) scheduleOnRN(haptic);
      pos.set(next);
    })
    .onFinalize((_, success) => {
      if (!dragging.value) return;
      dragging.set(false);
      const index = success ? Math.round(pos.value) : selected;
      pos.set(withTiming(index, { duration: 145 }));
      if (index !== selected) scheduleOnRN(onSelect, index);
      scheduleOnRN(closeSoon, 460);
    });
  const translate = useAnimatedStyle(() => {
    const offset = -(vertical ? count - 1 - pos.value : pos.value) * pitch;
    return {
      transform: vertical ? [{ translateY: offset }] : [{ translateX: offset }],
    };
  });
  // Both tracks have the same origin relative to the fixed selection.
  // Only the lower track paints ticks. The opaque lens masks them as it scrolls.
  const track = (lens: boolean) => {
    const cross = lens ? (vertical ? 64 : 60) : vertical ? 54 : 48;
    const length = slice.length * pitch;
    const origin =
      skipped * pitch + ((lens ? (vertical ? 60 : 64) : span) - pitch) / 2;
    return (
      <Animated.View
        style={[
          {
            position: "absolute",
            flexDirection: vertical ? "column" : "row",
            backgroundColor: lens ? undefined : theme.surfaceRaised,
            borderRadius: 16,
            overflow: "hidden",
          },
          vertical
            ? { top: origin, width: cross, height: length }
            : { left: origin, height: cross, width: length },
          translate,
        ]}
      >
        {slice.map((_, i) => {
          const index = vertical ? last - i : first + i;
          const label = labels[index];
          const content = (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              style={{
                width: 44,
                textAlign: "center",
                fontFamily: eight2FiveFonts.utilitySemibold,
                fontSize: lens ? 21 : 16,
                lineHeight: lens ? 24 : 20,
                color: lens ? theme.raw.white : theme.text,
              }}
            >
              {label}
            </Text>
          );
          const size = {
            width: vertical ? cross : pitch,
            height: vertical ? pitch : cross,
          };
          return lens ? (
            <View
              key={index}
              className="items-center justify-center"
              style={{ ...size, paddingTop: 14 }}
            >
              {content}
            </View>
          ) : (
            <Pressable
              key={index}
              accessibilityLabel={term + " " + label}
              accessibilityRole="button"
              accessible={
                index !== selected &&
                Math.abs(index - selected) <= Math.floor(span / pitch / 2)
              }
              onPressIn={begin}
              onPressOut={() => {
                if (!dragging.get()) closeSoon(1500);
              }}
              onPress={() => choose(index)}
              className="items-center justify-center"
              style={size}
            >
              <Graduations index={index} count={count} vertical={vertical} />
              {content}
            </Pressable>
          );
        })}
      </Animated.View>
    );
  };
  const step = (delta: number) => {
    const Icon = delta > 0 ? Plus : Minus;
    const target = selectedIndex + delta;
    const disabled = target < 0 || target >= count;
    return (
      <Pressable
        accessibilityLabel={
          (delta > 0 ? "Next " : "Previous ") + term.toLowerCase()
        }
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        onPress={() => {
          if (!disabled) choose(target);
        }}
        className="items-center justify-center"
        style={{
          backgroundColor: theme.surfaceRaised,
          borderRadius: 14,
          ...(vertical ? { width: 58, height: 48 } : { width: 44, height: 48 }),
        }}
      >
        <Icon size={20} color={disabled ? theme.textSubtle : theme.text} />
      </Pressable>
    );
  };
  const size = vertical
    ? { width: 64, height: open ? Math.max(60, span) : 150 }
    : { height: 60, width: open ? Math.max(64, span) : 144 };
  return (
    <GestureDetector gesture={pan}>
      <View
        collapsable={false}
        style={size}
        className="items-center justify-center"
        testID="set-ruler"
      >
        {open ? (
          <View
            style={{
              borderRadius: 16,
              overflow: "hidden",
              ...(vertical
                ? { width: 54, height: span }
                : { height: 48, width: span }),
            }}
          >
            {track(false)}
          </View>
        ) : (
          <View
            style={{
              position: "absolute",
              flexDirection: vertical ? "column" : "row",
              gap: vertical ? 54 : 56,
            }}
          >
            {step(vertical ? 1 : -1)}
            {step(vertical ? -1 : 1)}
          </View>
        )}
        <Pressable
          testID="set-ruler-selection"
          accessibilityRole="adjustable"
          accessibilityLabel={term}
          accessibilityValue={{
            min: 1,
            max: count,
            now: selected + 1,
            text: labels[selected],
          }}
          accessibilityState={{ expanded: open }}
          accessibilityActions={[
            { name: "increment" },
            { name: "decrement" },
            { name: "activate" },
          ]}
          onAccessibilityAction={(event) => {
            const name = event.nativeEvent.actionName;
            if (name === "activate") {
              closeSoon(4000);
            } else choose(selected + (name === "increment" ? 1 : -1));
          }}
          onPress={() => {
            if (open) {
              setSession(undefined);
            } else {
              closeSoon(2400);
            }
          }}
          className="items-center justify-center"
          style={{
            position: "absolute",
            width: 64,
            height: 60,
            borderRadius: 17,
            overflow: "hidden",
            backgroundColor: theme.accent,
          }}
        >
          <View
            pointerEvents="none"
            style={{
              width: 64,
              height: 60,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {open ? (
              track(true)
            ) : (
              <Text
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  width: 50,
                  textAlign: "center",
                  paddingTop: 14,
                  color: theme.raw.white,
                  fontSize: 21,
                  lineHeight: 24,
                  fontFamily: eight2FiveFonts.utilitySemibold,
                }}
              >
                {labels[selectedIndex] ?? "–"}
              </Text>
            )}
            <Text
              style={{
                position: "absolute",
                top: 6,
                fontSize: 12,
                lineHeight: 15,
                backgroundColor: theme.accent,
                textAlign: "center",
                width: 64,
                color: theme.raw.white + "CC",
              }}
            >
              {term}
            </Text>
          </View>
        </Pressable>
      </View>
    </GestureDetector>
  );
}
