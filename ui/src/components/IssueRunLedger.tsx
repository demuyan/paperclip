import { uiStyle } from "@/lib/ui-refresh";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AgentQueueWait } from "./AgentQueueWait";
import { agentQueueWaitOf, isWaitingToStart } from "../lib/agent-queue-wait";
import type { ActivityEvent, Issue, Agent, ProviderTraceMetadata } from "@paperclipai/shared";
import {
  isResponsibleUserDenialCode,
  normalizeRunFailureCause,
  responsibleUserLabel,
} from "@paperclipai/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@/lib/router";
import { accessApi, type CurrentBoardAccess } from "../api/access";
import {
  activityApi,
  type RunForIssue,
  type RunLivenessState,
} from "../api/activity";
import { ApiError } from "../api/client";
import {
  heartbeatsApi,
  type ActiveRunForIssue,
  type LiveRunForIssue,
  type WatchdogDecisionInput,
} from "../api/heartbeats";
import { useToastActions } from "../context/ToastContext";
import { cn, relativeTime } from "../lib/utils";
import { queryKeys } from "../lib/queryKeys";
import { keepPreviousDataForSameQueryTail } from "../lib/query-placeholder-data";
import { describeRunRetryState } from "../lib/runRetryState";
import { ProviderLimitMessage } from "./ProviderLimitMessage";
import { readSourceResolvedWatchdogFold } from "../lib/source-resolved-watchdog-fold";
import { indexRecoveredRetryRuns } from "../lib/recovered-retry-runs";
import { RecoveredRetryDisclosure } from "./RecoveredRetryDisclosure";
import { SourceResolvedFoldBadge } from "./SourceResolvedFoldBadge";
import { ResponsibleUserDenialNotice } from "./ResponsibleUserDenialNotice";
import { RunnerInspector } from "./RunnerInspector";
import { agentsApi } from "../api/agents";
import {
  ProviderTraceStatusBadge,
  runRequestedProviderTrace,
} from "./ProviderTraceStatusBadge";
import { readFromIssueChatBootstrap } from "@/lib/issue-chat-bootstrap";
import { ANALYTICS_MASK_CLASS, ANALYTICS_WORK_CONTENT_CLASS } from "@/lib/analytics/privacy";
import { t } from "@/i18n";

type IssueRunLedgerProps = {
  issueId: string;
  companyId: string;
  issueStatus: Issue["status"];
  childIssues: Issue[];
  agentMap: ReadonlyMap<string, Agent>;
  hasLiveRuns: boolean;
  activityEvents?: ActivityEvent[];
  renderActivityEvent?: (event: ActivityEvent) => ReactNode;
  resolveUserLabel?: (userId: string) => string | null | undefined;
};

type IssueRunLedgerContentProps = {
  runs: RunForIssue[];
  liveRuns?: LiveRunForIssue[];
  activeRun?: ActiveRunForIssue | null;
  issueStatus: Issue["status"];
  childIssues: Issue[];
  agentMap: ReadonlyMap<string, Pick<Agent, "name">>;
  activityEvents?: ActivityEvent[];
  renderActivityEvent?: (event: ActivityEvent) => ReactNode;
  resolveUserLabel?: (userId: string) => string | null | undefined;
  pendingWatchdogDecision?: WatchdogDecisionInput["decision"] | null;
  canRecordWatchdogDecisions?: boolean;
  watchdogDecisionError?: string | null;
  onWatchdogDecision?: (input: WatchdogDecisionInput) => void;
  onRerunWithTrace?: (run: RunForIssue) => void;
  providerTraceMetadata?: ReadonlyMap<string, ProviderTraceMetadata>;
};

type LedgerRun = RunForIssue & {
  isLive?: boolean;
  agentName?: string;
  outputSilence?: ActiveRunForIssue["outputSilence"];
};

type LedgerFeedItem =
  | {
      kind: "run";
      id: string;
      timestamp: string;
      run: LedgerRun;
    }
  | {
      kind: "activity";
      id: string;
      timestamp: string;
      event: ActivityEvent;
    };

type LivenessCopy = {
  label: string;
  tone: string;
  description: string;
};

const LIVENESS_COPY: Record<RunLivenessState, LivenessCopy> = {
  completed: {
    get label() { return t("loc.g24.livenessCompleted"); },
    tone: uiStyle("border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", "border-success/30 bg-success-surface text-success"),
    get description() { return t("loc.g24.livenessCompletedDescription"); },
  },
  advanced: {
    get label() { return t("loc.g24.livenessAdvanced"); },
    tone: "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
    get description() { return t("loc.g24.livenessAdvancedDescription"); },
  },
  plan_only: {
    get label() { return t("loc.g24.livenessPlanOnly"); },
    tone: uiStyle("border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300", "border-warning/30 bg-warning-surface text-warning"),
    get description() { return t("loc.g24.livenessPlanOnlyDescription"); },
  },
  empty_response: {
    get label() { return t("loc.g24.livenessEmptyResponse"); },
    tone: uiStyle("border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300", "border-warning/30 bg-warning-surface text-warning"),
    get description() { return t("loc.g24.livenessEmptyResponseDescription"); },
  },
  blocked: {
    get label() { return t("loc.g24.livenessBlocked"); },
    tone: uiStyle("border-yellow-500/30 bg-yellow-500/10 text-yellow-700 dark:text-yellow-300", "border-warning/30 bg-warning-surface text-warning"),
    get description() { return t("loc.g24.livenessBlockedDescription"); },
  },
  failed: {
    get label() { return t("loc.g24.livenessFailed"); },
    tone: uiStyle("border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300", "border-destructive/30 bg-danger-surface text-destructive"),
    get description() { return t("loc.g24.livenessFailedDescription"); },
  },
  needs_followup: {
    get label() { return t("loc.g24.livenessNeedsFollowup"); },
    tone: uiStyle("border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300", "border-info/30 bg-info-surface text-info"),
    description:
      t("loc.g24.livenessNeedsFollowupDescription"),
  },
};

