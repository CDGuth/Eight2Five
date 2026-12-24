import React from "react";
import { View } from "react-native";
import { BluetoothOff, Check, LocateFixed } from "lucide-react-native";
import type {
  FieldLivePositionState,
  FieldPoint,
} from "@eight2five/mobile/field";
import type { FieldPresetId } from "@eight2five/drill-schema";
import type { AppSettings } from "@eight2five/mobile/settings";
import { Pressable } from "@eight2five/ui/components/pressable";
import { Text } from "@eight2five/ui/components/text";
import { eight2FiveFonts, useEight2FiveTheme } from "@eight2five/ui/theme";
import {
  getLiveCoordinateLines,
  getTargetDistancePresentation,
} from "./live-position-hud-state";
import { CoordinateLinesView } from "./coordinate-lines-view";
import { FieldSurface } from "./field-surface";
import { MovementArrow } from "./movement-arrow";

export function LivePositionHud({
  live,
  target,
  fieldPreset,
  settings,
  onOpenTagConnection,
  connected,
}: {
  live: FieldLivePositionState;
  target?: FieldPoint;
  fieldPreset: FieldPresetId;
  settings: AppSettings;
  onOpenTagConnection: () => void;
  connected: boolean;
}) {
  const theme = useEight2FiveTheme();
  const coords = getLiveCoordinateLines(
    live,
    fieldPreset,
    settings.coordinateRoundingSteps,
  );
  const distance = getTargetDistancePresentation({
    live,
    target,
    greenThresholdSteps: settings.distanceGreenThresholdSteps,
    yellowThresholdSteps: settings.distanceYellowThresholdSteps,
    roundingSteps: settings.coordinateRoundingSteps,
  });
  const [number, unit] = distance.value.split(" ");
  const waiting =
    live.connectionState === "connecting" ||
    live.connectionState === "reconnecting";
  return (
    <FieldSurface style={{ height: 96 }} testID="live-position-hud">
      {!connected ? (
        <Pressable
          className="flex-row items-center flex-1"
          accessibilityRole="button"
          accessibilityLabel="Connect tag"
          onPress={onOpenTagConnection}
        >
          <View className="items-center" style={{ width: "32%" }}>
            <BluetoothOff size={39} color={theme.textMuted} />
          </View>
          <View className="flex-1">
            <Text
              style={{
                fontFamily: eight2FiveFonts.utilitySemibold,
                fontSize: 19,
                color: theme.text,
              }}
            >
              {waiting ? "Connecting to tag" : "Tag disconnected"}
            </Text>
            <Text style={{ color: theme.textMuted }}>Connect tag</Text>
          </View>
        </Pressable>
      ) : (
        <View className="flex-row items-center flex-1">
          <View
            className="items-center justify-center"
            style={{ width: "32%" }}
          >
            {coords && target && live.position ? (
              number === "0" ? (
                <Check size={38} color={theme.success} />
              ) : (
                <MovementArrow
                  current={live.position}
                  target={target}
                  perspective={settings.fieldPerspective}
                  preset={fieldPreset}
                  grid={settings.showDirectionGrid}
                />
              )
            ) : (
              <LocateFixed size={32} color={theme.textMuted} />
            )}
          </View>
          <View className="flex-1" style={{ gap: 3, paddingRight: 12 }}>
            {target && coords ? (
              <View className="flex-row items-baseline" style={{ gap: 5 }}>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                  style={{
                    color: theme.text,
                    fontSize: 28,
                    lineHeight: 35,
                    fontFamily: eight2FiveFonts.styleSemibold,
                  }}
                >
                  {number}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 15 }}>
                  {unit}
                </Text>
              </View>
            ) : (
              <Text
                style={{
                  color: theme.text,
                  fontSize: 18,
                  fontFamily: eight2FiveFonts.utilitySemibold,
                }}
              >
                {coords
                  ? "Current position"
                  : live.isStale
                    ? "Position outdated"
                    : "Waiting for position"}
              </Text>
            )}
            {coords && (
              <CoordinateLinesView
                coordinate={coords}
                color={theme.textMuted}
                mutedColor={theme.textMuted}
                maxLinesPerAxis={1}
                fontSize={14}
                lineHeight={17}
              />
            )}
          </View>
        </View>
      )}
    </FieldSurface>
  );
}
