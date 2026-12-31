import type { RoutineDetail, RoutineTrigger } from "@paperclipai/shared";
import { t } from "@/i18n";
import { describeSchedule } from "@/components/ScheduleEditor";

export type RoutineAutomationState = "active" | "paused" | "draft" | "archived";

/** A routine without a default agent cannot run automatically, whatever its saved status. */
export function routineAutomationState(routine: Pick<RoutineDetail, "status" | "assigneeAgentId">): RoutineAutomationState {
  if (routine.status === "archived") return "archived";
  if (!routine.assigneeAgentId) return "draft";
  return routine.status === "active" ? "active" : "paused";
}

export const ROUTINE_STATE_LABELS: Record<RoutineAutomationState, string> = {
  get active() { return t("loc.g37.routineStateActive"); },
  paused: t("loc.g37.routineStatePaused"),
  get draft() { return t("loc.g37.routineStateDraft"); },
  archived: t("loc.g37.routineStateArchived"),
};

/** What a paused or draft routine skips; null when it would not run on its own anyway. */
export function routinePausedNotice({
  state,
  hasWebhooks,
  hasSchedule,
}: {
  state: RoutineAutomationState;
  hasWebhooks: boolean;
  hasSchedule: boolean;
}): string | null {
  if (state !== "paused" && state !== "draft") return null;
  if (hasWebhooks && hasSchedule) return t("loc.g37.pausedNoticeWebhooksAndSchedule");
  if (hasWebhooks) return t("loc.g37.pausedNoticeWebhooks");
  if (hasSchedule) return t("loc.g37.pausedNoticeSchedule");
  return null;
}

/** The line beside the status switch: when the routine runs next, or why it does not. */
export function routineStatusDetail({
  state,
  nextRun,
  hasEnabledWebhook,
  hasStandingCheck,
  now,
}: {
  state: RoutineAutomationState;
  nextRun: Date | null;
  hasEnabledWebhook: boolean;
  hasStandingCheck: boolean;
  now?: Date;
}): string | null {
  if (state === "draft") return null;
  if (state === "archived") return t("loc.g37.statusDetailArchived");
  if (state === "paused") return t("loc.g37.statusDetailPaused");
  if (nextRun) return t("loc.g37.statusDetailNextRun", { time: formatNextRun(nextRun, now) });
  if (hasEnabledWebhook) return t("loc.g37.statusDetailWebhook");
  if (hasStandingCheck) return t("loc.g37.statusDetailStandingCheck");
  return t("loc.g37.statusDetailManualOnly");
}

export function nextScheduledRun(triggers: readonly RoutineTrigger[]): Date | null {
  return triggers
    .filter((trigger) => trigger.kind === "schedule" && trigger.enabled && trigger.nextRunAt)
    .map((trigger) => new Date(trigger.nextRunAt as Date))
    .filter((date) => Number.isFinite(date.getTime()))
    .sort((left, right) => left.getTime() - right.getTime())[0] ?? null;
}

/** "today at 9:36 AM", "tomorrow at 2:00 PM", otherwise a short dated form. */
export function formatNextRun(date: Date, now: Date = new Date()): string {
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (days === 0) return t("loc.g37.todayAt", { time });
  if (days === 1) return t("loc.g37.tomorrowAt", { time });
  const day = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  return t("loc.g37.dateAtTime", { day, time });
}

export function describeScheduleTrigger(trigger: Pick<RoutineTrigger, "cronExpression">): string {
  return trigger.cronExpression ? describeSchedule(trigger.cronExpression) : t("loc.g37.scheduleFallback");
}

export function webhookTitle(trigger: Pick<RoutineTrigger, "signingMode" | "label">): string {
  const kind = trigger.signingMode === "github_hmac" ? t("loc.g37.githubWebhook") : t("loc.g37.webhook");
  return trigger.label ? `${kind} · ${trigger.label}` : kind;
}

export type WebhookHealth = "setup" | "testing" | "paused" | "rejected" | "receiving" | "waiting";

/** A webhook that went live before and was put back into test mode (it has a real delivery on record). */
export function webhookRetesting(trigger: Pick<RoutineTrigger, "setupPending" | "lastWebhookDelivery">): boolean {
  const delivery = trigger.lastWebhookDelivery;
  if (!trigger.setupPending || !delivery) return false;
  return delivery.test ? delivery.previous != null : true;
}

export function webhookHealth(trigger: RoutineTrigger): WebhookHealth {
  if (trigger.setupPending) return webhookRetesting(trigger) ? "testing" : "setup";
  if (!trigger.enabled) return "paused";
  if (trigger.lastWebhookDelivery?.status === "rejected") return "rejected";
  if (trigger.lastWebhookDelivery?.status === "received" && !trigger.lastWebhookDelivery.test) return "receiving";
  return "waiting";
}

