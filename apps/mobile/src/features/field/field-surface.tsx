import React from "react";
import { View, type ViewStyle } from "react-native";
import { useEight2FiveTheme } from "@eight2five/ui/theme";

export function FieldSurface({
  children,
  style,
  testID,
  accessibilityLabel,
}: React.PropsWithChildren<{
  style?: ViewStyle;
  testID?: string;
  accessibilityLabel?: string;
}>) {
  const theme = useEight2FiveTheme();
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          backgroundColor: theme.surfaceRaised,
          borderRadius: 24,
          borderCurve: "continuous",
          overflow: "hidden",
          boxShadow: `0 4px 16px ${theme.shadowStrong}`,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
