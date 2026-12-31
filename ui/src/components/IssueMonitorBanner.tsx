import { useMemo, useState } from "react";
import { Clock, X } from "lucide-react";
import type { Issue, IssueWorkProduct } from "@paperclipai/shared";
import { t } from "@/i18n";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { InlineBanner } from "@/components/InlineBanner";
import { IssuePullRequestLinks } from "@/components/IssuePullRequestLinks";
import { getIssuePullRequests, pullRequestNeedsReview } from "@/lib/issue-pull-requests";
import { cn } from "@/lib/utils";
import {
  areAutomaticMonitorChecksPaused,
  canCheckIssueMonitorNow,
  deriveMonitorState,
  formatMonitorAbsolute,
  formatMonitorEta,
  hasVisibleMonitorSurface,
  isWaitingMonitorState,
  useMonitorCountdown,
  type DerivedMonitorState,
  type MonitorDisplayState,
} from "@/lib/issue-monitor";

export { hasVisibleMonitorSurface, isWaitingMonitorState };

/** Matches the `Date | string` inputs accepted by the issue-monitor helpers. */
type MonitorDate = Date | string;

export interface MonitorSurfaceCopy {
  /** Prominent lead for the top banner, e.g. "Waiting on monitor — resumes in 2h 12m". */
  bannerTitle: string;
  /** Prominent lead for the composer strip, e.g. "Resumes in 2h 12m". */
  stripTitle: string;
  /** Muted detail line for the banner (absolute time carries a "(your time)" hint). */
  bannerMeta: string[];
  /** Muted detail line for the composer strip. */
  stripMeta: string[];
  /** Optional state-specific hint rendered beneath the strip metadata inside the left column. */
  stripHint?: string;
  /** `warning` (amber) once overdue, `info` (blue) while still on schedule. */
  tone: "info" | "warning";
  workspaceWait?: boolean;
  suppressPinnedBanner?: boolean;
  pullRequestReview?: boolean;
  checkUnavailable?: boolean;
}

