import { describeError } from "../api/errors";
import { t } from "@/i18n";
import type { IssueRelationIssueSummary, TaskInterruptionPresentation } from "@paperclipai/shared";
import { AlertCircle } from "lucide-react";
import { Link } from "@/lib/router";
import { createIssueDetailPath } from "../lib/issueDetailBreadcrumb";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";
import { useSecondTick } from "../hooks/useSecondTick";
import { TaskProjectAccessNotice } from "./TaskProjectAccessNotice";
import { InlineBanner } from "./InlineBanner";
import { ProviderFailureNotice } from "./ProviderFailureNotice";
import { LockedIssueChip, isLockedIssueStub } from "./LockedIssueChip";
import { PreviousServerStopConfirmation } from "./WorkspaceExportRecovery";
import { issuesApi } from "../api/issues";

const recoveryStepText: Record<NonNullable<TaskInterruptionPresentation["recoveryStep"]>, string> = {
  get checking_previous_run() { return t("loc.g16.executionBlocker.recoveryChecking"); },
  saving_previous_files: t("loc.g16.executionBlocker.recoverySaving"),
  get finishing_recovery() { return t("loc.g16.executionBlocker.recoveryFinishing"); },
};

/** A budget hard stop holds saved work. Only a task that already ran has an
 * attempt to report; a task refused before its first run just waits. */
function budgetWaitText(presentation: TaskInterruptionPresentation) {
  const wait = t("loc.g16.executionBlocker.budgetWait");
  return presentation.observedRunId || presentation.sourceRunIds.length
    ? t("loc.g16.executionBlocker.budgetWaitAfterAttempt", { wait })
    : t("loc.g16.executionBlocker.budgetWaitNotStarted", { wait });
}
const isBudgetWait = (presentation: TaskInterruptionPresentation | null | undefined) =>
  presentation?.state === "waiting_for_user" && presentation.userAction === "budget";

const blockerAction: Record<string, string> = {
  get blocked() { return t("loc.g16.executionBlocker.blockerBlocked"); },
  cancelled: t("loc.g16.executionBlocker.blockerCancelled"),
  get done() { return t("loc.g16.executionBlocker.blockerDone"); },
};

function signInGuidanceText(preconfiguredHome: boolean | undefined, canRetry: boolean): string {
  if (preconfiguredHome) {
    return canRetry
      ? t("loc.g16.executionBlocker.signInPreconfiguredRetry")
      : t("loc.g16.executionBlocker.signInPreconfigured");
  }
  return canRetry
    ? t("loc.g16.executionBlocker.signInRetry")
    : t("loc.g16.executionBlocker.signInContinue");
}

function SignInActionButton({ preconfiguredHome, agentConfigHref }: { preconfiguredHome?: boolean; agentConfigHref?: string }) {
  if (preconfiguredHome) {
    return agentConfigHref
      ? <Button variant="outline" size="sm" asChild><Link to={agentConfigHref}>{t("loc.g16.executionBlocker.agentConfiguration")}</Link></Button>
      : null;
  }
  return <Button variant="outline" size="sm" asChild><Link to="/apps">{t("loc.g16.executionBlocker.signInToAiAccount")}</Link></Button>;
}

