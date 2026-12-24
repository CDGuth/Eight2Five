import React from "react";
import { Circle } from "@shopify/react-native-skia";
import {
  withRepeat,
  withTiming,
  cancelAnimation,
  useSharedValue,
  useDerivedValue,
  type SharedValue,
} from "react-native-reanimated";

import type { FieldPoint } from "../types";
import {
  DRILL_MARKER_SIZE_METERS,
  type FieldRenderPalette,
} from "./field-render-tokens";

export function FieldPositionLayer({
  livePosition,
  pulse = false,
  palette,
}: {
  readonly livePosition: SharedValue<FieldPoint | null>;
  readonly pulse?: boolean;
  readonly palette: FieldRenderPalette;
}) {
  const cx = useDerivedValue(() => livePosition.value?.xMeters ?? -1_000_000);
  const cy = useDerivedValue(() => livePosition.value?.yMeters ?? -1_000_000);
  const radius = DRILL_MARKER_SIZE_METERS.transitionDiameter / 2;
  const liveOpacity = useDerivedValue(() =>
    livePosition.value === null ? 0 : 1,
  );
  const scale = useSharedValue(1.85);
  React.useEffect(() => {
    if (!pulse) return;
    scale.set(1.85);
    scale.set(withRepeat(withTiming(2.25, { duration: 1350 }), -1, true));
    return () => cancelAnimation(scale);
  }, [pulse, scale]);
  const halo = useDerivedValue(() => radius * scale.value);
  return (
    <>
      {pulse && (
        <Circle
          cx={cx}
          cy={cy}
          r={halo}
          color={palette.livePosition}
          opacity={0.22}
        />
      )}
      <Circle
        cx={cx}
        cy={cy}
        r={radius}
        color={palette.livePosition}
        opacity={liveOpacity}
      />
    </>
  );
}
