import React from "react";
import Svg, {
  G,
  Polygon,
  Defs,
  RadialGradient,
  Stop,
  Mask,
  Ellipse,
  Line,
} from "react-native-svg";
import { useEight2FiveTheme } from "@eight2five/ui/theme";
import {
  calculateFieldGuidance,
  fieldPointToDrillGridPoint,
  type FieldPoint,
} from "@eight2five/mobile/field";
import type { FieldPerspective } from "@eight2five/mobile/settings";
import type { FieldPresetId } from "@eight2five/drill-schema";
import { project, sweptArrow } from "./arrow-geometry";

function Grid({ x, y }: { x: number; y: number }) {
  const theme = useEight2FiveTheme();
  const stripe = (
    a: number,
    b: number,
    c: number,
    d: number,
    major: boolean,
    key: string,
  ) => {
    const [x1, y1] = project([a, b], -4.5),
      [x2, y2] = project([c, d], -4.5);
    return (
      <Line
        key={key}
        x1={x1}
        x2={x2}
        y1={y1}
        y2={y2}
        stroke={theme.text}
        strokeOpacity={major ? 0.18 : 0.085}
        strokeWidth={major ? 1.2 : 0.85}
      />
    );
  };
  return (
    <>
      <Defs>
        <RadialGradient id="fade" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="28%" stopColor={theme.raw.white} />
          <Stop offset="100%" stopColor={theme.raw.white} stopOpacity={0} />
        </RadialGradient>
        <Mask
          id="grid-mask"
          maskUnits="userSpaceOnUse"
          x={-59}
          y={-43}
          width={118}
          height={86}
        >
          <Ellipse cx={0} cy={0} rx={72} ry={46} fill="url(#fade)" />
        </Mask>
      </Defs>
      <G mask="url(#grid-mask)">
        {Array.from({ length: 25 }, (_, k) => {
          const i = Math.round(x) + k - 12,
            j = Math.round(y) + k - 12;
          const a = (i - x) * 10,
            b = (j - y) * 10;
          return [
            stripe(a, -120, a, 120, i % 4 === 0, "x" + i),
            stripe(-120, b, 120, b, j % 4 === 0, "y" + j),
          ];
        })}
      </G>
    </>
  );
}
export function MovementArrow({
  current,
  target,
  perspective,
  preset,
  grid,
}: {
  current: FieldPoint;
  target: FieldPoint;
  perspective: FieldPerspective;
  preset: FieldPresetId;
  grid: boolean;
}) {
  const theme = useEight2FiveTheme();
  const arrow = sweptArrow(current, target, perspective);
  if (!arrow) return null;
  const { xLabel, yLabel } = calculateFieldGuidance(current, target, preset);
  const { xSteps, ySteps } = fieldPointToDrillGridPoint(current, preset);
  const sign = perspective === "performer" ? 1 : -1;
  return (
    <Svg
      width="100%"
      height={86}
      viewBox="-59 -43 118 86"
      accessible
      accessibilityLabel={[xLabel, yLabel].join(", ")}
    >
      {grid && <Grid x={-sign * xSteps} y={sign * ySteps} />}
      <G scale={1.25}>
        {arrow.sides.map((side, i) => (
          <G key={i}>
            <Polygon points={side.points.join(" ")} fill={theme.accent} />
            <Polygon
              points={side.points.join(" ")}
              fill={theme.raw.black}
              opacity={side.shade}
            />
          </G>
        ))}
        <Polygon
          points={arrow.top.join(" ")}
          fill={theme.accent}
          stroke={theme.accent}
          strokeWidth={1}
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}
