import React from "react";
import {
  boundsForPoints,
  clampGridViewportToBounds,
  DEFAULT_GRID_VIEWPORT,
  fitGridBounds,
  normalizeGridViewport,
  type GridBounds,
  type GridPoint,
  type GridSize,
  type GridViewport,
  type PansGridNode,
} from "@eight2five/mobile/pans-manager";
import { useSharedValue } from "react-native-reanimated";

export function useMapCamera(bounds: GridBounds | undefined) {
  const [gridSize, setGridSize] = React.useState<GridSize>({
    width: 0,
    height: 0,
  });
  const [viewport, setViewportState] = React.useState(DEFAULT_GRID_VIEWPORT);
  const centerX = useSharedValue(DEFAULT_GRID_VIEWPORT.centerXMeters);
  const centerY = useSharedValue(DEFAULT_GRID_VIEWPORT.centerYMeters);
  const metersPerPixel = useSharedValue(DEFAULT_GRID_VIEWPORT.metersPerPixel);
  const camera = React.useMemo(
    () => ({ centerX, centerY, metersPerPixel }),
    [centerX, centerY, metersPerPixel],
  );
  const [follow, setFollowState] = React.useState(false);
  const followRef = React.useRef(false);
  const view = React.useRef({
    bounds,
    gridSize,
    viewport,
  });
  React.useLayoutEffect(() => {
    view.current = {
      bounds,
      gridSize,
      viewport,
    };
  }, [bounds, gridSize, viewport]);
  const followPosition = React.useCallback(
    (position: GridPoint) => {
      if (!followRef.current) return;
      const current = view.current;
      const next = clampGridViewportToBounds(
        {
          ...current.viewport,
          centerXMeters: position.xMeters,
          centerYMeters: position.yMeters,
        },
        current.gridSize,
        current.bounds,
      );
      camera.centerX.set(next.centerXMeters);
      camera.centerY.set(next.centerYMeters);
      // Rebuild paths before reaching the edge of their one-screen overscan.
      if (
        Math.abs(next.centerXMeters - current.viewport.centerXMeters) >
          (current.gridSize.width * next.metersPerPixel) / 2 ||
        Math.abs(next.centerYMeters - current.viewport.centerYMeters) >
          (current.gridSize.height * next.metersPerPixel) / 2
      )
        setViewportState(next);
    },
    [camera],
  );
  const setViewport = React.useCallback(
    (nextViewport: GridViewport) => {
      const next = normalizeGridViewport(nextViewport);
      centerX.set(next.centerXMeters);
      centerY.set(next.centerYMeters);
      metersPerPixel.set(next.metersPerPixel);
      setViewportState(next);
    },
    [centerX, centerY, metersPerPixel],
  );

  const fitNodes = React.useCallback(
    (items: PansGridNode[]) => {
      const points = items.map((node) =>
        node.livePosition ? node.livePosition.value : node.position,
      );
      setViewport(fitGridBounds(boundsForPoints(points), gridSize));
    },
    [gridSize, setViewport],
  );

  const setFollow = React.useCallback((value: boolean) => {
    followRef.current = value;
    setFollowState(value);
  }, []);

  const resetCamera = React.useCallback(
    () => setViewport(DEFAULT_GRID_VIEWPORT),
    [setViewport],
  );
  return {
    gridSize,
    setGridSize,
    viewport,
    camera,
    setViewport,
    fitNodes,
    resetCamera,
    follow,
    setFollow,
    followPosition,
  };
}
