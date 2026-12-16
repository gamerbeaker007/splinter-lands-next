"use client";

import DecPowerRow from "@/components/land-manager/production/dec-actions/DecPowerRow";
import FixGrainDeficitDialog from "@/components/land-manager/worksites/FixGrainDeficitDialog";
import {
  PageLoadError,
  PageLoadErrors,
} from "@/components/land-manager/shared/PageLoadErrors";
import {
  bulkBusyKey,
  useBulkWorksiteAction,
} from "@/hooks/useBulkWorksiteAction";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import { deriveDecStatus } from "@/lib/frontend/landManagerAlerts";
import { actionButtonLabel } from "@/lib/shared/actionPhase";
import { useState } from "react";
import { useLandManagerAlerts } from "./LandManagerAlertsProvider";
import LandManagerAlertsView from "./LandManagerAlertsView";

/**
 * Data container for the Alerts page.
 *
 * The alert data comes from LandManagerAlertsProvider (shared with the tab
 * title); this container owns the worksite broadcast, the Fix grain deficit
 * dialog and the Stake / Unstake DEC plan dialogs. Keeping the broadcasts here
 * is what lets the view render from props alone: `splBroadcast` imports a server action, and through it Prisma, which
 * cannot be bundled for the browser.
 */
export default function AlertsPage() {
  const { auth, config, triggerRefresh } = useLandManagerContext();
  const { loading, input, alerts, counts, loadErrors } = useLandManagerAlerts();

  const action = useBulkWorksiteAction();
  const [fixOpen, setFixOpen] = useState(false);
  const [stakeBusy, setStakeBusy] = useState(false);
  const [unstakeBusy, setUnstakeBusy] = useState(false);
  const dec = deriveDecStatus(input.stakedDEC);

  const username = auth.username ?? "";
  const { feedPlan, fixTargets } = input.worksiteAlerts;
  const shortOnGrain = feedPlan.shortOnGrain;
  const feeding = action.busyKey === bulkBusyKey.feed;

  async function handleFeedWorkers() {
    const res = await action.feedWorkers(
      username,
      feedPlan.feedable.map((c) => ({
        regionUid: c.regionUid,
        deedUid: c.deed.deed_uid,
        projectId: c.projectId,
      }))
    );
    if (res.success) triggerRefresh();
  }

  return (
    <PageLoadErrors>
      {loadErrors.map((error) => (
        <PageLoadError key={error} error={error} />
      ))}
      <LandManagerAlertsView
        loading={loading}
        input={input}
        alerts={alerts}
        counts={counts}
        dataIncomplete={loadErrors.length > 0}
        worksiteBusy={action.busy}
        worksiteBusyLabel={
          feeding
            ? (actionButtonLabel(action.phase, action.progress) ?? "Feeding…")
            : null
        }
        worksiteError={action.error}
        onFeedWorkers={handleFeedWorkers}
        onFixGrainDeficit={() => setFixOpen(true)}
        renderDecAction={(direction) => (
          <DecPowerRow
            username={username}
            direction={direction}
            availableTotal={direction === "up" ? dec.shortfall : dec.excess}
            anyBusy={stakeBusy || unstakeBusy || action.busy}
            onBusyChange={direction === "up" ? setStakeBusy : setUnstakeBusy}
            onSuccess={triggerRefresh}
            alertAction
          />
        )}
      />

      {fixOpen && (
        <FixGrainDeficitDialog
          open={fixOpen}
          username={username}
          strategies={config.make_harvestable_strategies}
          targets={fixTargets}
          subject={`${shortOnGrain.length} worksite${shortOnGrain.length === 1 ? "" : "s"}`}
          plotLabels={shortOnGrain.map((c) => c.plotLabel)}
          onClose={() => setFixOpen(false)}
          onSuccess={() => {
            setFixOpen(false);
            triggerRefresh();
          }}
        />
      )}
    </PageLoadErrors>
  );
}
