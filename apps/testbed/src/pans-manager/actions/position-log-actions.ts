import React from "react";

import { usePansActions } from "../manager-context";

export function usePositionLogActions() {
  const actions = usePansActions();
  return React.useMemo(
    () => ({
      startLog: actions.startPositionLog,
      ingestSample: actions.ingestPositionSample,
      getCounters: actions.getPositionLogCounters,
      stopLog: actions.stopPositionLog,
      listLogs: actions.listPositionLogs,
      listSamples: actions.listPositionSamples,
      exportLog: actions.exportPositionLog,
    }),
    [actions],
  );
}
