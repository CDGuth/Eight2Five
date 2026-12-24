import React from "react";
import { View } from "react-native";
import {
  useSafeAreaInsets,
  type EdgeInsets,
} from "react-native-safe-area-context";

interface ScreenSize {
  width: number;
  height: number;
  landscape: boolean;
}
export function getFieldOverlayMetrics({
  width,
  height,
  landscape,
  insets,
}: ScreenSize & { insets: EdgeInsets }) {
  const pad = 12;
  const left = insets.left + pad,
    right = insets.right + pad,
    top = insets.top + pad,
    bottom = insets.bottom + pad;
  const w = width - left - right,
    h = height - top - bottom;
  const compact = w < (landscape ? 700 : 346);
  const toolbarWidth = compact ? 285 : 345;
  const hudWidth = landscape ? Math.min(420, w - toolbarWidth - 10) : w;
  const liveWidth = landscape ? Math.min(366, w - 76) : w;
  const rulerSpace = landscape ? h - 62 : w;
  return {
    left,
    right,
    top,
    bottom,
    compact,
    hudWidth,
    liveWidth,
    rulerSpace,
    hudListMaxHeight: Math.min(360, Math.max(0, h - (landscape ? 80 : 142))),
    stickyBottomInset: bottom + (landscape ? 109 : 181),
  };
}
type Metrics = ReturnType<typeof getFieldOverlayMetrics>;
interface Props extends ScreenSize {
  field: (metrics: Metrics) => React.ReactNode;
  hud?: (metrics: Metrics) => React.ReactNode;
  toolbar: (metrics: Metrics) => React.ReactNode;
  live: React.ReactNode;
  ruler?: (available: number) => React.ReactNode;
}
export function FieldOverlayLayout({
  width,
  height,
  landscape,
  field,
  hud,
  toolbar,
  live,
  ruler,
}: Props) {
  const insets = useSafeAreaInsets();
  const m = getFieldOverlayMetrics({ width, height, landscape, insets });
  const { left, right, top, bottom } = m;
  return (
    <View
      style={{ flex: 1 }}
      testID={landscape ? "field-layout-landscape" : "field-layout-portrait"}
    >
      {field(m)}
      <View
        pointerEvents="box-none"
        style={{ position: "absolute", left, bottom, width: m.liveWidth }}
      >
        {live}
      </View>
      {ruler && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            bottom: landscape ? bottom : bottom + 108,
            right,
            alignItems: "center",
            justifyContent: "center",
            ...(landscape
              ? { width: 64, height: m.rulerSpace }
              : { left, height: 60 }),
          }}
        >
          {ruler(m.rulerSpace)}
        </View>
      )}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          right,
          top: top + (landscape || !hud ? 0 : 88),
        }}
      >
        {toolbar(m)}
      </View>
      {hud && (
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top, left, width: m.hudWidth }}
        >
          {hud(m)}
        </View>
      )}
    </View>
  );
}
