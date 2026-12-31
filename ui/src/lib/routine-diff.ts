import type {
  EnvBinding,
  EnvSecretRefBinding,
  RoutineEnvConfig,
  RoutineRevision,
  RoutineRevisionSnapshotTriggerV1,
  RoutineVariable,
  SecretVersionSelector,
} from "@paperclipai/shared";
import type { DiffRow } from "@/lib/line-diff";
import type { TaskChatDiffLine } from "@/components/task-chat/task-chat-model";
import { t } from "@/i18n";

export type RoutineFieldChangeKind =
  | "schedule"
  | "status"
  | "assignee"
  | "project"
  | "priority"
  | "triggers"
  | "variables"
  | "secrets"
  | "title";

export interface RoutineFieldChange {
  key: string;
  label: string;
  kind: RoutineFieldChangeKind;
  before?: string | null;
  after?: string | null;
  mono?: boolean;
  detail?: string;
}

export interface RoutineHistoryFieldChange {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

export type NameLookup =
  | ReadonlyMap<string, { name: string }>
  | Readonly<Record<string, string>>;

export interface RoutineDiffLookups {
  agents?: NameLookup;
  projects?: NameLookup;
  secrets?: NameLookup;
}

export type EnvDiffCounts = {
  added: number;
  removed: number;
  changed: number;
  total: number;
};

function readLookup(id: string | null | undefined, lookup: NameLookup | undefined): string | null {
  if (!id || !lookup) return null;
  if (lookup instanceof Map) {
    return lookup.get(id)?.name ?? null;
  }
  const value = (lookup as Readonly<Record<string, string>>)[id];
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function resolveAgentName(agentId: string | null, lookup?: NameLookup): string {
  if (!agentId) return t("loc.g61.unassigned");
  return readLookup(agentId, lookup) ?? t("loc.g61.unknownAgent");
}

export function resolveProjectName(projectId: string | null, lookup?: NameLookup): string {
  if (!projectId) return t("loc.g61.noProject");
  return readLookup(projectId, lookup) ?? t("loc.g61.unknownProject");
}

export function formatRoutineStatusLabel(status: string): string {
  if (!status) return status;
  return status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ");
}

function formatHourMinute(hour: number, minute: number): string {
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const paddedMinute = String(minute).padStart(2, "0");
  return `${displayHour}:${paddedMinute} ${period}`;
}

export function formatCronCadence(cronExpression: string | null | undefined, timezone?: string | null): string | null {
  if (!cronExpression) return null;
  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length !== 5) return cronExpression.trim();
  const [min, hour, dom, mon, dow] = parts;
  const tzSuffix = timezone && timezone !== "UTC" ? ` ${timezone.split("/").pop()?.replaceAll("_", " ") ?? timezone}` : timezone === "UTC" ? " UTC" : "";

  if (dom === "*" && mon === "*" && dow === "*") {
    if (min === "*" && hour === "*") return t("loc.g61.cadenceEveryMinute");
    const everyMin = /^\*\/(\d+)$/.exec(min);
    if (everyMin && hour === "*") return t("loc.g61.cadenceEveryNMinutes", { minutes: everyMin[1] });
    if (min === "0" && hour === "*") return t("loc.g61.cadenceEveryHour");
    const everyHour = /^\*\/(\d+)$/.exec(hour);
    if (min === "0" && everyHour) return t("loc.g61.cadenceEveryNHours", { hours: everyHour[1] });
    if (/^\d+$/.test(min) && /^\d+$/.test(hour)) {
      return t("loc.g61.cadenceDailyAt", { time: `${formatHourMinute(Number(hour), Number(min))}${tzSuffix}` });
    }
  }
  if (dom === "*" && mon === "*" && dow === "1-5" && /^\d+$/.test(min) && /^\d+$/.test(hour)) {
    return t("loc.g61.cadenceWeekdaysAt", { time: `${formatHourMinute(Number(hour), Number(min))}${tzSuffix}` });
  }
  return [cronExpression.trim(), timezone].filter(Boolean).join(" · ");
}

export function summarizeRoutineCadence(triggers: readonly RoutineRevisionSnapshotTriggerV1[]): string | null {
  const scheduleTrigger = triggers.find((t) => t.kind === "schedule" && t.enabled) ?? triggers.find((t) => t.kind === "schedule");
  if (!scheduleTrigger) return null;
  return formatCronCadence(scheduleTrigger.cronExpression, scheduleTrigger.timezone);
}

export function summarizeTriggerSnapshot(trigger: RoutineRevisionSnapshotTriggerV1): string {
  if (trigger.kind === "schedule") {
    return [trigger.cronExpression, trigger.timezone].filter(Boolean).join(" · ");
  }
  if (trigger.kind === "webhook") {
    const replay = trigger.replayWindowSec != null
      ? t("loc.g61.webhookReplayWindow", { seconds: trigger.replayWindowSec })
      : "";
    return [trigger.signingMode, replay].filter(Boolean).join(" · ");
  }
  if (trigger.kind === "heartbeat") return t("loc.g61.standingCheckEachWakeup");
  return "API";
}

export function formatVariableDefault(variable: RoutineVariable): string {
  if (variable.defaultValue == null) return "—";
  return String(variable.defaultValue);
}

export function summarizeVariables(variables: readonly RoutineVariable[]): string {
  if (variables.length === 0) return t("loc.g61.noneParens");
  return variables
    .map((variable) => `${variable.name}=${formatVariableDefault(variable)}`)
    .join(", ");
}

export function normalizeEnv(env: RoutineEnvConfig | null): Record<string, EnvBinding> {
  if (!env) return {};
  return env;
}

export function envBindingKind(binding: EnvBinding): "plain" | "secret_ref" {
  if (typeof binding === "string") return "plain";
  if (binding && typeof binding === "object" && "type" in binding && binding.type === "secret_ref") {
    return "secret_ref";
  }
  return "plain";
}

export function asSecretRef(binding: EnvBinding): EnvSecretRefBinding | null {
  if (typeof binding === "string") return null;
  if (binding && typeof binding === "object" && "type" in binding && binding.type === "secret_ref") {
    return binding;
  }
  return null;
}

function formatVersionSelector(version: SecretVersionSelector | undefined): string {
  if (version == null || version === "latest") return t("loc.g61.versionLatest");
  return `v${version}`;
}

export function describeSecretRef(ref: EnvSecretRefBinding, secrets?: NameLookup): string {
  const name = readLookup(ref.secretId, secrets) ?? t("loc.g61.missingSecret");
  return `${name} ${formatVersionSelector(ref.version)}`;
}

export function describeEnvBinding(binding: EnvBinding | undefined, secrets?: NameLookup): string {
  if (binding === undefined) return "—";
  const ref = asSecretRef(binding);
  if (ref) return `secret_ref → ${describeSecretRef(ref, secrets)}`;
  return t("loc.g61.plainSet");
}

export function summarizeEnv(env: RoutineEnvConfig | null): string {
  const entries = Object.entries(normalizeEnv(env));
  if (entries.length === 0) return "";
  const secretCount = entries.filter(([, binding]) => envBindingKind(binding) === "secret_ref").length;
  const keys = entries.length === 1
    ? t("loc.g61.envKeyCountOne", { count: entries.length })
    : t("loc.g61.envKeyCountMany", { count: entries.length });
  if (secretCount === 0) return keys;
  return t("loc.g61.envSummaryWithSecrets", { keys, secrets: secretCount });
}

export function summarizeEnvDiffCounts(
  current: RoutineEnvConfig | null,
  target: RoutineEnvConfig | null,
): EnvDiffCounts {
  const currentRec = normalizeEnv(current);
  const targetRec = normalizeEnv(target);
  let added = 0;
  let removed = 0;
  let changed = 0;
  const keys = new Set<string>([...Object.keys(currentRec), ...Object.keys(targetRec)]);
  for (const key of keys) {
    const inCurrent = key in currentRec;
    const inTarget = key in targetRec;
    if (inTarget && !inCurrent) {
      added += 1;
      continue;
    }
    if (!inTarget && inCurrent) {
      removed += 1;
      continue;
    }
    if (JSON.stringify(currentRec[key]) !== JSON.stringify(targetRec[key])) {
      changed += 1;
    }
  }
  return { added, removed, changed, total: added + removed + changed };
}

export function formatEnvDiffCounts(counts: EnvDiffCounts): string {
  const parts: string[] = [];
  if (counts.added > 0) parts.push(t(counts.added === 1 ? "loc.g61.envDiffAddedOne" : "loc.g61.envDiffAddedMany", { count: counts.added }));
  if (counts.removed > 0) parts.push(t(counts.removed === 1 ? "loc.g61.envDiffRemovedOne" : "loc.g61.envDiffRemovedMany", { count: counts.removed }));
  if (counts.changed > 0) parts.push(t(counts.changed === 1 ? "loc.g61.envDiffChangedOne" : "loc.g61.envDiffChangedMany", { count: counts.changed }));
  return parts.join(", ");
}

export function collectWebhookTriggerDifferences(
  target: RoutineRevision,
  current: RoutineRevision,
): string[] {
  const currentIds = new Set(current.snapshot.triggers.map((t) => t.id));
  return target.snapshot.triggers
    .filter((trigger) => trigger.kind === "webhook" && !currentIds.has(trigger.id))
    .map((trigger) => trigger.label ?? "webhook");
}

export function collectRoutineRestoreWarnings(
  target: RoutineRevision | null,
  current: RoutineRevision,
): string[] {
  if (!target) return [];
  const warnings: string[] = [];
  const recreatedWebhooks = collectWebhookTriggerDifferences(target, current);
  for (const label of recreatedWebhooks) {
    warnings.push(t("loc.g61.webhookRecreatedWarning", { label }));
  }
  const envCounts = summarizeEnvDiffCounts(
    current.snapshot.routine.env ?? null,
    target.snapshot.routine.env ?? null,
  );
  if (envCounts.total > 0) {
    warnings.push(t("loc.g61.envBindingsRevertWarning", { changes: formatEnvDiffCounts(envCounts) }));
  }
  return warnings;
}

function describeSnapshotField(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function computeRoutineFieldChanges(
  left: RoutineRevision,
  right: RoutineRevision,
  lookups: RoutineDiffLookups = {},
): RoutineFieldChange[] {
  const oldRoutine = left.snapshot.routine;
  const newRoutine = right.snapshot.routine;
  const changes: RoutineFieldChange[] = [];

  if (oldRoutine.title !== newRoutine.title) {
    changes.push({
      key: "title",
      get label() { return t("loc.g61.fieldTitle"); },
      kind: "title",
      before: oldRoutine.title,
      after: newRoutine.title,
    });
  }
  if (oldRoutine.status !== newRoutine.status) {
    changes.push({
      key: "status",
      get label() { return t("loc.g61.fieldStatus"); },
      kind: "status",
      before: formatRoutineStatusLabel(oldRoutine.status),
      after: formatRoutineStatusLabel(newRoutine.status),
    });
  }
  if (oldRoutine.priority !== newRoutine.priority) {
    changes.push({
      key: "priority",
      get label() { return t("loc.g61.fieldPriority"); },
      kind: "priority",
      before: formatRoutineStatusLabel(oldRoutine.priority),
      after: formatRoutineStatusLabel(newRoutine.priority),
    });
  }
  if (oldRoutine.assigneeAgentId !== newRoutine.assigneeAgentId) {
    changes.push({
      key: "assigneeAgentId",
      get label() { return t("loc.g61.fieldAssignee"); },
      kind: "assignee",
      before: resolveAgentName(oldRoutine.assigneeAgentId, lookups.agents),
      after: resolveAgentName(newRoutine.assigneeAgentId, lookups.agents),
    });
  }
  if (oldRoutine.projectId !== newRoutine.projectId) {
    changes.push({
      key: "projectId",
      get label() { return t("loc.g61.fieldProject"); },
      kind: "project",
      before: resolveProjectName(oldRoutine.projectId, lookups.projects),
      after: resolveProjectName(newRoutine.projectId, lookups.projects),
    });
  }
  if (oldRoutine.concurrencyPolicy !== newRoutine.concurrencyPolicy) {
    changes.push({
      key: "concurrencyPolicy",
      get label() { return t("loc.g61.fieldConcurrency"); },
      kind: "status",
      before: oldRoutine.concurrencyPolicy.replaceAll("_", " "),
      after: newRoutine.concurrencyPolicy.replaceAll("_", " "),
    });
  }
  if (oldRoutine.catchUpPolicy !== newRoutine.catchUpPolicy) {
    changes.push({
      key: "catchUpPolicy",
      get label() { return t("loc.g61.fieldCatchUp"); },
      kind: "status",
      before: oldRoutine.catchUpPolicy.replaceAll("_", " "),
      after: newRoutine.catchUpPolicy.replaceAll("_", " "),
    });
  }
  const oldActivityGatePolicy = oldRoutine.activityGatePolicy ?? "always";
  const newActivityGatePolicy = newRoutine.activityGatePolicy ?? "always";
  if (oldActivityGatePolicy !== newActivityGatePolicy) {
    changes.push({
      key: "activityGatePolicy",
      get label() { return t("loc.g61.fieldActivityGate"); },
      kind: "status",
      before: oldActivityGatePolicy.replaceAll("_", " "),
      after: newActivityGatePolicy.replaceAll("_", " "),
    });
  }
  const oldActivityGateScope = oldRoutine.activityGateScope ?? "company";
  const newActivityGateScope = newRoutine.activityGateScope ?? "company";
  if (oldActivityGateScope !== newActivityGateScope) {
    changes.push({
      key: "activityGateScope",
      get label() { return t("loc.g61.fieldActivityGateScope"); },
      kind: "status",
      before: oldActivityGateScope.replaceAll("_", " "),
      after: newActivityGateScope.replaceAll("_", " "),
    });
  }
  if (oldRoutine.goalId !== newRoutine.goalId) {
    changes.push({
      key: "goalId",
      get label() { return t("loc.g61.fieldGoal"); },
      kind: "project",
      before: oldRoutine.goalId ?? t("loc.g61.noneValue"),
      after: newRoutine.goalId ?? t("loc.g61.noneValue"),
      mono: Boolean(oldRoutine.goalId || newRoutine.goalId),
    });
  }
  if (oldRoutine.parentIssueId !== newRoutine.parentIssueId) {
    changes.push({
      key: "parentIssueId",
      get label() { return t("loc.g61.fieldParentIssue"); },
      kind: "project",
      before: oldRoutine.parentIssueId ?? t("loc.g61.noneValue"),
      after: newRoutine.parentIssueId ?? t("loc.g61.noneValue"),
      mono: Boolean(oldRoutine.parentIssueId || newRoutine.parentIssueId),
    });
  }
  if (oldRoutine.responsibleUserId !== newRoutine.responsibleUserId) {
    changes.push({
      key: "responsibleUserId",
      get label() { return t("loc.g61.fieldResponsiblePerson"); },
      kind: "assignee",
      before: oldRoutine.responsibleUserId ?? t("loc.g61.noneValue"),
      after: newRoutine.responsibleUserId ?? t("loc.g61.noneValue"),
    });
  }
  if (JSON.stringify(oldRoutine.variables) !== JSON.stringify(newRoutine.variables)) {
    changes.push({
      key: "variables",
      get label() { return t("loc.g61.fieldVariables"); },
      kind: "variables",
      before: summarizeVariables(oldRoutine.variables),
      after: summarizeVariables(newRoutine.variables),
      mono: true,
    });
  }

  // Env & secret bindings (never expose raw secret values)
  const oldRec = normalizeEnv(oldRoutine.env ?? null);
  const newRec = normalizeEnv(newRoutine.env ?? null);
  const envKeys = [...new Set([...Object.keys(oldRec), ...Object.keys(newRec)])].sort();
  for (const key of envKeys) {
    const oldBinding = oldRec[key];
    const newBinding = newRec[key];
    const inOld = key in oldRec;
    const inNew = key in newRec;
    if (inNew && !inOld) {
      changes.push({
        key: `env:${key}`,
        get label() { return t("loc.g61.envFieldLabel", { key }); },
        kind: "secrets",
        before: null,
        get after() { return t("loc.g61.addedWithValue", { value: describeEnvBinding(newBinding, lookups.secrets) }); },
        mono: true,
      });
      continue;
    }
    if (!inNew && inOld) {
      changes.push({
        key: `env:${key}`,
        get label() { return t("loc.g61.envFieldLabel", { key }); },
        kind: "secrets",
        before: describeEnvBinding(oldBinding, lookups.secrets),
        get after() { return t("loc.g61.removed"); },
        mono: true,
      });
      continue;
    }
    if (JSON.stringify(oldBinding) === JSON.stringify(newBinding)) continue;
    const oldKind = envBindingKind(oldBinding);
    const newKind = envBindingKind(newBinding);
    if (oldKind === "plain" && newKind === "plain") {
      changes.push({
        key: `env:${key}`,
        get label() { return t("loc.g61.envFieldLabel", { key }); },
        kind: "secrets",
        get before() { return t("loc.g61.plainSet"); },
        after: t("loc.g61.plainChanged"),
        mono: true,
      });
      continue;
    }
    changes.push({
      key: `env:${key}`,
      get label() { return t("loc.g61.envFieldLabel", { key }); },
      kind: "secrets",
      before: describeEnvBinding(oldBinding, lookups.secrets),
      after: describeEnvBinding(newBinding, lookups.secrets),
      mono: true,
    });
  }

  // Triggers (schedule triggers get friendly cadence + cron detail)
  const byId = new Map<string, { old?: RoutineRevisionSnapshotTriggerV1; next?: RoutineRevisionSnapshotTriggerV1 }>();
  for (const trigger of left.snapshot.triggers) byId.set(trigger.id, { old: trigger });
  for (const trigger of right.snapshot.triggers) {
    const existing = byId.get(trigger.id) ?? {};
    byId.set(trigger.id, { ...existing, next: trigger });
  }
  for (const [id, pair] of byId) {
    if (pair.old && !pair.next) {
      const isSchedule = pair.old.kind === "schedule";
      changes.push({
        key: `trigger:${id}`,
        label: isSchedule ? t("loc.g61.fieldSchedule") : t("loc.g61.fieldTrigger"),
        kind: isSchedule ? "schedule" : "triggers",
        before: isSchedule
          ? formatCronCadence(pair.old.cronExpression, pair.old.timezone) ?? summarizeTriggerSnapshot(pair.old)
          : `${pair.old.label ?? pair.old.kind} (${summarizeTriggerSnapshot(pair.old)})`,
        get after() { return t("loc.g61.removed"); },
      });
    } else if (!pair.old && pair.next) {
      const isSchedule = pair.next.kind === "schedule";
      changes.push({
        key: `trigger:${id}`,
        label: isSchedule ? t("loc.g61.fieldSchedule") : t("loc.g61.fieldTrigger"),
        kind: isSchedule ? "schedule" : "triggers",
        before: null,
        after: isSchedule
          ? formatCronCadence(pair.next.cronExpression, pair.next.timezone) ?? summarizeTriggerSnapshot(pair.next)
          : t("loc.g61.triggerAddedWithSummary", {
            label: pair.next.label ?? pair.next.kind,
            summary: summarizeTriggerSnapshot(pair.next),
          }),
        ...(isSchedule && pair.next.cronExpression ? { detail: pair.next.cronExpression } : {}),
      });
    } else if (pair.old && pair.next) {
      const oldSummary = summarizeTriggerSnapshot(pair.old);
      const newSummary = summarizeTriggerSnapshot(pair.next);
      if (oldSummary !== newSummary || pair.old.enabled !== pair.next.enabled) {
        const isSchedule = pair.next.kind === "schedule";
        const oldText = isSchedule
          ? formatCronCadence(pair.old.cronExpression, pair.old.timezone) ?? oldSummary
          : oldSummary;
        const newText = isSchedule
          ? formatCronCadence(pair.next.cronExpression, pair.next.timezone) ?? newSummary
          : newSummary;
        const statusChanged = pair.old.enabled !== pair.next.enabled;
        changes.push({
          key: `trigger:${id}`,
          label: isSchedule
            ? t("loc.g61.fieldSchedule")
            : t("loc.g61.triggerWithName", { name: pair.next.label ?? pair.next.kind }),
          kind: isSchedule ? "schedule" : "triggers",
          before: statusChanged
            ? t("loc.g61.triggerWithState", {
              text: oldText,
              state: pair.old.enabled ? t("loc.g61.enabled") : t("loc.g61.disabled"),
            })
            : oldText,
          after: statusChanged
            ? t("loc.g61.triggerWithState", {
              text: newText,
              state: pair.next.enabled ? t("loc.g61.enabled") : t("loc.g61.disabled"),
            })
            : newText,
          ...(isSchedule && pair.next.cronExpression ? { detail: pair.next.cronExpression } : {}),
        });
      }
    }
  }

  return changes;
}

export function computeRoutineHistoryFieldChanges(
  left: RoutineRevision,
  right: RoutineRevision,
  lookups: RoutineDiffLookups = {},
): RoutineHistoryFieldChange[] {
  const oldRoutine = left.snapshot.routine;
  const newRoutine = right.snapshot.routine;
  const changes: RoutineHistoryFieldChange[] = [];
  const compareScalar = (
    label: string,
    oldVal: unknown,
    newVal: unknown,
    transform: (value: unknown) => string = describeSnapshotField,
  ) => {
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes.push({ field: label, oldValue: transform(oldVal), newValue: transform(newVal) });
    }
  };
  compareScalar(t("loc.g61.fieldTitle"), oldRoutine.title, newRoutine.title);
  compareScalar(t("loc.g61.fieldPriority"), oldRoutine.priority, newRoutine.priority);
  compareScalar(
    t("loc.g61.fieldDefaultAgent"),
    resolveAgentName(oldRoutine.assigneeAgentId, lookups.agents),
    resolveAgentName(newRoutine.assigneeAgentId, lookups.agents),
  );
  compareScalar(
    t("loc.g61.fieldProject"),
    resolveProjectName(oldRoutine.projectId, lookups.projects),
    resolveProjectName(newRoutine.projectId, lookups.projects),
  );
  compareScalar(t("loc.g61.fieldConcurrency"), oldRoutine.concurrencyPolicy, newRoutine.concurrencyPolicy);
  compareScalar(t("loc.g61.fieldCatchUp"), oldRoutine.catchUpPolicy, newRoutine.catchUpPolicy);
  compareScalar(t("loc.g61.fieldStatus"), oldRoutine.status, newRoutine.status);
  if (JSON.stringify(oldRoutine.variables) !== JSON.stringify(newRoutine.variables)) {
    changes.push({
      get field() { return t("loc.g61.fieldVariables"); },
      oldValue: summarizeVariables(oldRoutine.variables),
      newValue: summarizeVariables(newRoutine.variables),
    });
  }

  const oldRec = normalizeEnv(oldRoutine.env ?? null);
  const newRec = normalizeEnv(newRoutine.env ?? null);
  const sortedKeys = [...new Set([...Object.keys(oldRec), ...Object.keys(newRec)])].sort();
  for (const key of sortedKeys) {
    const oldBinding = oldRec[key];
    const newBinding = newRec[key];
    const inOld = key in oldRec;
    const inNew = key in newRec;
    if (inNew && !inOld) {
      changes.push({ get field() { return t("loc.g61.historyEnvAdded", { key }); }, oldValue: "—", newValue: describeEnvBinding(newBinding, lookups.secrets) });
      continue;
    }
    if (!inNew && inOld) {
      changes.push({ get field() { return t("loc.g61.historyEnvRemoved", { key }); }, oldValue: describeEnvBinding(oldBinding, lookups.secrets), newValue: "—" });
      continue;
    }
    if (JSON.stringify(oldBinding) === JSON.stringify(newBinding)) continue;
    const oldKind = envBindingKind(oldBinding);
    const newKind = envBindingKind(newBinding);
    if (oldKind !== newKind) {
      changes.push({
        get field() { return t("loc.g61.historyEnvBindingKind", { key }); },
        oldValue: describeEnvBinding(oldBinding, lookups.secrets),
        newValue: describeEnvBinding(newBinding, lookups.secrets),
      });
      continue;
    }
    if (newKind === "secret_ref") {
      const oldRef = asSecretRef(oldBinding)!;
      const newRef = asSecretRef(newBinding)!;
      if (oldRef.secretId !== newRef.secretId) {
        changes.push({
          get field() { return t("loc.g61.historyEnvSecret", { key }); },
          oldValue: describeEnvBinding(oldBinding, lookups.secrets),
          newValue: describeEnvBinding(newBinding, lookups.secrets),
        });
        continue;
      }
      changes.push({
        get field() { return t("loc.g61.historyEnvVersion", { key }); },
        oldValue: describeSecretRef(oldRef, lookups.secrets),
        newValue: describeSecretRef(newRef, lookups.secrets),
      });
      continue;
    }
    changes.push({
      get field() { return t("loc.g61.historyEnvValue", { key }); },
      oldValue: t("loc.g61.plainSet"),
      get newValue() { return t("loc.g61.plainChanged"); },
    });
  }

  const byId = new Map<string, { old?: RoutineRevisionSnapshotTriggerV1; next?: RoutineRevisionSnapshotTriggerV1 }>();
  for (const trigger of left.snapshot.triggers) byId.set(trigger.id, { old: trigger });
  for (const trigger of right.snapshot.triggers) {
    const existing = byId.get(trigger.id) ?? {};
    byId.set(trigger.id, { ...existing, next: trigger });
  }
  for (const [, pair] of byId) {
    const oldTrigger = pair.old;
    const nextTrigger = pair.next;
    if (oldTrigger && !nextTrigger) {
      changes.push({
        get field() { return t("loc.g61.historyTriggerRemoved", { label: oldTrigger.label ?? oldTrigger.kind }); },
        oldValue: summarizeTriggerSnapshot(oldTrigger),
        newValue: null,
      });
    } else if (!oldTrigger && nextTrigger) {
      changes.push({
        get field() { return t("loc.g61.historyTriggerAdded", { label: nextTrigger.label ?? nextTrigger.kind }); },
        oldValue: null,
        newValue: summarizeTriggerSnapshot(nextTrigger),
      });
    } else if (oldTrigger && nextTrigger) {
      const oldSummary = summarizeTriggerSnapshot(oldTrigger);
      const newSummary = summarizeTriggerSnapshot(nextTrigger);
      if (oldSummary !== newSummary || oldTrigger.enabled !== nextTrigger.enabled) {
        changes.push({
          get field() { return t("loc.g61.triggerWithName", { name: nextTrigger.label ?? nextTrigger.kind }); },
          oldValue: t("loc.g61.triggerWithState", {
            text: oldSummary,
            state: oldTrigger.enabled ? t("loc.g61.enabled") : t("loc.g61.disabled"),
          }),
          get newValue() { return t("loc.g61.triggerWithState", {
            text: newSummary,
            state: nextTrigger.enabled ? t("loc.g61.enabled") : t("loc.g61.disabled"),
          }); },
        });
      }
    }
  }
  return changes;
}

export function toUnifiedDiffLines(
  rows: readonly DiffRow[],
  options: { collapseUnchanged: boolean; contextRadius?: number },
): { lines: TaskChatDiffLine[]; added: number; removed: number; hasCollapsedContext: boolean } {
  const contextRadius = options.contextRadius ?? 2;
  let added = 0;
  let removed = 0;
  for (const row of rows) {
    if (row.kind === "added") added += 1;
    if (row.kind === "removed") removed += 1;
  }

  if (!options.collapseUnchanged) {
    const allLines: TaskChatDiffLine[] = rows.map((row) => ({
      kind: row.kind === "added" ? "add" : row.kind === "removed" ? "remove" : "context",
      text: row.text,
    }));
    return { lines: allLines, added, removed, hasCollapsedContext: false };
  }

  const changedIndices: number[] = [];
  rows.forEach((row, index) => {
    if (row.kind !== "context") changedIndices.push(index);
  });

  if (changedIndices.length === 0) {
    return { lines: [], added: 0, removed: 0, hasCollapsedContext: false };
  }

  const ranges: Array<{ start: number; end: number }> = [];
  for (const idx of changedIndices) {
    const start = Math.max(0, idx - contextRadius);
    const end = Math.min(rows.length - 1, idx + contextRadius);
    const prev = ranges[ranges.length - 1];
    if (prev && start <= prev.end + 1) {
      prev.end = Math.max(prev.end, end);
    } else {
      ranges.push({ start, end });
    }
  }

  const lines: TaskChatDiffLine[] = [];
  let hasCollapsedContext = ranges[0].start > 0 || ranges[ranges.length - 1].end < rows.length - 1;
  if (ranges.length > 1) hasCollapsedContext = true;

  for (const range of ranges) {
    const firstRow = rows[range.start];
    const lineNum = firstRow.newLineNumber ?? firstRow.oldLineNumber ?? 1;
    if (hasCollapsedContext) {
      lines.push({
        kind: "hunk",
        text: `@@ -${firstRow.oldLineNumber ?? lineNum},1 +${lineNum},1 @@`,
      });
    }
    for (let i = range.start; i <= range.end; i += 1) {
      const row = rows[i];
      lines.push({
        kind: row.kind === "added" ? "add" : row.kind === "removed" ? "remove" : "context",
        text: row.text,
      });
    }
  }

  return { lines, added, removed, hasCollapsedContext };
}
