import type {
  WorkspaceOperation,
  WorkspaceReadiness,
  WorkspaceReadinessState,
  WorkspaceRuntimeService,
} from "@paperclipai/shared";
import { t } from "@/i18n";

/**
 * Derives the workspace access state the UI shows (PAP-17572).
 *
 * The board cannot read a cloned workspace's protected health directly, so state
 * comes from three server-side facts it *can* see: the live runtime rows, the
 * workspace operation log, and the readiness the control plane reported when it
 * last tried to mint a login handoff.
 *
 * Every state carries one concrete next action. The failure this replaces was a
 * generic "Load failed" (or worse, a green badge) that told an operator nothing
 * about whether to wait, start, repair, or read a log.
 */

export type WorkspaceAccessActionKind =
  | "open"
  | "start"
  | "repair"
  | "view_logs"
  /** Nothing to do but wait for a running operation. */
  | "wait";

export type WorkspaceAccessAction = {
  kind: WorkspaceAccessActionKind;
  label: string;
};

export type WorkspaceAccessNotice = {
  title: string;
  description: string;
  action: WorkspaceAccessAction;
};

export type WorkspaceAccessDisplayState = WorkspaceReadinessState | "stopped";

export type WorkspaceAccessState = {
  state: WorkspaceAccessDisplayState;
  title: string;
  description: string;
  action: WorkspaceAccessAction;
  /** True when a password-independent handoff is the expected way in. */
  handoffAvailable: boolean;
  /** A non-blocking historical failure that is still useful to inspect. */
  secondaryNotice?: WorkspaceAccessNotice;
};

/** What the control plane said the last time a handoff was requested. */
export type WorkspaceLoginHandoffFailureInfo = {
  reason: string;
  detail?: string | null;
  readiness?: WorkspaceReadiness | null;
};

function latestOperation(operations: WorkspaceOperation[], phase: WorkspaceOperation["phase"]) {
  return operations.find((operation) => operation.phase === phase) ?? null;
}

function describeSeedPhase(readiness: WorkspaceReadiness | null | undefined): string | null {
  if (!readiness?.failurePhase && !readiness?.seedPhase) return null;
  return readiness.failurePhase ?? readiness.seedPhase ?? null;
}