export const WEBHOOK_HEALTH_LABELS: Record<WebhookHealth, string> = {
  get setup() { return t("loc.g37.webhookHealthSetup"); },
  testing: t("loc.g37.webhookHealthTesting"),
  get paused() { return t("loc.g37.webhookHealthPaused"); },
  rejected: t("loc.g37.webhookHealthRejected"),
  get receiving() { return t("loc.g37.webhookHealthReceiving"); },
  waiting: t("loc.g37.webhookHealthWaiting"),
};

/** Which status the webhook dialog shows; each key has one entry in WEBHOOK_STATUS_COPY. */
export type WebhookStatusKey =
  | WebhookHealth
  | "setup_testing"
  | "test_received"
  | "test_rejected"
  | "ignored_while_paused";

export function webhookStatusKey(
  trigger: RoutineTrigger,
  { routineActive, testing }: { routineActive: boolean; testing: boolean },
): WebhookStatusKey {
  const health = webhookHealth(trigger);
  // Only test deliveries count: a webhook put back into test mode still carries its last real delivery.
  const testDelivery = trigger.setupPending && trigger.lastWebhookDelivery?.test ? trigger.lastWebhookDelivery : null;
  if (testDelivery?.status === "received") return "test_received";
  if (testDelivery?.status === "rejected") return "test_rejected";
  if (!routineActive && health !== "setup" && health !== "testing") return "ignored_while_paused";
  if (health === "setup" && testing) return "setup_testing";
  return health;
}

export const WEBHOOK_STATUS_COPY: Record<WebhookStatusKey, { title: string; detail: string }> = {
  setup: { get title() { return t("loc.g37.webhookStatusWaitingTestTitle"); }, detail: t("loc.g37.webhookStatusSetupDetail") },
  setup_testing: {
    get title() { return t("loc.g37.webhookStatusWaitingTestTitle"); },
    detail: t("loc.g37.webhookStatusSetupTestingDetail"),
  },
  testing: {
    get title() { return t("loc.g37.webhookStatusTestingTitle"); },
    detail: t("loc.g37.webhookStatusTestingDetail"),
  },
  waiting: { get title() { return t("loc.g37.webhookStatusReadyTitle"); }, detail: t("loc.g37.webhookStatusReadyDetail") },
  receiving: { get title() { return t("loc.g37.webhookStatusReceivingTitle"); }, detail: t("loc.g37.webhookStatusReceivingDetail") },
  rejected: {
    get title() { return t("loc.g37.webhookStatusRejectedTitle"); },
    detail: t("loc.g37.webhookStatusRejectedDetail"),
  },
  test_rejected: {
    get title() { return t("loc.g37.webhookStatusRejectedTitle"); },
    detail: t("loc.g37.webhookStatusRejectedDetail"),
  },
  test_received: { get title() { return t("loc.g37.webhookStatusTestReceivedTitle"); }, detail: t("loc.g37.webhookStatusTestReceivedDetail") },
  ignored_while_paused: {
    get title() { return t("loc.g37.webhookStatusIgnoredPausedTitle"); },
    detail: t("loc.g37.webhookStatusIgnoredPausedDetail"),
  },
  paused: { get title() { return t("loc.g37.webhookStatusPausedTitle"); }, detail: t("loc.g37.webhookStatusPausedDetail") },
};

/** Plain-language lines for saved run rules that differ from the defaults. Empty for most routines. */
export function customRunRules(
  routine: Pick<RoutineDetail, "concurrencyPolicy" | "catchUpPolicy" | "activityGatePolicy" | "activityGateScope">,
): string[] {
  const rules: string[] = [];
  if (routine.concurrencyPolicy === "always_enqueue") rules.push(t("loc.g37.ruleAlwaysEnqueue"));
  if (routine.concurrencyPolicy === "skip_if_active") rules.push(t("loc.g37.ruleSkipIfActive"));
  if (routine.catchUpPolicy === "enqueue_missed_with_cap") rules.push(t("loc.g37.ruleCatchUpMissed"));
  if (routine.activityGatePolicy === "require_external_activity") {
    rules.push(
      routine.activityGateScope === "project"
        ? t("loc.g37.ruleActivityGateProject")
        : t("loc.g37.ruleActivityGateAny"),
    );
  }
  return rules;
}

/** First paragraph of the instructions; a leading heading keeps the paragraph under it. */
export function instructionsPreview(markdown: string): { preview: string; truncated: boolean } {
  const blocks = markdown.trim().split(/\n\s*\n/);
  if (blocks.length <= 1) return { preview: markdown.trim(), truncated: false };
  const take = /^#{1,6}\s/.test(blocks[0] ?? "") ? 2 : 1;
  return { preview: blocks.slice(0, take).join("\n\n"), truncated: blocks.length > take };
}