const PENDING_LIVENESS_COPY: LivenessCopy = {
  get label() { return t("loc.g24.livenessChecksAfterFinish"); },
  tone: "border-border bg-background text-muted-foreground",
  get description() { return t("loc.g24.livenessChecksAfterFinishDescription"); },
};

const RETRY_PENDING_LIVENESS_COPY: LivenessCopy = {
  get label() { return t("loc.g24.livenessRetryPending"); },
  tone: uiStyle("border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300", "border-info/30 bg-info-surface text-info"),
  get description() { return t("loc.g24.livenessRetryPendingDescription"); },
};

const MISSING_LIVENESS_COPY: LivenessCopy = {
  get label() { return t("loc.g24.livenessNoData"); },
  tone: "border-border bg-background text-muted-foreground",
  get description() { return t("loc.g24.livenessNoDataDescription"); },
};

const TERMINAL_CHILD_STATUSES = new Set<Issue["status"]>(["done", "cancelled"]);
const ACTIVE_RUN_STATUSES = new Set(["queued", "running"]);

type RunOutputSilenceLevel = NonNullable<
  ActiveRunForIssue["outputSilence"]
>["level"];

type RunOutputSilenceCopy = {
  label: string;
  tone: string;
};

const RUN_OUTPUT_SILENCE_COPY: Partial<
  Record<RunOutputSilenceLevel, RunOutputSilenceCopy>