function deriveAgentSkillsHref(agentConfigHref: string | undefined): string | undefined {
  if (!agentConfigHref) return undefined;
  const match = agentConfigHref.match(/^((?:\/[^/?#]+)?\/agents\/[^/?#]+)(?:\/[^/?#]+)?(\?.*)?$/);
  if (match) return `${match[1]}/skills${match[2] ?? ""}`;
  return agentConfigHref.includes("?") ? `${agentConfigHref}&tab=skills` : `${agentConfigHref}?tab=skills`;
}

/** One ordinary interruption surface. Technical records remain in diagnostics. */
export function ExecutionBlockerNotice({ presentation, canRetry, onRetry, optimistic, takingLonger, error, className, issueId, companyId, agentName, agentConfigHref, preconfiguredHome, projectName, blockers }: {
  presentation: TaskInterruptionPresentation | null | undefined;
  companyId?: string;
  blockers?: IssueRelationIssueSummary[];
  canRetry: boolean;
  onRetry: () => void;
  optimistic?: boolean;
  takingLonger?: boolean;
  error?: Error | null;
  className?: string;
  issueId?: string;
  agentName?: string;
  agentConfigHref?: string;
  preconfiguredHome?: boolean;
  projectName?: string;
}) {
  useSecondTick(presentation?.state === "retry_scheduled");
  if (presentation?.projectAccess && !optimistic && !takingLonger) return <TaskProjectAccessNotice
    access={presentation.projectAccess} issueId={issueId} agentName={agentName} projectName={projectName}
    canRetry={canRetry && presentation.canRetry} onRetry={onRetry} error={error} className={className} />;
  if (error && !optimistic && !takingLonger) return <div role="alert" className={cn("flex items-center justify-between gap-2 text-sm text-destructive", className)}><span>{describeError(error).body}</span>{canRetry && <Button variant="outline" size="sm" onClick={onRetry} data-testid="task-execution-retry">{t("loc.g16.executionBlocker.retry")}</Button>}</div>;
  if (takingLonger) return <div role="status" className={cn("flex items-center justify-between gap-2 text-sm text-muted-foreground", className)}><span>{t("loc.g16.executionBlocker.takingLonger")}</span>{canRetry && <Button variant="outline" size="sm" onClick={onRetry} data-testid="task-execution-retry">{t("loc.g16.executionBlocker.retry")}</Button>}</div>;
  const step = !optimistic && presentation?.responsibility === "system" && presentation.recoveryStep
    && ["working", "retry_scheduled"].includes(presentation.state) ? recoveryStepText[presentation.recoveryStep] : null;
  const seconds = Math.max(0, Math.ceil((Date.parse(presentation?.nextRetryAt ?? "") - Date.now()) / 1000));
  const retryIn = t("loc.g16.executionBlocker.retryIn", {
    time: seconds > 60
      ? t("loc.g16.executionBlocker.minutesShort", { count: Math.ceil(seconds / 60) })
      : t("loc.g16.executionBlocker.secondsShort", { count: seconds }),
  });
  if (!optimistic && presentation?.state === "waiting_for_user" && presentation.userAction === "question") return null;
  if (!optimistic && !presentation?.retryWait && presentation?.configurationLimitFailure && presentation.state === "failed") {
    const skillsHref = presentation.configurationLimitFailure.manageSkills !== false
      ? deriveAgentSkillsHref(agentConfigHref)
      : undefined;
    return (
      <div className={cn("pt-4", className)}>
        <div role="status" aria-label={t("loc.g16.executionBlocker.taskStatus")} className="flex items-center justify-between gap-3 rounded-lg bg-destructive/10 p-4 text-sm text-foreground">
          <AlertCircle className="size-5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="min-w-0 flex-1">{presentation.configurationLimitFailure.message}</span>
          <div className="flex shrink-0 items-center gap-2">
            {skillsHref && (
              <Button variant="outline" size="sm" asChild data-testid="task-execution-manage-skills">
                <Link to={skillsHref}>{t("loc.g16.executionBlocker.manageAgentSkills")}</Link>
              </Button>
            )}
            {canRetry && presentation.canRetry && (
              <Button variant="outline" size="sm" onClick={onRetry} data-testid="task-execution-retry">{t("loc.g16.executionBlocker.retry")}</Button>
            )}
          </div>
        </div>
      </div>
    );
  }
  const needsSignIn = presentation?.userAction === "reconnect";
  if (!optimistic && !presentation?.retryWait && presentation?.providerFailure && ["failed", "retry_scheduled", "waiting_for_user"].includes(presentation.state)) {
    const retryingAutomatically =
      presentation.state === "retry_scheduled" &&
      presentation.responsibility === "system" &&
      !needsSignIn &&
      presentation.userAction !== "provider_billing" &&
      !isBudgetWait(presentation);
    // Saved-work recovery is what the task waits for, so name it over the
    // generic automatic-retry line while keeping the provider explanation.
    return (
      <div className={cn(!retryingAutomatically && "pt-4", className)}>
        <ProviderFailureNotice failure={presentation.providerFailure} tone={retryingAutomatically ? "info" : "danger"}
          retryingAutomatically={retryingAutomatically}
          actions={<>
            {needsSignIn && <SignInActionButton preconfiguredHome={preconfiguredHome} agentConfigHref={agentConfigHref} />}
            {presentation.userAction === "provider_billing" && <Button variant="outline" size="sm" asChild><Link to="/apps">{t("loc.g16.executionBlocker.reviewAiAccount")}</Link></Button>}
            {canRetry && presentation.canRetry && <Button variant="outline" size="sm" onClick={onRetry} data-testid="task-execution-retry">{t("loc.g16.executionBlocker.retry")}</Button>}
          </>}>
          {presentation.state === "retry_scheduled" && !needsSignIn && <p>{step ? t("loc.g16.executionBlocker.stepRetryIn", { step, retryIn }) : t("loc.g16.executionBlocker.autoRetry", { retryIn })}</p>}
          {needsSignIn && <p>{signInGuidanceText(preconfiguredHome, presentation.canRetry)}</p>}
          {presentation.userAction === "provider_billing" && <p>{t("loc.g16.executionBlocker.checkProviderBilling")}</p>}
          {isBudgetWait(presentation) && <p data-testid="task-execution-waiting">{t("loc.g16.executionBlocker.budgetWait")}</p>}
        </ProviderFailureNotice>
      </div>
    );
  }
  if (step && presentation?.state === "working") return <div role="status" aria-label={t("loc.g16.executionBlocker.taskStatus")}
    className={cn("text-sm text-muted-foreground", className)}>{t("loc.g16.executionBlocker.stepEllipsis", { step })}</div>;
  if (!optimistic && presentation?.state === "working" && presentation.retryAction === "move_forward" && presentation.canRetry)
    return <div role="status" aria-label={t("loc.g16.executionBlocker.taskStatus")} className={cn("flex items-center justify-between gap-3 text-sm text-muted-foreground", className)}>
      <span className="min-w-0 flex-1">{t("loc.g16.executionBlocker.waitingForAgent")}</span>
      {canRetry && <Button variant="outline" size="sm" className="shrink-0" onClick={onRetry} data-testid="task-execution-move-forward">{t("loc.g16.executionBlocker.moveForwardNow")}</Button>}
    </div>;
  // A task that has not started yet names the admission hold it waits for.
  if (!optimistic && presentation?.state === "working" && presentation.retryWait) {
    const dependencies = presentation.retryWait.reason === "dependency_blocked" ? blockers ?? [] : [];
    const unfinished = dependencies.filter(blocker => isLockedIssueStub(blocker) || blocker.status !== "done");
    const waitingOn = unfinished.length ? unfinished : dependencies;
    return <div role="status" aria-label={t("loc.g16.executionBlocker.taskStatus")} className={cn("text-sm text-muted-foreground", className)}>
      <p>{presentation.retryWait.message}</p>
      {waitingOn.length ? <ul className="mt-1 space-y-0.5" data-testid="retry-waiting-on">
        {waitingOn.map(blocker => isLockedIssueStub(blocker)
          ? <li key={blocker.id} className="flex min-w-0 items-center gap-2"><LockedIssueChip identifier={blocker.identifier} /></li>
          : <li key={blocker.id} className="flex min-w-0 items-center gap-2">
          <Link to={createIssueDetailPath(blocker.identifier ?? blocker.id)}
            className="font-mono text-xs text-foreground underline-offset-2 hover:underline">
            {blocker.identifier ?? t("loc.g16.executionBlocker.taskFallback")}
          </Link>
          <span className="min-w-0 truncate">{blocker.title}</span>
          <span className="shrink-0 text-xs">{blockerAction[blocker.status] ?? blocker.status.replace(/_/g, " ")}</span>
        </li>)}
      </ul> : null}
    </div>;
  }
  if (!optimistic && presentation?.userAction === "confirm_run_stopped" && presentation.observedRunId && issueId && companyId) {
    const runId = presentation.observedRunId;
    return <PreviousServerStopConfirmation key={`${issueId}:${runId}`} runId={runId} formId={runId} issueId={issueId} companyId={companyId}
      className={className} confirmStop={stopEvidence => issuesApi.confirmRunStopped(issueId, { runId, stopEvidence })}
      copy={{ waiting: presentation.retryWait?.message ?? t("loc.g16.executionBlocker.previousRunUnconfirmed"),
        get question() { return t("loc.g16.executionBlocker.confirmStopQuestion"); },
        placeholder: t("loc.g16.executionBlocker.confirmStopPlaceholder"),
        get resuming() { return t("loc.g16.executionBlocker.startingRetry"); }, confirm: t("loc.g16.executionBlocker.confirmStopped") }} />;
  }
  // Other person-owned decisions have their own card on the task (approval,
  // project access, ...). A budget hold has none, so name it here and keep the
  // failure visible. The saved attempt starts by itself once the budget allows.
  if (!optimistic && presentation?.state === "waiting_for_user" && needsSignIn && presentation.canRetry) return (
    <InlineBanner tone="danger" title={t("loc.g16.executionBlocker.signInRequired")} className={className}
      actions={<>
        <SignInActionButton preconfiguredHome={preconfiguredHome} agentConfigHref={agentConfigHref} />
        {canRetry && <Button variant="outline" size="sm" onClick={onRetry} data-testid="task-execution-retry">{t("loc.g16.executionBlocker.retry")}</Button>}
      </>}>
      <p>{signInGuidanceText(preconfiguredHome, true)}</p>
    </InlineBanner>
  );
  if (!optimistic && presentation && isBudgetWait(presentation)) return (
    <div className={cn("pt-4", className)}>
      <div role="status" aria-label={t("loc.g16.executionBlocker.taskStatus")} data-testid="task-execution-waiting"
        className="flex items-center gap-3 rounded-lg bg-destructive/10 p-4 text-sm text-foreground">
        <AlertCircle className="size-5 shrink-0 text-destructive" aria-hidden="true" />
        <span className="min-w-0 flex-1">{budgetWaitText(presentation)}</span>
      </div>
    </div>
  );
  if (optimistic || !presentation || presentation.responsibility !== "system" ||
      !["failed", "retry_scheduled"].includes(presentation.state)) return null;
  return (
    <div className={cn(presentation.state === "failed" && "pt-4", className)}>
      <div role="status" aria-label={t("loc.g16.executionBlocker.taskStatus")} className={cn(
        "flex items-center justify-between gap-3 text-sm",
        presentation.state === "failed" ? "rounded-lg bg-destructive/10 p-4 text-foreground" : "text-muted-foreground",
      )}>
        {presentation.state === "failed" && <AlertCircle className="size-5 shrink-0 text-destructive" aria-hidden="true" />}
        <span className="min-w-0 flex-1">{presentation.state === "retry_scheduled"
          ? step ? t("loc.g16.executionBlocker.stepRetryIn", { step, retryIn })
            : presentation.setupFailure ? `${presentation.setupFailure.message}. ${retryIn}` : retryIn
          : presentation.retryWait ? presentation.retryWait.message
          : presentation.runtimeSecretFailure
            ? <>{presentation.runtimeSecretFailure.body} {presentation.canRetry && presentation.runtimeSecretFailure.nextAction}</>
          : presentation.workspaceFailure
            ? <>{t("loc.g16.executionBlocker.couldNotPrepareFolders", { message: presentation.workspaceFailure.message })}</>
          : presentation.setupFailure
            ? <>{t("loc.g16.executionBlocker.couldNotSetUpWorkspace", { message: presentation.setupFailure.message })}</>
            : t("loc.g16.executionBlocker.couldNotFinishAttempt")}</span>
        {canRetry && presentation.canRetry && <Button variant="outline" size="sm" className="shrink-0" onClick={onRetry} data-testid="task-execution-retry">{t("loc.g16.executionBlocker.retry")}</Button>}
      </div>
    </div>
  );
}
