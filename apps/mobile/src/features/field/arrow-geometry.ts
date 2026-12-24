import type { FieldPoint } from "@eight2five/mobile/field";
import type { FieldPerspective } from "@eight2five/mobile/settings";

type Point = readonly [number, number];
const outline: Point[] = [
  [35, 0],
  [-27, 29],
  [-12, 0],
  [-27, -29],
];
const tilt = (35 * Math.PI) / 180;
const depth = 9;

export function project([x, y]: Point, height: number): Point {
  const scale = 270 / (270 - y * Math.cos(tilt) - height * Math.sin(tilt));
  return [x * scale, (y * Math.sin(tilt) - height * Math.cos(tilt)) * scale];
}

export function sweptArrow(
  current: FieldPoint,
  target: FieldPoint,
  perspective: FieldPerspective,
) {
  // Match the camera axes. Rotate on the field before projecting onto the screen.
  const sign = perspective === "performer" ? 1 : -1;
  const dx = (current.xMeters - target.xMeters) * sign;
  const dy = (target.yMeters - current.yMeters) * sign;
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance < 1e-6) return null;
  const shape = outline.map(
    ([x, y]): Point => [
      (x * dx - y * dy) / distance,
      (x * dy + y * dx) / distance,
    ],
  );
  const top = shape.map((p) => project(p, depth / 2)),
    base = shape.map((p) => project(p, -depth / 2));
  // Cull rear faces and paint the farther wing first at the concave notch.
  const sides = shape
    .flatMap(([x, y], i) => {
      const j = (i + 1) % shape.length;
      const [u, v] = shape[j];
      const length = Math.hypot(u - x, v - y);
      const nx = (v - y) / length,
        ny = (x - u) / length;
      const facing = -nx * x + ny * (270 * Math.cos(tilt) - y);
      if (facing <= 0) return [];
      const light = (1 - 0.82 * nx + 0.45 * ny) / 2;
      return [
        {
          points: [top[i], top[j], base[j], base[i]],
          shade: 0.55 - 0.35 * light,
          z: (i < 2 ? 1 : -1) * dx,
        },
      ];
    })
    .sort((a, b) => a.z - b.z);
  return { top, sides };
}