> = {
  suspicious: {
    get label() { return t("loc.g24.outputSilence"); },
    tone: uiStyle("border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300", "border-warning/30 bg-warning-surface text-warning"),
  },
  critical: {
    get label() { return t("loc.g24.criticalSilence"); },
    tone: uiStyle("border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300", "border-destructive/30 bg-danger-surface text-destructive"),
  },
  snoozed: {
    get label() { return t("loc.g24.silenceSnoozed"); },
    tone: "border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  },
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return null;
  return value as Record<string, unknown>;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatDuration(
  start: string | Date | null | undefined,
  end: string | Date | null | undefined,
) {
  if (!start) return null;
  const startMs = new Date(start).getTime();
  const endMs = end ? new Date(end).getTime() : Date.now();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  const totalSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60)
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function toIsoString(value: string | Date | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function liveRunToLedgerRun(
  run: LiveRunForIssue | ActiveRunForIssue,
): LedgerRun {
  return {
    runId: run.id,
    status: run.status,
    agentId: run.agentId,
    agentName: run.agentName,
    adapterType: run.adapterType,
    startedAt: toIsoString(run.startedAt),
    finishedAt: toIsoString(run.finishedAt),
    createdAt: toIsoString(run.createdAt) ?? new Date().toISOString(),
    invocationSource: run.invocationSource,
    usageJson: null,
    resultJson: null,
    isLive: run.status === "queued" || run.status === "running",
    outputSilence: run.outputSilence,
  };
}

function mergeRuns(
  runs: RunForIssue[],
  liveRuns: LiveRunForIssue[] | undefined,
  activeRun: ActiveRunForIssue | null | undefined,
) {
  const byId = new Map<string, LedgerRun>();
  for (const run of runs) byId.set(run.runId, run);
  for (const run of liveRuns ?? []) {
    const existing = byId.get(run.id);
    byId.set(
      run.id,
      existing
        ? {
            ...existing,
            isLive: true,
            agentName: run.agentName,
            outputSilence: run.outputSilence,
          }
        : liveRunToLedgerRun(run),
    );
  }
  if (activeRun) {
    const existing = byId.get(activeRun.id);
    if (existing) {
      byId.set(activeRun.id, {
        ...existing,
        isLive: isActiveRun(existing) || isActiveRun(activeRun),
        agentName: activeRun.agentName,
        outputSilence: activeRun.outputSilence,
      });
    } else {
      byId.set(activeRun.id, liveRunToLedgerRun(activeRun));
    }
  }

  return [...byId.values()].sort((a, b) => {
    const aTime = new Date(a.startedAt ?? a.createdAt).getTime();
    const bTime = new Date(b.startedAt ?? b.createdAt).getTime();
    if (aTime !== bTime) return bTime - aTime;
    return b.runId.localeCompare(a.runId);
  });
}

function statusLabel(status: string) {
  const key = `status.${status}`;
  const translated = t(key);
  return translated !== key ? translated.toLowerCase() : status.replace(/_/g, " ");
}

function isActiveRun(run: Pick<LedgerRun, "status" | "isLive">) {
  return run.isLive || ACTIVE_RUN_STATUSES.has(run.status);
}

function runSummary(
  run: LedgerRun,
  agentMap: ReadonlyMap<string, Pick<Agent, "name">>,
) {
  const agentName = compactAgentName(run, agentMap);
  if (run.status === "running") return t("loc.g24.runningNowBy", { agentName });
  if (run.status === "queued") return t("loc.g24.queuedFor", { agentName });
  if (run.status === "scheduled_retry")
    return t("loc.g24.automaticRetryScheduledFor", { agentName });
  return t("loc.g24.statusBy", { status: statusLabel(run.status), agentName });
}

function livenessCopyForRun(run: LedgerRun, hasActiveRetry = false) {
  if (run.status === "scheduled_retry" || hasActiveRetry) return RETRY_PENDING_LIVENESS_COPY;
  if (run.livenessState) return LIVENESS_COPY[run.livenessState];
  return isActiveRun(run) ? PENDING_LIVENESS_COPY : MISSING_LIVENESS_COPY;
}

function stopReasonLabel(run: RunForIssue) {
  const result = asRecord(run.resultJson);
  const stopReason = readString(result?.stopReason);
  const timeoutFired = result?.timeoutFired === true;
  const effectiveTimeoutSec = readNumber(result?.effectiveTimeoutSec);
  const timeoutText =
    effectiveTimeoutSec && effectiveTimeoutSec > 0
      ? t("loc.g24.timeoutDuration", { seconds: effectiveTimeoutSec })
      : null;

  if (timeoutFired || stopReason === "timeout") {
    return timeoutText ? t("loc.g24.timeoutWithDuration", { duration: timeoutText }) : t("loc.g24.stopTimeout");
  }
  if (
    stopReason === "max_turns_exhausted" ||
    stopReason === "turn_limit_exhausted"
  )
    return t("loc.g24.stopMaxTurnsExhausted");
  if (stopReason === "budget_paused") return t("loc.g24.stopBudgetPaused");
  if (stopReason === "cancelled") return t("loc.g24.stopCancelled");
  if (stopReason === "paused") return t("loc.g24.stopPausedByUser");
  if (stopReason === "process_lost") return t("loc.g24.stopProcessLost");
  if (stopReason === "unmanaged_background_task_stopped")
    return t("loc.g24.stopUnmanagedBackgroundTask");
  if (stopReason === "adapter_failed") {
    // Older runs have no recorded cause and keep the plain label.
    const failureCause = normalizeRunFailureCause(run.failureCause);
    return failureCause
      ? t("loc.g24.stopAdapterFailedWithCause", { cause: failureCause })
      : t("loc.g24.stopAdapterFailed");
  }
  if (stopReason === "completed")
    return timeoutText ? t("loc.g24.stopCompletedWithDuration", { duration: timeoutText }) : t("loc.g24.stopCompleted");
  return timeoutText;
}

function stopStatusLabel(run: LedgerRun, stopReason: string | null) {
  if (stopReason) return stopReason;
  if (run.status === "scheduled_retry") return t("loc.g24.stopStatusRetryPending");
  if (run.status === "queued") return t("loc.g24.stopStatusWaitingToStart");
  if (run.status === "running") return t("loc.g24.stopStatusStillRunning");
  if (!run.livenessState) return t("common.unavailable");
  return t("loc.g24.stopStatusNoStopReason");
}

function lastUsefulActionLabel(run: LedgerRun) {
  if (run.status === "scheduled_retry") return t("loc.g24.lastActionWaitingNextAttempt");
  if (run.lastUsefulActionAt) return relativeTime(run.lastUsefulActionAt);
  if (isActiveRun(run)) return t("loc.g24.lastActionNoActionRecorded");
  if (
    run.livenessState === "plan_only" ||
    run.livenessState === "needs_followup"
  ) {
    return t("loc.g24.lastActionNoConcreteAction");
  }
  if (run.livenessState === "empty_response") return t("loc.g24.lastActionNoUsefulOutput");
  if (!run.livenessState) return t("common.unavailable");
  return t("loc.g24.lastActionNoneRecorded");
}

function continuationLabel(run: LedgerRun) {
  if (!run.continuationAttempt || run.continuationAttempt <= 0) return null;
  return t("loc.g24.continuationAttempt", { attempt: run.continuationAttempt });
}

function hasExhaustedContinuation(run: RunForIssue) {
  return /continuation attempts exhausted/i.test(run.livenessReason ?? "");
}

function childIssueSummary(childIssues: Issue[]) {
  const active = childIssues.filter(
    (issue) => !TERMINAL_CHILD_STATUSES.has(issue.status),
  );
  const done = childIssues.filter((issue) => issue.status === "done").length;
  const cancelled = childIssues.filter(
    (issue) => issue.status === "cancelled",
  ).length;
  return { active, done, cancelled, total: childIssues.length };
}

function compactAgentName(
  run: LedgerRun,
  agentMap: ReadonlyMap<string, Pick<Agent, "name">>,
) {
  return (
    run.agentName ?? agentMap.get(run.agentId)?.name ?? run.agentId.slice(0, 8)
  );
}

function formatSilenceAge(ms: number | null | undefined) {
  if (!ms || ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return t("loc.g24.silenceUnderOneMinute");
  if (totalMinutes < 60)
    return totalMinutes === 1
      ? t("loc.g24.silenceOneMinute")
      : t("loc.g24.silenceMinutes", { count: totalMinutes });
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0)
    return hours === 1
      ? t("loc.g24.silenceOneHour")
      : t("loc.g24.silenceHours", { count: hours });
  return `${hours}h ${minutes}m`;
}

function canBoardRecordWatchdogDecision(
  companyId: string,
  boardAccess: CurrentBoardAccess | undefined,
) {
  if (!boardAccess) return false;
  if (boardAccess.source === "local_implicit" || boardAccess.isInstanceAdmin)
    return true;

  const membership = boardAccess.memberships?.find(
    (item) => item.companyId === companyId && item.status === "active",
  );
  if (!membership)
    return (
      boardAccess.companyIds.includes(companyId) && !boardAccess.memberships
    );
  return (
    membership.membershipRole !== "viewer" && membership.membershipRole !== null
  );
}

function watchdogDecisionErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 403) {
    return t("loc.g24.watchdogDecisionForbidden");
  }
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : t("loc.g24.watchdogDecisionFailed");
}

export function IssueRunLedger({
  issueId,
  companyId,
  issueStatus,
  childIssues,
  agentMap,
  hasLiveRuns,
  activityEvents,
  renderActivityEvent,
  resolveUserLabel,
}: IssueRunLedgerProps) {
  const queryClient = useQueryClient();
  const { pushToast } = useToastActions();
  const [watchdogDecisionError, setWatchdogDecisionError] = useState<
    string | null
  >(null);
  const { data: boardAccess } = useQuery({
    queryKey: queryKeys.access.currentBoardAccess,
    queryFn: () => accessApi.getCurrentBoardAccess(),
  });
  const { data: runs } = useQuery({
    queryKey: queryKeys.issues.runs(issueId),
    queryFn: () => activityApi.runsForIssue(issueId),
    refetchInterval:
      hasLiveRuns || issueStatus === "in_progress" ? 5000 : false,
    placeholderData: keepPreviousDataForSameQueryTail<RunForIssue[]>(issueId),
  });
  const { data: liveRuns } = useQuery({
    queryKey: queryKeys.issues.liveRuns(issueId),
    queryFn: ({ signal }) =>
      readFromIssueChatBootstrap(
        queryClient,
        queryKeys.issues.liveRuns(issueId),
        issueId,
        (item) => item.liveRuns,
        () => heartbeatsApi.liveRunsForIssue(issueId, { signal }),
      ),
    enabled: hasLiveRuns,
    refetchInterval: 3000,
    placeholderData:
      keepPreviousDataForSameQueryTail<LiveRunForIssue[]>(issueId),
  });
  const { data: activeRun = null } = useQuery({
    queryKey: queryKeys.issues.activeRun(issueId),
    queryFn: ({ signal }) =>
      readFromIssueChatBootstrap(
        queryClient,
        queryKeys.issues.activeRun(issueId),
        issueId,
        (item) => item.activeRun,
        () => heartbeatsApi.activeRunForIssue(issueId, { signal }),
      ),
    enabled: hasLiveRuns || issueStatus === "in_progress",
    refetchInterval: hasLiveRuns ? false : 3000,
    placeholderData: keepPreviousDataForSameQueryTail<ActiveRunForIssue | null>(
      issueId,
    ),
  });
  const traceRunIds = useMemo(
    () => (runs ?? []).slice(0, 100).map((run) => run.runId),
    [runs],
  );
  const canInspectProviderTrace =
    boardAccess?.source === "local_implicit" || boardAccess?.isInstanceAdmin === true;
  const { data: providerTraceRows } = useQuery({
    queryKey: queryKeys.providerTraceMetadata(companyId, traceRunIds),
    queryFn: ({ signal }) => heartbeatsApi.providerTraceMetadata(companyId, traceRunIds, { signal }),
    enabled: canInspectProviderTrace && traceRunIds.length > 0,
  });
  const providerTraceMetadata = useMemo(
    () => new Map((providerTraceRows ?? []).map((trace) => [trace.runId, trace])),
    [providerTraceRows],
  );
  const watchdogDecision = useMutation({
    mutationFn: (input: WatchdogDecisionInput) =>
      heartbeatsApi.recordWatchdogDecision(input),
    onMutate: () => {
      setWatchdogDecisionError(null);
    },
    onSuccess: () => {
      setWatchdogDecisionError(null);
      queryClient.invalidateQueries({
        queryKey: queryKeys.issues.activeRun(issueId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.issues.liveRuns(issueId),
      });
    },
    onError: (error) => {
      const message = watchdogDecisionErrorMessage(error);
      const dedupeSuffix =
        error instanceof ApiError ? String(error.status) : "error";
      setWatchdogDecisionError(message);
      pushToast({
        get title() { return t("loc.g24.watchdogDecisionNotRecorded"); },
        body: message,
        tone: "error",
        dedupeKey: `watchdog-decision:${issueId}:${dedupeSuffix}`,
      });
    },
  });
  const rerunWithTrace = useMutation({
    mutationFn: async (run: RunForIssue) => {
      const context = asRecord(run.contextSnapshot);
      const payload: Record<string, unknown> = {};
      for (const key of ["issueId", "taskId", "taskKey"] as const) {
        const value = readString(context?.[key]);
        if (value) payload[key] = value;
      }
      const result = await agentsApi.wakeup(
        run.agentId,
        {
          source: "on_demand",
          triggerDetail: "manual",
          reason: "rerun_with_provider_trace",
          payload,
          debug: { providerTrace: "raw" },
        },
        companyId,
      );
      if (!("id" in result))
        throw new Error(result.message ?? t("loc.g24.traceRerunSkipped"));
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.issues.runs(issueId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.issues.liveRuns(issueId),
      });
    },
    onError: (error) =>
      pushToast({
        get title() { return t("loc.g24.traceRerunNotStarted"); },
        body:
          error instanceof Error
            ? error.message
            : t("loc.g24.traceRerunFailed"),
        tone: "error",
        dedupeKey: `provider-trace-rerun:${issueId}`,
      }),
  });

  return (
    <IssueRunLedgerContent
      runs={runs ?? []}
      liveRuns={liveRuns}
      activeRun={activeRun}
      issueStatus={issueStatus}
      childIssues={childIssues}
      agentMap={agentMap}
      activityEvents={activityEvents}
      renderActivityEvent={renderActivityEvent}
      resolveUserLabel={resolveUserLabel}
      pendingWatchdogDecision={watchdogDecision.variables?.decision ?? null}
      canRecordWatchdogDecisions={canBoardRecordWatchdogDecision(
        companyId,
        boardAccess,
      )}
      watchdogDecisionError={watchdogDecisionError}
      onWatchdogDecision={(input) => watchdogDecision.mutate(input)}
      onRerunWithTrace={
        canInspectProviderTrace
          ? (run) => rerunWithTrace.mutate(run)
          : undefined
      }
      providerTraceMetadata={providerTraceMetadata}
    />
  );
}

export function IssueRunLedgerContent({
  runs,
  liveRuns,
  activeRun,
  issueStatus,
  childIssues,
  agentMap,
  activityEvents,
  renderActivityEvent,
  resolveUserLabel,
  pendingWatchdogDecision,
  canRecordWatchdogDecisions = true,
  watchdogDecisionError,
  onWatchdogDecision,
  onRerunWithTrace,
  providerTraceMetadata = new Map(),
}: IssueRunLedgerContentProps) {
  const [inspectedRun, setInspectedRun] = useState<LedgerRun | null>(null);
  const [expandedWinnerIds, setExpandedWinnerIds] = useState<Record<string, boolean>>({});
  const ledgerRuns = useMemo(
    () => mergeRuns(runs, liveRuns, activeRun),
    [activeRun, liveRuns, runs],
  );
  const recoveryIndex = useMemo(
    () => indexRecoveredRetryRuns(ledgerRuns, (run) => run.runId, { sameScope: true }),
    [ledgerRuns],
  );
  useEffect(() => {
    if (inspectedRun || typeof window === "undefined") return;
    const requestedRunId = new URLSearchParams(window.location.search).get("inspectRun");
    if (!requestedRunId) return;
    const requestedRun = ledgerRuns.find((run) => run.runId === requestedRunId);
    if (requestedRun) setInspectedRun(requestedRun);
  }, [inspectedRun, ledgerRuns]);
  const latestRun = ledgerRuns[0] ?? null;
  const latestSilentRun = useMemo(
    () =>
      ledgerRuns.find(
        (run) =>
          isActiveRun(run) &&
          (run.outputSilence?.level === "critical" ||
            run.outputSilence?.level === "suspicious"),
      ) ?? null,
    [ledgerRuns],
  );
  const children = childIssueSummary(childIssues);
  const canRenderActivityEvents = Boolean(renderActivityEvent);
  const feedItems = useMemo<LedgerFeedItem[]>(() => {
    const items: LedgerFeedItem[] = [];
    for (const run of ledgerRuns) {
      if (recoveryIndex.recoveredByRunId.has(run.runId)) continue;
      items.push({
        kind: "run",
        id: run.runId,
        timestamp: run.startedAt ?? run.createdAt,
        run,
      });
    }
    if (canRenderActivityEvents) {
      for (const event of activityEvents ?? []) {
        items.push({
          kind: "activity",
          id: event.id,
          timestamp:
            event.createdAt instanceof Date
              ? event.createdAt.toISOString()
              : String(event.createdAt),
          event,
        });
      }
    }
    return items.sort((a, b) => {
      const aTime = new Date(a.timestamp).getTime();
      const bTime = new Date(b.timestamp).getTime();
      if (aTime !== bTime) return bTime - aTime;
      if (a.kind !== b.kind) return a.kind === "run" ? -1 : 1;
      return b.id.localeCompare(a.id);
    });
  }, [activityEvents, canRenderActivityEvents, ledgerRuns, recoveryIndex.recoveredByRunId]);

  return (
    <section className="space-y-3" aria-label={t("loc.g24.taskRunLedger")}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-muted-foreground">
            {t("loc.g24.runLedger")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {latestRun
              ? runSummary(latestRun, agentMap)
              : issueStatus === "in_progress"
                ? t("loc.g24.waitingForFirstRunRecord")
                : t("loc.g24.noRunsLinkedYet")}
          </p>
        </div>
        {latestRun ? (
          <Link
            to={`/agents/${latestRun.agentId}/runs/${latestRun.runId}`}
            className="shrink-0 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {t("loc.g24.latestRun")}
          </Link>
        ) : null}
      </div>

      {children.total > 0 ? (
        <div className="rounded-md border border-border/70 px-3 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-foreground">{t("loc.g24.childWork")}</span>
            <span className="text-muted-foreground">
              {children.active.length > 0
                ? t("loc.g24.childWorkActiveSummary", {
                    active: children.active.length,
                    done: children.done,
                    cancelled: children.cancelled,
                  })
                : t("loc.g24.childWorkAllTerminalSummary", {
                    total: children.total,
                    done: children.done,
                    cancelled: children.cancelled,
                  })}
            </span>
          </div>
          {children.active.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {children.active.slice(0, 4).map((child) => (
                <Link
                  key={child.id}
                  to={`/issues/${child.identifier ?? child.id}`}
                  className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-(length:--text-micro) hover:bg-accent/40"
                >
                  <span className="shrink-0 font-mono text-muted-foreground">
                    {child.identifier ?? child.id.slice(0, 8)}
                  </span>
                  <span className={cn("truncate", ANALYTICS_WORK_CONTENT_CLASS)}>{child.title}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {statusLabel(child.status)}
                  </span>
                </Link>
              ))}
              {children.active.length > 4 ? (
                <span className="rounded-md border border-border px-2 py-1 text-(length:--text-micro) text-muted-foreground">
                  {t("loc.g24.moreCount", { count: children.active.length - 4 })}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {latestSilentRun?.outputSilence ? (
        <div
          className={cn(
            "rounded-md border px-3 py-2 text-xs",
            latestSilentRun.outputSilence.level === "critical"
              ? uiStyle("border-red-500/30 bg-red-500/10 text-red-900 dark:text-red-200", "border-destructive/30 bg-danger-surface text-destructive")
              : uiStyle("border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200", "border-warning/30 bg-warning-surface text-warning"),
          )}
        >
          <p className="font-medium">
            {latestSilentRun.outputSilence.level === "critical"
              ? t("loc.g24.criticalOutputSilence")
              : t("loc.g24.outputSilenceWatchdogWarning")}
          </p>
          <p className="mt-1">
            {t("loc.g24.latestRunSilentFor", {
              age:
                formatSilenceAge(latestSilentRun.outputSilence.silenceAgeMs) ??
                t("loc.g24.anExtendedPeriod"),
            })}
            {latestSilentRun.outputSilence.evaluationIssueIdentifier ? (
              <>
                {" "}
                {t("loc.g24.reviewContextPrefix")}{" "}
                <Link
                  to={`/issues/${latestSilentRun.outputSilence.evaluationIssueIdentifier}`}
                  className="font-medium underline underline-offset-2"
                >
                  {latestSilentRun.outputSilence.evaluationIssueIdentifier}
                </Link>{" "}
                {t("loc.g24.reviewContextSuffix")}
              </>
            ) : null}
          </p>
          <p className="mt-1">
            {latestSilentRun.outputSilence.evaluationIssueIdentifier
              ? t("loc.g24.informationalDelegatedRecovery")
              : t("loc.g24.informationalRecoveryTask")}
          </p>
          {onWatchdogDecision && canRecordWatchdogDecisions ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                className="rounded-md border border-border bg-background/80 px-2 py-1 text-(length:--text-micro) text-foreground hover:bg-background"
                onClick={() =>
                  onWatchdogDecision({
                    runId: latestSilentRun.runId,
                    decision: "continue",
                    evaluationIssueId:
                      latestSilentRun.outputSilence?.evaluationIssueId ?? null,
                  })
                }
                disabled={pendingWatchdogDecision != null}
              >
                {t("loc.g24.continueMonitoring")}
              </button>
              <button
                type="button"
                className="rounded-md border border-border bg-background/80 px-2 py-1 text-(length:--text-micro) text-foreground hover:bg-background"
                onClick={() =>
                  onWatchdogDecision({
                    runId: latestSilentRun.runId,
                    decision: "snooze",
                    evaluationIssueId:
                      latestSilentRun.outputSilence?.evaluationIssueId ?? null,
                    snoozedUntil: new Date(
                      Date.now() + 60 * 60 * 1000,
                    ).toISOString(),
                    reason: "Snoozed from issue run ledger",
                  })
                }
                disabled={pendingWatchdogDecision != null}
              >
                {t("loc.g24.snoozeOneHour")}
              </button>
              <button
                type="button"
                className="rounded-md border border-border bg-background/80 px-2 py-1 text-(length:--text-micro) text-foreground hover:bg-background"
                onClick={() =>
                  onWatchdogDecision({
                    runId: latestSilentRun.runId,
                    decision: "dismissed_false_positive",
                    evaluationIssueId:
                      latestSilentRun.outputSilence?.evaluationIssueId ?? null,
                    reason: "Dismissed from issue run ledger",
                  })
                }
                disabled={pendingWatchdogDecision != null}
              >
                {t("loc.g24.markFalsePositive")}
              </button>
            </div>
          ) : null}
          {watchdogDecisionError ? (
            <p className={`mt-2 rounded-md border ${uiStyle("border-red-500/30 bg-red-500/10 px-2 py-1 text-(length:--text-micro) text-red-900 dark:text-red-200", "border-destructive/30 bg-danger-surface px-2 py-1 text-(length:--text-micro) text-destructive")}`}>
              {watchdogDecisionError}
            </p>
          ) : null}
        </div>
      ) : null}

      {feedItems.length === 0 ? (
        <div className="rounded-md border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
          {renderActivityEvent
            ? t("loc.g24.emptyRunsAndActivity")
            : t("loc.g24.emptyHistoricalRuns")}
        </div>
      ) : (
        <div className="space-y-1.5">
          {feedItems.slice(0, 20).map((item) => {
            if (item.kind === "activity") {
              return (
                <div key={`activity:${item.id}`}>
                  {renderActivityEvent?.(item.event)}
                </div>
              );
            }
            const run = item.run;
            const healedAttempts = recoveryIndex.healedAttemptsByWinnerId.get(run.runId) ?? [];
            const hasActiveRetry = recoveryIndex.activeRetryByRunId.has(run.runId);
            const nextAction = run.execution ? run.execution.nextAction : run.nextAction;
            const agentQueue = isWaitingToStart(run) ? agentQueueWaitOf(run.execution) : null;
            const liveness = livenessCopyForRun(run, hasActiveRetry);
            const stopReason = stopReasonLabel(run);
            const duration = formatDuration(run.startedAt, run.finishedAt);
            const exhausted = hasExhaustedContinuation(run);
            const continuation = continuationLabel(run);
            const retryState = healedAttempts.length > 0 && run.status === "succeeded"
              ? null
              : describeRunRetryState(run);
            const agentName = compactAgentName(run, agentMap);
            const onBehalfOfLabel = run.responsibleUserId
              ? responsibleUserLabel(resolveUserLabel?.(run.responsibleUserId))
              : null;
            const denialCode = isResponsibleUserDenialCode(run.errorCode)
              ? run.errorCode
              : null;
            const sourceResolvedFold = readSourceResolvedWatchdogFold(
              run.resultJson,
            );
            return (
              <article
                key={`run:${run.runId}`}
                className="space-y-1.5 rounded-lg border border-border/60 px-3 py-2 text-xs text-muted-foreground"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-foreground">{t("common.run")}</span>
                  <Link
                    to={`/agents/${run.agentId}/runs/${run.runId}`}
                    className="min-w-0 max-w-full truncate font-mono text-foreground hover:underline"
                  >
                    {run.runId.slice(0, 8)}
                  </Link>
                  <span>{t("loc.g24.byAgent", { agentName })}</span>
                  {onBehalfOfLabel ? (
                    <span
                      data-testid="run-on-behalf-of"
                      className="min-w-0 max-w-full truncate text-muted-foreground"
                      title={t("loc.g24.actingOnBehalfOf", { name: onBehalfOfLabel })}
                    >
                      {t("loc.g24.onBehalfOf")}{" "}
                      <span className="text-foreground">{onBehalfOfLabel}</span>
                    </span>
                  ) : null}
                  <span className="rounded-md border border-border px-1.5 py-0.5 text-(length:--text-micro) capitalize text-muted-foreground">
                    {statusLabel(run.status)}
                  </span>
                  {run.isLive && !isWaitingToStart(run) ? (
                    <span className={`inline-flex items-center gap-1 rounded-md border ${uiStyle("border-blue-500/30 bg-blue-500/10 px-1.5 py-0.5 text-(length:--text-micro) text-blue-700 dark:text-blue-300", "border-info/30 bg-info-surface px-1.5 py-0.5 text-(length:--text-micro) text-info")}`}>
                      <span className={uiStyle("h-1.5 w-1.5 rounded-full bg-blue-500", "h-1.5 w-1.5 rounded-full bg-interactive")} />
                      {t("loc.g24.live")}
                    </span>
                  ) : null}
                  <ProviderTraceStatusBadge
                    trace={providerTraceMetadata.get(run.runId)}
                    requested={runRequestedProviderTrace(run.contextSnapshot)}
                    showOff
                  />
                  <span
                    className={cn(
                      "rounded-md border px-1.5 py-0.5 text-(length:--text-micro) font-medium",
                      liveness.tone,
                    )}
                    title={liveness.description}
                  >
                    {liveness.label}
                  </span>
                  {exhausted ? (
                    <span className={uiStyle("rounded-md border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 text-(length:--text-micro) font-medium text-red-700 dark:text-red-300", "rounded-md border border-destructive/30 bg-danger-surface px-1.5 py-0.5 text-(length:--text-micro) font-medium text-destructive")}>
                      {t("loc.g24.exhausted")}
                    </span>
                  ) : null}
                  {continuation ? (
                    <span className="text-(length:--text-micro) text-muted-foreground">
                      {continuation}
                    </span>
                  ) : null}
                  {retryState ? (
                    <span
                      className={cn(
                        "rounded-md border px-1.5 py-0.5 text-(length:--text-micro) font-medium",
                        retryState.tone,
                      )}
                    >
                      {retryState.badgeLabel}
                    </span>
                  ) : null}
                  {run.outputSilence &&
                  RUN_OUTPUT_SILENCE_COPY[run.outputSilence.level] ? (
                    <span
                      className={cn(
                        "rounded-md border px-1.5 py-0.5 text-(length:--text-micro) font-medium",
                        RUN_OUTPUT_SILENCE_COPY[run.outputSilence.level]?.tone,
                      )}
                    >
                      {RUN_OUTPUT_SILENCE_COPY[run.outputSilence.level]?.label}
                    </span>
                  ) : null}
                  {sourceResolvedFold ? <SourceResolvedFoldBadge /> : null}
                  <span className="ml-auto shrink-0">
                    {relativeTime(item.timestamp)}
                  </span>
                  <button
                    type="button"
                    className="rounded-md border border-border px-1.5 py-0.5 text-(length:--text-micro) text-foreground hover:bg-accent/40"
                    onClick={() => setInspectedRun(run)}
                  >
                    {t("loc.g24.inspectRun")}
                  </button>
                </div>

                <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                  <div className="min-w-0">
                    <span className="text-foreground">{t("loc.g24.elapsed")}</span>{" "}
                    {duration ?? t("loc.g24.unknownDuration")}
                  </div>
                  <div className="min-w-0">
                    <span className="text-foreground">{t("loc.g24.lastUsefulAction")}</span>{" "}
                    {lastUsefulActionLabel(run)}
                  </div>
                  <div className="min-w-0">
                    <span className="text-foreground">{t("common.stop")}</span>{" "}
                    {stopStatusLabel(run, stopReason)}
                  </div>
                </div>

                {retryState ? (
                  <div className={cn("rounded-md border border-border/70 bg-accent/20 px-2 py-2 text-xs leading-5 text-muted-foreground", ANALYTICS_MASK_CLASS)}>
                    {retryState.detail ? <p>{retryState.detail}</p> : null}
                    {retryState.secondary ? (
                      <p>{retryState.secondary}</p>
                    ) : null}
                    {retryState.retryOfRunId ? (
                      <p>
                        {t("loc.g24.retryOf")}{" "}
                        <Link
                          to={`/agents/${run.agentId}/runs/${retryState.retryOfRunId}`}
                          className="font-mono text-foreground hover:underline"
                        >
                          {retryState.retryOfRunId.slice(0, 8)}
                        </Link>
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {healedAttempts.length > 0 ? (
                  <RecoveredRetryDisclosure
                    count={healedAttempts.length}
                    expanded={Boolean(expandedWinnerIds[run.runId])}
                    onToggle={() =>
                      setExpandedWinnerIds((prev) => ({
                        ...prev,
                        [run.runId]: !prev[run.runId],
                      }))
                    }
                  >
                    {healedAttempts.map((attempt) => {
                      const attemptDuration = formatDuration(attempt.startedAt, attempt.finishedAt);
                      return (
                        <div
                          key={`healed:${attempt.runId}`}
                          className="flex flex-wrap items-center gap-1.5 rounded-md border border-border/50 bg-muted/15 px-2.5 py-1.5 text-(length:--text-micro) text-muted-foreground"
                        >
                          <span>{t("loc.g24.attempt")}</span>
                          <Link
                            to={`/agents/${attempt.agentId}/runs/${attempt.runId}`}
                            className="font-mono text-foreground hover:underline"
                          >
                            {attempt.runId.slice(0, 8)}
                          </Link>
                          <span>({statusLabel(attempt.status)})</span>
                          {attemptDuration ? <span>· {attemptDuration}</span> : null}
                          <span className="ml-auto shrink-0">
                            {relativeTime(attempt.startedAt ?? attempt.createdAt)}
                          </span>
                          <button
                            type="button"
                            className="rounded-md border border-border px-1.5 py-0.5 text-(length:--text-micro) text-foreground hover:bg-accent/40"
                            onClick={() => setInspectedRun(attempt)}
                          >
                            {t("loc.g24.inspectRun")}
                          </button>
                        </div>
                      );
                    })}
                  </RecoveredRetryDisclosure>
                ) : null}

                {run.livenessReason ? (
                  <p className="min-w-0 break-words text-xs leading-5 text-muted-foreground">
                    {run.livenessReason}
                  </p>
                ) : null}

                {denialCode ? (
                  <ResponsibleUserDenialNotice
                    code={denialCode}
                    userName={
                      run.responsibleUserId
                        ? resolveUserLabel?.(run.responsibleUserId)
                        : null
                    }
                  />
                ) : null}

                {agentQueue ? (
                  <AgentQueueWait queue={agentQueue} className="text-xs" />
                ) : nextAction ? (
                  <div className="min-w-0 rounded-md bg-accent/40 px-2 py-1.5 text-xs leading-5">
                    <span className="font-medium text-foreground">
                      {t("loc.g24.nextAction")}{" "}
                    </span>
                    <span className="break-words text-muted-foreground">
                      <ProviderLimitMessage>{nextAction}</ProviderLimitMessage>
                    </span>
                  </div>
                ) : null}
              </article>
            );
          })}
          {feedItems.length > 20 ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              {t("loc.g24.olderItemsNotShown", { count: feedItems.length - 20 })}
            </div>
          ) : null}
        </div>
      )}
      {inspectedRun ? (
        <RunnerInspector
          runId={inspectedRun.runId}
          run={inspectedRun}
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setInspectedRun(null);
          }}
          onRerunWithTrace={
            !["queued", "running"].includes(inspectedRun.status) &&
            onRerunWithTrace
              ? () => onRerunWithTrace(inspectedRun)
              : undefined
          }
        />
      ) : null}
    </section>
  );
}
