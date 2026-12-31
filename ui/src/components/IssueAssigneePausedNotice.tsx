import type { Agent } from "@paperclipai/shared";
import { PauseCircle } from "lucide-react";
import { Link } from "@/lib/router";
import { agentUrl } from "@/lib/utils";
import { InlineBanner } from "./InlineBanner";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

function isTerminalIssueDisposition(issueStatus: string | undefined): boolean {
  return issueStatus === "done" || issueStatus === "cancelled";
}

export function IssueAssigneePausedNotice({
  agent,
  issueStatus,
  onResume,
  resuming,
}: {
  agent: Agent | null;
  issueStatus: string | undefined;
  onResume?: () => Promise<void> | void;
  resuming?: boolean;
}) {
  if (!agent || agent.status !== "paused" || isTerminalIssueDisposition(issueStatus)) return null;

  // Lifecycle setup is shown by the queued turn and its inline connection card.
  // Resume changes operator holds; it cannot complete verification.
  if (!agent.pauseReason && ["preparing", "verifying", "resuming"].includes(agent.lifecycleState ?? "")) return null;

  // A freshly created agent is stored as paused with pauseReason "setup" until
  // its setup finishes. That is not an operator pause, so say what is actually
  // happening and point at the real recovery path instead of "Resume agent".
  if (agent.pauseReason === "setup") {
    // Only computer preparation advances on its own (matches NewAgentSetup).
    // A "verifying" or parked draft waits for the user to finish the wizard.
    const stillPreparing = ["preparing", "pausing"].includes(agent.lifecycleState ?? "");
    return (
      <div data-testid="issue-assignee-paused-notice" className="mb-3">
        <InlineBanner
          tone="info"
          compact
          title={
            <>
              <span className="font-medium">{agent.name}</span>{t("loc.g21.paused.isBeingSetUp")}
            </>
          }
          actions={
            stillPreparing ? undefined : (
              <Button size="sm" variant="outline" asChild>
                <Link to={agentUrl(agent)} data-testid="issue-assignee-finish-setup">
                  {t("loc.g21.paused.finishSetup")}
                </Link>
              </Button>
            )
          }
        >
          {stillPreparing
            ? t("loc.g21.paused.computerBeingPrepared")
            : t("loc.g21.paused.setupNotFinished")}
        </InlineBanner>
      </div>
    );
  }

  const isBudgetPause = agent.pauseReason === "budget";
  const canResume = Boolean(onResume) && !isBudgetPause && agent.pauseReason !== "company_archived";

  const title = isBudgetPause ? (
    <>
      <span className="font-medium">{agent.name}</span>{t("loc.g21.paused.isPausedBudget")}
    </>
  ) : (
    <>
      <span className="font-medium">{agent.name}</span>{t("loc.g21.paused.isPaused")}
    </>
  );

  const body = isBudgetPause
    ? t("loc.g21.paused.budgetBody")
    : agent.pauseReason === "company_archived"
      ? t("loc.g21.paused.archivedBody")
      : agent.pauseReason === "import"
        ? t("loc.g21.paused.importBody")
        : t("loc.g21.paused.pausedBody");

  const actions = isBudgetPause ? (
    <Button size="sm" variant="outline" asChild>
      <Link to={`${agentUrl(agent)}/budgets`} data-testid="issue-assignee-paused-budget">
        {t("loc.g21.paused.reviewBudget")}
      </Link>
    </Button>
  ) : canResume ? (
    <Button
      size="sm"
      variant="outline"
      onClick={onResume}
      disabled={resuming}
      data-testid="issue-assignee-paused-resume"
    >
      {resuming ? t("loc.g21.paused.resuming") : t("loc.g21.paused.resumeAgent")}
    </Button>
  ) : undefined;

  return (
    <div data-testid="issue-assignee-paused-notice" className="mb-3">
      <InlineBanner
        tone="warning"
        icon={PauseCircle}
        compact
        title={title}
        actions={actions}
      >
        {body}
      </InlineBanner>
    </div>
  );
}