function capitalize(value: string): string {
  return value.length === 0 ? value : `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

/**
 * Pure copy builder shared by the banner and the composer strip so both
 * surfaces render one consistent copy system (see wireframe 04). Kept free of
 * hooks/`Date.now()` so it is deterministic under test.
 */
export function buildMonitorSurfaceCopy(
  derived: DerivedMonitorState,
  now: MonitorDate,
  scheduledRetryReason?: string | null,
  pendingPullRequestReviews = 0,
  issueStatus?: string,
  hasActiveRun = false,
): MonitorSurfaceCopy | null {
  if (!isWaitingMonitorState(derived.state) || !derived.nextCheckAt) return null;
  if (derived.source === "monitor" && hasActiveRun) return null;

  if (derived.source === "monitor" && areAutomaticMonitorChecksPaused({ status: issueStatus })) {
    const canCheckNow = canCheckIssueMonitorNow({ status: issueStatus }, derived.serviceName);
    const hint = canCheckNow
      ? t("loc.g23.monitorBlockedHint")
      : t("loc.g23.monitorResumeHint");
    return {
      get bannerTitle() { return t("loc.g23.monitorChecksPaused"); },
      stripTitle: t("loc.g23.monitorChecksPaused"),
      bannerMeta: [hint],
      stripMeta: [hint],
      tone: "info",
      checkUnavailable: !canCheckNow,
    };
  }

  if (derived.source === "scheduled-retry" && scheduledRetryReason === "environment_provider_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitSandboxProvider"); },
      stripTitle: t("loc.g23.monitorWaitSandboxProvider"),
      bannerMeta: [t("loc.g23.monitorWaitSandboxProviderBanner")],
      stripMeta: [t("loc.g23.monitorWaitSandboxProviderStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && scheduledRetryReason === "runtime_update_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitComputerUpdate"); },
      stripTitle: t("loc.g23.monitorWaitComputerUpdate"),
      bannerMeta: [t("loc.g23.monitorWaitComputerUpdateBanner")],
      stripMeta: [t("loc.g23.monitorWaitComputerUpdateStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && scheduledRetryReason === "runner_revision_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitRunnerUpdate"); },
      stripTitle: t("loc.g23.monitorWaitRunnerUpdate"),
      bannerMeta: [t("loc.g23.monitorWaitRunnerUpdateBanner")],
      stripMeta: [t("loc.g23.monitorWaitRunnerUpdateStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && scheduledRetryReason === "workspace_busy") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitWorkspace"); },
      stripTitle: t("loc.g23.monitorWaitWorkspace"),
      bannerMeta: [t("loc.g23.monitorWaitWorkspaceBanner")],
      stripMeta: [t("loc.g23.monitorWaitWorkspaceStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && derived.state !== "overdue" && scheduledRetryReason === "storage_unavailable_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitFileStorage"); },
      stripTitle: t("loc.g23.monitorWaitFileStorage"),
      bannerMeta: [t("loc.g23.monitorWaitFileStorageBanner")],
      stripMeta: [t("loc.g23.monitorWaitFileStorageStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && derived.state !== "overdue" && scheduledRetryReason === "ai_connection_busy") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitAiConnection"); },
      stripTitle: t("loc.g23.monitorWaitAiConnection"),
      bannerMeta: [t("loc.g23.monitorWaitAiConnectionBanner")],
      stripMeta: [t("loc.g23.monitorWaitAiConnectionStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && derived.state !== "overdue" && scheduledRetryReason === "agent_directory_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorWaitAgentFiles"); },
      stripTitle: t("loc.g23.monitorWaitAgentFiles"),
      bannerMeta: [t("loc.g23.monitorWaitAgentFilesBanner")],
      stripMeta: [t("loc.g23.monitorWaitAgentFilesStrip")],
      get stripHint() { return t("loc.g23.monitorKeepSendingHint"); },
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && derived.state !== "overdue" && scheduledRetryReason === "interrupted_preparation") {
    return {
      get bannerTitle() { return t("loc.g23.monitorRestartingSetup"); },
      stripTitle: t("loc.g23.monitorRestartingSetup"),
      bannerMeta: [t("loc.g23.monitorRestartingSetupDetail")],
      stripMeta: [t("loc.g23.monitorRestartingSetupDetail")],
      tone: "info",
      workspaceWait: true,
    };
  }

  if (derived.source === "scheduled-retry" && derived.state !== "overdue" && scheduledRetryReason === "server_restart") {
    return {
      get bannerTitle() { return t("loc.g23.monitorResumingAfterServerUpdate"); },
      stripTitle: t("loc.g23.monitorResumingAfterServerUpdate"),
      bannerMeta: [t("loc.g23.monitorServerUpdateBanner")],
      stripMeta: [t("loc.g23.monitorServerUpdateStrip")],
      tone: "info",
      workspaceWait: true,
    };
  }

  const eta = formatMonitorEta(derived.nextCheckAt, now); // "in 2h 12m" | "due now" | "overdue by 18m"
  const absolute = formatMonitorAbsolute(derived.nextCheckAt, {}, now); // local time, e.g. "Today, 4:08 PM"
  const awaitingPullRequestReview = derived.source === "monitor" && derived.serviceName?.toLowerCase() === "github" && pendingPullRequestReviews > 0;
  if (awaitingPullRequestReview) {
    return {
      get bannerTitle() { return t("loc.g23.monitorPrReviewRequested"); },
      stripTitle: t("loc.g23.monitorPrReviewRequested"),
      bannerMeta: [t("loc.g23.monitorNextCheckWithTime", { eta, absolute })],
      stripMeta: [t("loc.g23.monitorNextCheck", { eta, absolute })],
      get stripHint() { return t("loc.g23.monitorPrReviewHint"); },
      tone: derived.state === "overdue" ? "warning" : "info",
      pullRequestReview: true,
    };
  }
  if (derived.source === "scheduled-retry" && scheduledRetryReason === "provider_limit_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorProviderUsageLimit"); },
      stripTitle: t("loc.g23.monitorProviderUsageLimit"),
      bannerMeta: [t("loc.g23.monitorUsageRecheckWithTime", { eta, absolute }), t("loc.g23.monitorProviderUsageLimitDetail")],
      stripMeta: [t("loc.g23.monitorUsageRecheck", { eta, absolute })],
      get stripHint() { return t("loc.g23.monitorSendReplyChecksUsage"); },
      tone: "info",
    };
  }
  if (derived.source === "scheduled-retry" && scheduledRetryReason === "ai_connection_pool_wait") {
    return {
      get bannerTitle() { return t("loc.g23.monitorPoolExhausted"); },
      stripTitle: t("loc.g23.monitorPoolExhausted"),
      bannerMeta: [t("loc.g23.monitorUsageRecheckWithTime", { eta, absolute }), t("loc.g23.monitorPoolExhaustedBannerDetail")],
      stripMeta: [t("loc.g23.monitorUsageRecheck", { eta, absolute }), t("loc.g23.monitorPoolExhaustedStripDetail")],
      get stripHint() { return t("loc.g23.monitorSendReplyChecksUsage"); },
      tone: "info",
    };
  }

  const isScheduledRetryOnly = derived.source === "scheduled-retry";

  let bannerTitle: string;
  let stripTitle: string;
  let statusHint: string | null = null;
  switch (derived.state) {
    case "scheduled":
    case "retrying":
      bannerTitle = isScheduledRetryOnly ? t("loc.g23.monitorAgentResumes", { eta }) : t("loc.g23.monitorWaitingResumes", { eta });
      stripTitle = t("loc.g23.monitorResumes", { eta });
      break;
    case "due-now":
      bannerTitle = isScheduledRetryOnly ? t("loc.g23.monitorAgentRetryDueNow") : t("loc.g23.monitorWaitingDueNow");
      stripTitle = t("loc.g23.monitorDueNow");
      statusHint = t("loc.g23.monitorCheckingMomentarily");
      break;
    case "overdue":
    default:
      bannerTitle = isScheduledRetryOnly ? t("loc.g23.monitorAgentRetry", { eta }) : t("loc.g23.monitorWaiting", { eta });
      stripTitle = capitalize(eta);
      statusHint = t("loc.g23.monitorFiresNextTick");
      break;
  }

  const attemptLabel = derived.attemptCount >= 1 ? t("loc.g23.monitorAttempt", { count: derived.attemptCount }) : null;
  const serviceLabel = derived.serviceName ? t("loc.g23.monitorWatching", { service: derived.serviceName }) : null;

  const bannerMeta = [statusHint, t("loc.g23.monitorYourTime", { absolute }), attemptLabel, serviceLabel].filter(
    (piece): piece is string => Boolean(piece),
  );
  const stripMeta = [statusHint, absolute, attemptLabel, serviceLabel].filter(
    (piece): piece is string => Boolean(piece),
  );

  return {
    bannerTitle,
    stripTitle,
    bannerMeta,
    stripMeta,
    tone: derived.state === "overdue" ? "warning" : "info",
    suppressPinnedBanner: isScheduledRetryOnly && derived.state !== "overdue",
  };
}

function useMonitorSurfaceCopy(issue: Issue, pendingPullRequestReviews: number, hasActiveRun: boolean): MonitorSurfaceCopy | null {
  // `nextCheckAt` is stable for a given issue; derive once to seed the ticking
  // countdown cadence, then re-derive against the live clock so the surfaces
  // roll scheduled → due → overdue on their own.
  const nextCheckAt = useMemo(() => {
    const derived = deriveMonitorState(issue);
    return derived.source === "monitor" && areAutomaticMonitorChecksPaused(issue) ? null : derived.nextCheckAt;
  }, [issue]);
  const now = useMonitorCountdown(nextCheckAt);
  return useMemo(() => buildMonitorSurfaceCopy(deriveMonitorState(issue, now), now, issue.scheduledRetry?.scheduledRetryReason, pendingPullRequestReviews, issue.status, hasActiveRun), [issue, now, pendingPullRequestReviews, hasActiveRun]);
}

function CheckNowButton({
  onCheckNow,
  checkingNow,
  reviewRequested = false,
}: {
  onCheckNow: () => void;
  checkingNow: boolean;
  reviewRequested?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0 shadow-none"
      onClick={onCheckNow}
      disabled={checkingNow}
    >
      {checkingNow ? t("loc.g23.monitorChecking") : reviewRequested ? t("loc.g23.monitorCheckStatus") : t("loc.g23.monitorCheckNow")}
    </Button>
  );
}

function CancelMonitorButton({ onCancel }: { onCancel: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancel = async () => {
    setPending(true);
    setError(null);
    try {
      await onCancel();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("loc.g23.monitorCancelFailed"));
    } finally {
      setPending(false);
    }
  };
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!pending) { setOpen(next); setError(null); } }}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="absolute right-2 top-2" aria-label={t("loc.g23.cancelMonitor")} title={t("loc.g23.cancelMonitor")}>
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("loc.g23.cancelMonitorTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("loc.g23.cancelMonitorDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("loc.g23.keepMonitor")}</AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={pending} onClick={() => void cancel()}>{pending ? t("loc.g23.cancelling") : t("loc.g23.cancelMonitor")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface IssueMonitorSurfaceProps {
  issue: Issue;
  hasActiveRun?: boolean;
  onCheckNow?: ((source: "monitor" | "scheduled-retry") => void) | null;
  checkingNow?: boolean;
  workProducts?: IssueWorkProduct[] | null;
  checkError?: string | null;
  onCancelMonitor?: (() => Promise<unknown>) | null;
}

/**
 * Pinned banner rendered between the issue title and description while a
 * monitor is waiting. Replaces the description-area "Monitor scheduled" card
 * for the waiting state (PAP-14557 decision 1) — the two never render at once.
 */
export function IssueMonitorBanner({
  issue,
  hasActiveRun = false,
  onCheckNow = null,
  checkingNow = false,
  workProducts,
  checkError,
  onCancelMonitor,
}: IssueMonitorSurfaceProps) {
  const reviews = getIssuePullRequests(workProducts).filter(pullRequestNeedsReview);
  const copy = useMonitorSurfaceCopy(issue, reviews.length, hasActiveRun);
  if (!copy) return null;

  // Quiet system waits and on-schedule transient retries live in the composer
  // strip and properties row, never as a duplicate top pinned notice.
  if (copy.workspaceWait || copy.suppressPinnedBanner) return null;

  const source = deriveMonitorState(issue).source === "scheduled-retry" ? "scheduled-retry" : "monitor";
  const canCancel = onCancelMonitor && source === "monitor";

  return (
    <InlineBanner
      tone={copy.tone}
      icon={Clock}
      title={copy.bannerTitle}
      className={cn("relative my-3 sm:items-center", canCancel && "pr-12")}
      actions={onCheckNow && !copy.workspaceWait && !copy.checkUnavailable ? <CheckNowButton onCheckNow={() => onCheckNow(source)} checkingNow={checkingNow} reviewRequested={copy.pullRequestReview} /> : null}
    >
      {canCancel ? <CancelMonitorButton key={issue.id} onCancel={onCancelMonitor} /> : null}
      <div className="flex flex-col gap-2">
        {copy.pullRequestReview ? <IssuePullRequestLinks products={reviews} /> : null}
        <span>{copy.bannerMeta.join("  ·  ")}</span>
        {checkError ? <p role="alert">{checkError}</p> : null}
      </div>
    </InlineBanner>
  );
}

/**
 * Slim, inline (not sticky) strip anchored directly above the reply composer.
 * Mirrors the banner's monitor state.
 */
export function IssueMonitorComposerStrip({
  issue,
  hasActiveRun = false,
  onCheckNow = null,
  checkingNow = false,
  workProducts,
  checkError,
  className,
}: IssueMonitorSurfaceProps & { className?: string }) {
  const reviews = getIssuePullRequests(workProducts).filter(pullRequestNeedsReview);
  const copy = useMonitorSurfaceCopy(issue, reviews.length, hasActiveRun);
  if (!copy) return null;
  const source = deriveMonitorState(issue).source === "scheduled-retry" ? "scheduled-retry" : "monitor";

  return (
    <div
      role="note"
      data-testid="issue-monitor-composer-strip"
      className={cn("flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-2", className)}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 items-start gap-2">
            <Clock className={cn("mt-0.5 h-4 w-4 shrink-0", issue.displayStatus === "monitoring" ? "text-(--status-task-icon-monitoring)" : "text-muted-foreground")} aria-hidden="true" />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="text-sm font-medium text-foreground">{copy.stripTitle}</div>
              {copy.pullRequestReview ? <IssuePullRequestLinks products={reviews} /> : null}
              <div className="text-xs text-muted-foreground">{copy.stripMeta.join(" · ")}</div>
            </div>
          </div>
          {copy.stripHint ? <p className="text-xs text-muted-foreground">{copy.stripHint}</p> : null}
        </div>
        {onCheckNow && !copy.workspaceWait && !copy.checkUnavailable ? <CheckNowButton onCheckNow={() => onCheckNow(source)} checkingNow={checkingNow} reviewRequested={copy.pullRequestReview} /> : null}
      </div>
      {checkError ? <p role="alert" className="text-sm text-destructive">{checkError}</p> : null}
    </div>
  );
}