function timestampMs(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function failedRepairNotice(repair: WorkspaceOperation): WorkspaceAccessNotice {
  const phase = typeof repair.metadata?.repairPhase === "string" ? repair.metadata.repairPhase : null;
  return {
    get title() { return t("loc.g63.repairFailedTitle"); },
    description: phase
      ? t("loc.g63.repairFailedDuringPhase", { phase })
      : t("loc.g63.repairFailedBeforeUsable"),
    action: { kind: "view_logs", get label() { return t("loc.g63.viewRepairLog"); } },
  };
}

function failedProvisionNotice(provision: WorkspaceOperation): WorkspaceAccessNotice {
  const phase = typeof provision.metadata?.seedFailurePhase === "string"
    ? provision.metadata.seedFailurePhase
    : null;
  return {
    get title() { return t("loc.g63.dbProvisionFailedTitle"); },
    description: phase
      ? t("loc.g63.earlierCloneFailedDuringPhase", { phase })
      : t("loc.g63.earlierCloneFailed"),
    action: { kind: "view_logs", get label() { return t("loc.g63.viewProvisioningLog"); } },
  };
}

const HANDOFF_REASON_COPY: Record<string, string> = {
  get handoff_not_configured() { return t("loc.g63.handoffNotConfigured"); },
  get no_board_identity() { return t("loc.g63.noBoardIdentity"); },
  get runtime_not_running() { return t("loc.g63.runtimeNotRunning"); },
  get runtime_url_unusable() { return t("loc.g63.runtimeUrlUnusable"); },
  get workspace_not_ready() { return t("loc.g63.workspaceNotReady"); },
};

const READINESS_FAILURE_COPY: Record<string, string> = {
  get database_unreachable() { return t("loc.g63.databaseUnreachable"); },
  get clone_data_missing() { return t("loc.g63.cloneDataMissing"); },
  get clone_data_unreadable() { return t("loc.g63.cloneDataUnreadable"); },
  get cloned_membership_missing() { return t("loc.g63.clonedMembershipMissing"); },
  get cloned_identity_unreadable() { return t("loc.g63.clonedIdentityUnreadable"); },
  get auth_handoff_not_configured() { return t("loc.g63.authHandoffNotConfigured"); },
  get seed_manifest_unreadable() { return t("loc.g63.seedManifestUnreadable"); },
};

/**
 * Human cause for a readiness rejection, preferring the specific recorded phase
 * over a generic sentence so the copy names what to fix.
 */
export function describeWorkspaceReadinessCause(
  failure: WorkspaceLoginHandoffFailureInfo | null | undefined,
): string | null {
  if (!failure) return null;
  const phase = describeSeedPhase(failure.readiness);
  if (phase && READINESS_FAILURE_COPY[phase]) return READINESS_FAILURE_COPY[phase];
  if (phase) return t("loc.g63.lastRecordedPhase", { phase });
  if (failure.detail && READINESS_FAILURE_COPY[failure.detail]) return READINESS_FAILURE_COPY[failure.detail];
  return HANDOFF_REASON_COPY[failure.reason] ?? null;
}

export function resolveWorkspaceAccessState(input: {
  runtimeServices: WorkspaceRuntimeService[] | null | undefined;
  operations: WorkspaceOperation[] | null | undefined;
  handoffFailure?: WorkspaceLoginHandoffFailureInfo | null;
}): WorkspaceAccessState {
  const operations = input.operations ?? [];
  const runtimeServices = input.runtimeServices ?? [];
  const repair = latestOperation(operations, "workspace_repair");
  const provision =
    latestOperation(operations, "workspace_seed")
    ?? latestOperation(operations, "workspace_runtime_provision")
    ?? latestOperation(operations, "workspace_provision");
  const failure = input.handoffFailure ?? null;
  const cause = describeWorkspaceReadinessCause(failure);
  const handoffAvailable = failure?.reason !== "handoff_not_configured" && failure?.reason !== "no_board_identity";
  const servingService = runtimeServices.find(
    (service) => service.status === "running" && service.healthStatus === "healthy" && service.url,
  );
  const startingService = runtimeServices.find(
    (service) => service.status === "provisioning" || service.status === "starting",
  );
  const repairFinishedAt = timestampMs(repair?.finishedAt);
  const servingServiceStartedAt = timestampMs(servingService?.startedAt);
  const provisionFinishedAt = timestampMs(provision?.finishedAt);
  const readinessConfirmsServing = Boolean(servingService && failure?.readiness?.state === "ready");
  const runtimeStartedAfterRepair = repairFinishedAt !== null
    && servingServiceStartedAt !== null
    && repairFinishedAt < servingServiceStartedAt;
  const repairFailureWasSuperseded = repair?.status === "failed" && Boolean(
    servingService
    && (readinessConfirmsServing || runtimeStartedAfterRepair),
  );
  const successfulRepairFinishedAt = repair?.status === "succeeded"
    ? timestampMs(repair.finishedAt)
    : null;
  // A failed seed is historical once the workspace is demonstrably serving,
  // or once a later repair has replaced and revalidated that database.
  const provisionFailureWasSuperseded = provision?.status === "failed" && Boolean(
    servingService
    || (
      provisionFinishedAt !== null
      && successfulRepairFinishedAt !== null
      && provisionFinishedAt < successfulRepairFinishedAt
    ),
  );
  const secondaryNotice = repair?.status === "failed" && repairFailureWasSuperseded
    ? failedRepairNotice(repair)
    : provision?.status === "failed" && provisionFailureWasSuperseded
      ? failedProvisionNotice(provision)
      : undefined;

  // A live repair outranks everything: it is already changing the answer.
  if (repair?.status === "running") {
    const phase = typeof repair.metadata?.repairPhase === "string" ? repair.metadata.repairPhase : null;
    return {
      state: "repairing",
      get title() { return t("loc.g63.repairingWorkspaceDatabase"); },
      description: phase
        ? t("loc.g63.repairingDescriptionWithPhase", { phase })
        : t("loc.g63.repairingDescription"),
      action: { kind: "wait", get label() { return t("loc.g63.repairInProgress"); } },
      handoffAvailable,
    };
  }
  if (repair?.status === "failed" && !repairFailureWasSuperseded) {
    const notice = failedRepairNotice(repair);
    return {
      state: "failed",
      ...notice,
      handoffAvailable,
    };
  }

  if (provision?.status === "running") {
    return {
      state: "provisioning",
      get title() { return t("loc.g63.provisioningDatabaseTitle"); },
      get description() { return t("loc.g63.provisioningDatabaseDescription"); },
      action: { kind: "wait", get label() { return t("loc.g63.provisioningLabel"); } },
      handoffAvailable,
    };
  }
  if (provision?.status === "failed" && !provisionFailureWasSuperseded) {
    const seedPhase = typeof provision.metadata?.seedFailurePhase === "string"
      ? provision.metadata.seedFailurePhase
      : null;
    return {
      state: "failed",
      get title() { return t("loc.g63.dbProvisionFailedTitle"); },
      description: seedPhase
        ? t("loc.g63.cloneFailedDuringPhase", { phase: seedPhase })
        : t("loc.g63.cloneDidNotFinish"),
      action: { kind: "repair", get label() { return t("loc.g63.repairWorkspace"); } },
      handoffAvailable,
    };
  }

  // Readiness the control plane actually observed beats anything inferred from
  // runtime rows, because it is the only signal that looked inside the clone.
  const staleNotReadyFailure = failure?.reason === "workspace_not_ready" && readinessConfirmsServing;
  if (failure && !staleNotReadyFailure) {
    if (failure.reason === "runtime_not_running" && !servingService && !startingService) {
      return {
        state: "stopped",
        get title() { return t("loc.g63.workspaceNotRunningTitle"); },
        get description() { return t("loc.g63.startRuntimeToOpen"); },
        action: { kind: "start", get label() { return t("loc.g63.startWorkspace"); } },
        handoffAvailable,
      };
    }
    if (failure.reason === "workspace_not_ready" || failure.reason === "runtime_url_unusable") {
      const readinessState = failure.readiness?.state;
      const validating = readinessState === "validating" || readinessState === "provisioning";
      return {
        state: validating ? "validating" : "degraded",
        title: validating ? t("loc.g63.validatingClone") : t("loc.g63.workspaceDegradedTitle"),
        description: [
          cause ?? t("loc.g63.workspaceServingButNotReady"),
          validating ? t("loc.g63.confirmingClone") : t("loc.g63.boundedRepairReplacesDb"),
        ].join(" "),
        action: validating
          ? { kind: "wait", get label() { return t("loc.g63.validatingLabel"); } }
          : { kind: "repair", get label() { return t("loc.g63.repairWorkspace"); } },
        handoffAvailable,
      };
    }
    if (!handoffAvailable) {
      return {
        state: servingService ? "ready" : "degraded",
        title: servingService ? t("loc.g63.readySnapshotLocalSignIn") : t("loc.g63.workspaceDegradedTitle"),
        description: cause ?? t("loc.g63.openWillAskCredentials"),
        action: servingService
          ? { kind: "open", get label() { return t("loc.g63.openWorkspace"); } }
          : { kind: "start", get label() { return t("loc.g63.startWorkspace"); } },
        handoffAvailable: false,
        secondaryNotice,
      };
    }
  }

  if (startingService) {
    return {
      state: "provisioning",
      get title() { return t("loc.g63.workspaceStartingTitle"); },
      get description() { return t("loc.g63.workspaceStartingDescription"); },
      action: { kind: "wait", get label() { return t("loc.g63.startingWorkspace"); } },
      handoffAvailable,
    };
  }

  if (servingService) {
    return {
      state: "ready",
      get title() { return t("loc.g63.readyTitle"); },
      get description() { return t("loc.g63.readyDescription"); },
      action: { kind: "open", get label() { return t("loc.g63.openWorkspace"); } },
      handoffAvailable,
      secondaryNotice,
    };
  }

  const unhealthyService = runtimeServices.find(
    (service) => service.status === "running" && service.healthStatus !== "healthy",
  );
  if (unhealthyService) {
    return {
      state: "degraded",
      get title() { return t("loc.g63.workspaceDegradedTitle"); },
      description: cause
        ?? t("loc.g63.runtimeUpNoUsableDb"),
      action: { kind: "repair", get label() { return t("loc.g63.repairWorkspace"); } },
      handoffAvailable,
    };
  }

  return {
    state: "stopped",
    get title() { return t("loc.g63.workspaceNotRunningTitle"); },
    get description() { return t("loc.g63.startRuntimeToOpen"); },
    action: { kind: "start", get label() { return t("loc.g63.startWorkspace"); } },
    handoffAvailable,
  };
}
