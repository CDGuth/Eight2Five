import React from "react";
import { Button, ButtonText } from "@eight2five/ui/components/button";
import { Heading } from "@eight2five/ui/components/heading";
import { HStack } from "@eight2five/ui/components/hstack";

import { Text } from "@eight2five/ui/components/text";
import { VStack } from "@eight2five/ui/components/vstack";
import { eight2FiveSpacing, useEight2FiveTheme } from "@eight2five/ui/theme";

import { SwitchField } from "../manager-ui";

export function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const theme = useEight2FiveTheme();
  return (
    <VStack style={{ gap: eight2FiveSpacing.sm }}>
      <Heading size="md" style={{ color: theme.text }}>
        {title}
      </Heading>
      {children}
    </VStack>
  );
}

export function SwitchRow(props: React.ComponentProps<typeof SwitchField>) {
  return (
    <SwitchField
      {...props}
      testID={`map-switch-${props.label.toLowerCase().replaceAll(" ", "-")}`}
    />
  );
}

export function KeyValue({ label, value }: { label: string; value: string }) {
  const theme = useEight2FiveTheme();
  return (
    <HStack className="justify-between" style={{ gap: eight2FiveSpacing.sm }}>
      <Text size="sm" style={{ color: theme.textMuted }}>
        {label}
      </Text>
      <Text selectable size="sm" style={{ color: theme.text }}>
        {value}
      </Text>
    </HStack>
  );
}

export function MapButton({
  label,
  variant = "default",
  ...props
}: Omit<React.ComponentProps<typeof Button>, "children"> & {
  label: string;
}) {
  const theme = useEight2FiveTheme();
  const outline = variant === "outline";
  return (
    <Button
      {...props}
      variant={variant}
      size="sm"
      style={{
        backgroundColor: outline ? theme.surfaceRaised : theme.accent,
        borderColor: outline ? theme.border : theme.accent,
      }}
    >
      <ButtonText
        numberOfLines={1}
        style={{
          color: outline ? theme.text : theme.raw.white,
          textAlign: "center",
        }}
      >
        {label}
      </ButtonText>
    </Button>
  );
}
