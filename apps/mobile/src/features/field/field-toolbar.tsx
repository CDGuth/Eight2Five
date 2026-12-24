import React from "react";
import { Modal, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BluetoothConnected,
  BluetoothOff,
  BluetoothSearching,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Folder,
  Menu,
  Radio,
  RefreshCw,
  ListOrdered,
  Map,
  Settings,
  RadioTower,
  type LucideIcon,
} from "lucide-react-native";
import { HStack } from "@eight2five/ui/components/hstack";
import { Pressable } from "@eight2five/ui/components/pressable";
import { Text } from "@eight2five/ui/components/text";
import { eight2FiveFonts, useEight2FiveTheme } from "@eight2five/ui/theme";
import type { FieldConnectionState } from "@eight2five/mobile/field";
import { FieldSurface } from "./field-surface";

function Tool({
  icon: Icon,
  label,
  caption,
  onPress,
  color,
  disabled,
  compact,
  expanded,
  menuItem = false,
}: {
  icon: LucideIcon;
  label: string;
  caption?: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  compact?: boolean;
  expanded?: boolean;
  menuItem?: boolean;
}) {
  const theme = useEight2FiveTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      className="flex-row items-center justify-center"
      style={{
        height: 50,
        width: menuItem
          ? 162
          : caption
            ? compact
              ? 54
              : 68
            : compact
              ? 36
              : 44,
        gap: 5,
        paddingHorizontal: compact ? 1 : 3,
      }}
      onPress={onPress}
    >
      <Icon size={compact ? 18 : 21} color={color ?? theme.text} />
      {caption && (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.25}
          style={{
            maxWidth: menuItem ? 100 : compact ? 28 : 38,
            fontSize: 15,
            fontFamily: eight2FiveFonts.utilitySemibold,
            color: color ?? theme.text,
          }}
        >
          {caption}
        </Text>
      )}
    </Pressable>
  );
}
interface Props {
  compact: boolean;
  drillsEnabled: boolean;
  performer?: string;
  canSelectPerformer: boolean;
  connection: FieldConnectionState;
  paused: boolean;
  mock: boolean;
  onFolder: () => void;
  onPerformer: () => void;
  onConnection: () => void;
  onToggle: () => void;
  onRefresh: () => void;
}
export function FieldToolbar({
  compact,
  drillsEnabled,
  performer,
  canSelectPerformer,
  connection,
  paused,
  mock,
  onFolder,
  onPerformer,
  onConnection,
  onToggle,
  onRefresh,
}: Props) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [menu, setMenu] = React.useState(false);
  const theme = useEight2FiveTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const connected = connection === "connected";
  const connecting =
    connection === "connecting" || connection === "reconnecting";
  const active = connected || mock;
  const close = () => setMenu(false);
  return (
    <HStack className="items-center" style={{ gap: 7 }}>
      <FieldSurface style={{ flexDirection: "row", borderRadius: 18 }}>
        {!collapsed && (
          <>
            {drillsEnabled && (
              <>
                <Tool
                  icon={Folder}
                  label="Select drill"
                  compact={compact}
                  onPress={onFolder}
                />
                <Tool
                  icon={CircleUserRound}
                  label={`Select performer ${performer ?? ""}`}
                  caption={performer ?? "–"}
                  disabled={!canSelectPerformer}
                  compact={compact}
                  onPress={onPerformer}
                />
              </>
            )}
            {active && paused && (
              <Tool
                icon={RefreshCw}
                label="Refresh position"
                compact={compact}
                onPress={onRefresh}
              />
            )}
            {active && (
              <Tool
                icon={paused ? RadioTower : Radio}
                label={
                  paused
                    ? "Resume live position updates"
                    : "Pause live position updates"
                }
                caption={paused || compact ? undefined : mock ? "Mock" : "Live"}
                color={paused ? theme.textMuted : theme.accent}
                compact={compact}
                onPress={onToggle}
              />
            )}
            <Tool
              icon={
                connected
                  ? BluetoothConnected
                  : connecting
                    ? BluetoothSearching
                    : BluetoothOff
              }
              label={`Tag ${connection}, open tag connection`}
              color={
                connected
                  ? theme.success
                  : connecting
                    ? theme.accent
                    : theme.textMuted
              }
              compact={compact}
              onPress={onConnection}
            />
          </>
        )}
        <Tool
          icon={collapsed ? ChevronLeft : ChevronRight}
          label={collapsed ? "Expand toolbar" : "Collapse toolbar"}
          onPress={() => setCollapsed((v) => !v)}
          expanded={!collapsed}
          compact={compact}
          color={theme.textMuted}
        />
      </FieldSurface>
      <FieldSurface style={{ borderRadius: 18, width: compact ? 44 : 50 }}>
        <Tool
          icon={Menu}
          label="Navigation"
          onPress={() => setMenu(true)}
          expanded={menu}
        />
      </FieldSurface>
      <Modal
        visible={menu}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <View style={{ flex: 1 }} accessibilityViewIsModal>
          <Pressable
            accessibilityLabel="Close navigation"
            style={{ flex: 1, backgroundColor: theme.shadow }}
            onPress={close}
          />
          <FieldSurface
            style={{
              position: "absolute",
              top: insets.top + 12,
              right: insets.right + 12,
              width: 162,
              paddingVertical: 4,
              borderRadius: 18,
            }}
          >
            <Tool
              menuItem
              icon={Map}
              label="Field"
              caption="Field"
              onPress={close}
            />
            {drillsEnabled && (
              <Tool
                menuItem
                icon={ListOrdered}
                label="Drill"
                caption="Drill"
                onPress={() => {
                  close();
                  router.navigate("/(tabs)/drill");
                }}
              />
            )}
            <Tool
              menuItem
              icon={Settings}
              label="Settings"
              caption="Settings"
              onPress={() => {
                close();
                router.navigate("/(tabs)/settings");
              }}
            />
          </FieldSurface>
        </View>
      </Modal>
    </HStack>
  );
}
