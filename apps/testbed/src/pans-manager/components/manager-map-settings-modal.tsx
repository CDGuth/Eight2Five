import React from "react";
import { X } from "lucide-react-native";
import { Button, ButtonText } from "@eight2five/ui/components/button";
import { Heading } from "@eight2five/ui/components/heading";
import { Icon } from "@eight2five/ui/components/icon";
import {
  Modal,
  ModalBackdrop,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@eight2five/ui/components/modal";

import { Divider } from "@eight2five/ui/components/divider";
import {
  eight2FiveRadii,
  eight2FiveSpacing,
  useEight2FiveTheme,
} from "@eight2five/ui/theme";

import type { PansMapDataController } from "../manager-map-controller";

import {
  VisibilitySettingsSection,
  UnitsCoordinateSettingsSection,
  CameraSettingsSection,
} from "./map-settings/display";
import {
  TrackingSettingsSection,
  LiveDiagnosticsSettingsSection,
} from "./map-settings/tracking";
import { AnchorEditingSettingsSection } from "./map-settings/anchor-editing";
export {
  VisibilitySettingsSection,
  UnitsCoordinateSettingsSection,
  CameraSettingsSection,
  TrackingSettingsSection,
  LiveDiagnosticsSettingsSection,
  AnchorEditingSettingsSection,
};
export { getGridIntervalChoices } from "./map-settings/display";
export function ManagerMapSettingsModal({
  controller,
  isOpen,
  onClose,
}: {
  controller: PansMapDataController;
  isOpen: boolean;
  onClose(): void;
}) {
  const theme = useEight2FiveTheme();
  const trackingActive =
    controller.trackingStatus === "running" ||
    controller.trackingStatus === "starting" ||
    controller.trackingStatus === "stopping";

  return (
    <Modal
      testID="manager-map-settings-modal-root"
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      avoidKeyboard
    >
      <ModalBackdrop />
      <ModalContent
        testID="manager-map-settings-modal"
        className="shadow-none"
        style={{
          maxHeight: "92%",
          backgroundColor: theme.background,
          borderColor: theme.border,
          borderRadius: eight2FiveRadii.md,
        }}
      >
        <ModalHeader>
          <Heading size="lg" style={{ color: theme.text }}>
            Map settings
          </Heading>
          <ModalCloseButton accessibilityLabel="Close map settings">
            <Icon as={X} size="xl" style={{ color: theme.icon }} />
          </ModalCloseButton>
        </ModalHeader>
        <ModalBody
          scrollEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: eight2FiveSpacing.lg }}
        >
          <VisibilitySettingsSection
            networks={controller.networks}
            selectedNetworkIds={controller.selectedNetworkIds}
            visibility={controller.visibility}
            grid={controller.grid}
            selectAllNetworks={controller.selectAllNetworks}
            clearAllNetworks={controller.clearAllNetworks}
            setNetworkVisible={controller.setNetworkVisible}
            setVisibility={controller.setVisibility}
            setGrid={controller.setGrid}
          />
          <UnitsCoordinateSettingsSection
            mapUnits={controller.mapUnits}
            mapAreaMode={controller.mapAreaMode}
            grid={controller.grid}
            selectedAreaBounds={controller.selectedAreaBounds}
            setMapUnits={controller.setMapUnits}
            setMapAreaMode={controller.setMapAreaMode}
            setGrid={controller.setGrid}
          />
          <CameraSettingsSection
            fitVisible={controller.fitVisible}
            fitAnchors={controller.fitAnchors}
            resetCamera={controller.resetCamera}
          />
          <TrackingSettingsSection
            trackingSource={controller.trackingSource}
            trackingStatus={controller.trackingStatus}
            selectedDirectTagId={controller.selectedDirectTagId}
            trackableTags={controller.trackableTags}
            proxyMessage={controller.proxyMessage}
            follow={controller.follow}
            retainLastKnown={controller.retainLastKnown}
            editingEnabled={controller.editingEnabled}
            trackingDiagnostic={controller.trackingDiagnostic}
            setSelectedDirectTagId={controller.setSelectedDirectTagId}
            setFollow={controller.setFollow}
            setRetainLastKnown={controller.setRetainLastKnown}
            startDirectTracking={controller.startDirectTracking}
            stopTracking={controller.stopTracking}
            clearLastKnown={controller.clearLastKnown}
          />
          {controller.trackingCounters ? (
            <LiveDiagnosticsSettingsSection
              counters={controller.trackingCounters}
            />
          ) : null}
          {controller.editableAnchors.length ||
          controller.editingEnabled ||
          controller.pendingAnchorEdit ? (
            <AnchorEditingSettingsSection
              trackingActive={trackingActive}
              editingEnabled={controller.editingEnabled}
              selectedAnchorId={controller.selectedAnchorId}
              editableAnchors={controller.editableAnchors}
              pending={controller.pendingAnchorEdit}
              editResult={controller.editResult}
              mapUnits={controller.mapUnits}
              setEditingEnabled={controller.setEditingEnabled}
              setSelectedAnchorId={controller.setSelectedAnchorId}
              savePendingAnchorEdit={controller.savePendingAnchorEdit}
              cancelPendingAnchorEdit={controller.cancelPendingAnchorEdit}
              onClose={onClose}
            />
          ) : null}
        </ModalBody>
        <Divider style={{ backgroundColor: theme.border }} />
        <ModalFooter className="pt-4">
          <Button variant="ghost" onPress={onClose}>
            <ButtonText>Close</ButtonText>
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
