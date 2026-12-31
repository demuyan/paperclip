import { useState } from "react";
import { t } from "@/i18n";
import type { CompanyStopStatus } from "@paperclipai/shared";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  OctagonX,
  Play,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "../lib/utils";

export interface CompanyEmergencyStopCardProps {
  companyName: string;
  status: CompanyStopStatus;
  onEmergencyStop?: (reason: string | null) => void;
  onResume?: () => void;
  onRefresh?: () => void;
  isStopping?: boolean;
  isResuming?: boolean;
  isRefreshing?: boolean;
  error?: string | null;
}

function formatUtcTimestamp(value: Date | string | null) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

function VerificationRow({
  label,
  value,
  ok,
  warning = false,
  loading = false,
  neutral = false,
}: {
  label: string;
  value: string;
  ok: boolean;
  warning?: boolean;
  loading?: boolean;
  neutral?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-(--status-task-todo)" />
        ) : warning ? (
          <AlertTriangle className="h-3.5 w-3.5 text-(--status-task-todo)" />
        ) : neutral ? (
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
        ) : ok ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-(--status-task-done)" />
        ) : (
          <AlertOctagon className="h-3.5 w-3.5 text-destructive" />
        )}
        <span className={cn(warning && "text-(--status-task-todo)")}>{value}</span>
      </span>
    </div>
  );
}

export function CompanyEmergencyStopCard({
  companyName,
  status,
  onEmergencyStop,
  onResume,
  onRefresh,
  isStopping = false,
  isResuming = false,
  isRefreshing = false,
  error = null,
}: CompanyEmergencyStopCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [reasonDraft, setReasonDraft] = useState(status.stopReason ?? "");

  const isStopped = status.emergencyStopped;
  const isOtherNonActive = !status.emergencyStopped && status.admissionBlocked;
  const isVerified = isStopped && status.verifiedStopped;
  const unconfirmedLeaseCount = status.unconfirmedLeaseCount ?? status.unconfirmedLeases.length;
  const hasUnconfirmedLeases = isStopped && !isVerified && unconfirmedLeaseCount > 0 && status.activeRuns === 0;
  const isDraining = isStopping || (isStopped && !isVerified && !hasUnconfirmedLeases);
  const queuedTotal = status.queuedRuns + status.scheduledRetryRuns;
  const activeWorkTotal = status.activeRuns + status.activeBrowserSessions;
  const stoppedAtFormatted = formatUtcTimestamp(status.stoppedAt);

  return (
    <div className="space-y-4">
      {isStopped && (
        <div
          role="alert"
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3",
            isVerified
              ? "border-(--status-task-done)/40 bg-(--status-task-done)/10"
              : hasUnconfirmedLeases
                ? "border-(--status-task-todo)/40 bg-(--status-task-todo)/10"
                : "border-destructive/40 bg-destructive/10",
          )}
        >
          <div className="flex items-start gap-2.5">
            {isVerified ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-(--status-task-done)" />
            ) : isDraining ? (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-destructive" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-(--status-task-todo)" />
            )}
            <div>
              <div className="text-sm font-semibold">
                {isVerified
                  ? t("loc.g12.companyStoppedVerified")
                  : isDraining
                    ? t("loc.g12.emergencyStopInProgress")
                    : unconfirmedLeaseCount === 1
                      ? t("loc.g12.companyStoppedUnconfirmedOne", { count: unconfirmedLeaseCount })
                      : t("loc.g12.companyStoppedUnconfirmedOther", { count: unconfirmedLeaseCount })}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {t("loc.g12.persistedAcrossRestarts")}
                {stoppedAtFormatted ? t("loc.g12.persistedSince", { time: stoppedAtFormatted }) : ""}
                {status.stopReason ? t("loc.g12.stopReasonSuffix", { reason: status.stopReason }) : ""}
              </div>
            </div>
          </div>

          {onResume && (
            <Button
              size="sm"
              variant="outline"
              onClick={onResume}
              disabled={isStopping || isResuming}
            >
              <Play className="mr-1.5 h-3.5 w-3.5" />
              {isResuming ? t("loc.g12.resuming") : t("loc.g12.resumeCompany")}
            </Button>
          )}
        </div>
      )}

      <Card className="overflow-hidden border-border">
        <CardHeader className="px-5 pt-5 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
                  {t("loc.g12.executionKillSwitch")}
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    !status.admissionBlocked
                      ? "border-(--status-task-done)/40 bg-(--status-task-done)/10 text-(--status-task-done)"
                      : isVerified
                        ? "border-border bg-muted text-foreground"
                        : "border-destructive/40 bg-destructive/10 text-destructive",
                  )}
                >
                  {!status.admissionBlocked
                    ? t("loc.g12.active")
                    : isOtherNonActive
                      ? status.companyStatus === "archived"
                        ? t("loc.g12.archived")
                        : t("loc.g12.pausedWithReason", { reason: status.pauseReason ?? t("loc.g12.manual") })
                      : isDraining
                        ? t("loc.g12.stopping")
                        : isVerified
                          ? t("loc.g12.verifiedStopped")
                          : t("loc.g12.stoppedUnconfirmed", { count: unconfirmedLeaseCount })}
                </Badge>
              </div>
              <CardTitle className="mt-1 text-base">{companyName}</CardTitle>
              <CardDescription className="mt-1">
                {t("loc.g12.killSwitchDescription")}
              </CardDescription>
            </div>

            {!isStopped && !isOtherNonActive && !confirming && onEmergencyStop && (
              <Button variant="destructive" size="sm" onClick={() => setConfirming(true)} disabled={isStopping}>
                <OctagonX className="mr-1.5 h-4 w-4" />
                {t("loc.g12.emergencyStop")}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4 px-5 pb-5">
          {confirming && onEmergencyStop && (
            <div className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                <AlertOctagon className="h-4 w-4" />
                {t("loc.g12.confirmImmediateEmergencyStop")}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("loc.g12.confirmStopBody", {
                  active: activeWorkTotal,
                  queued: queuedTotal,
                  sandboxes: status.liveProviderSandboxes,
                })}
              </p>
              <Input
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value)}
                placeholder={t("loc.g12.auditReasonPlaceholder")}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isStopping}
                  onClick={() => {
                    setConfirming(false);
                    onEmergencyStop(reasonDraft.trim() || null);
                  }}
                >
                  {isStopping ? t("loc.g12.stopping") : t("loc.g12.stopEverythingNow")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setConfirming(false)} disabled={isStopping}>
                  {t("loc.g12.cancel")}
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-muted-foreground">
                {t("loc.g12.liveStopVerificationProof")}
              </div>
              {onRefresh && (
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onRefresh} disabled={isRefreshing}>
                  <RefreshCw className={cn("mr-1.5 h-3 w-3", isRefreshing && "animate-spin")} />
                  {hasUnconfirmedLeases ? t("loc.g12.recheckLeases") : t("loc.g12.refreshProof")}
                </Button>
              )}
            </div>

            <div className="divide-y divide-border/60 rounded-xl border border-border/70">
              <VerificationRow
                label={t("loc.g12.admissionGateLabel")}
                value={status.admissionBlocked ? t("loc.g12.admissionBlockedValue") : t("loc.g12.acceptingWorkValue")}
                ok={status.admissionBlocked}
                neutral={!status.admissionBlocked}
              />
              <VerificationRow
                label={t("loc.g12.queuedRetryRunsLabel")}
                value={queuedTotal === 0 ? t("loc.g12.zeroQueued") : t("loc.g12.queuedRetryValue", { queued: status.queuedRuns, retry: status.scheduledRetryRuns })}
                ok={queuedTotal === 0}
                neutral={!isStopped}
              />
              <VerificationRow
                label={t("loc.g12.activeHeartbeatRunsLabel")}
                value={activeWorkTotal === 0 ? t("loc.g12.zeroActive") : t("loc.g12.activeBrowserValue", { runs: status.activeRuns, browser: status.activeBrowserSessions })}
                ok={activeWorkTotal === 0}
                loading={isDraining && activeWorkTotal > 0}
                neutral={!isStopped}
              />
              <VerificationRow
                label={t("loc.g12.nativeRunnerLeasesLabel")}
                value={status.activeControllerLeases === 0 ? t("loc.g12.zeroActiveAllFinalized") : t("loc.g12.heldCountValue", { count: status.activeControllerLeases })}
                ok={status.activeControllerLeases === 0}
                loading={isDraining && status.activeControllerLeases > 0}
                neutral={!isStopped}
              />
              <VerificationRow
                label={t("loc.g12.providerSandboxesLabel")}
                value={
                  unconfirmedLeaseCount === 0
                    ? status.terminationReceipts === 1
                      ? t("loc.g12.zeroLiveReceiptOne", { count: status.terminationReceipts })
                      : t("loc.g12.zeroLiveReceiptOther", { count: status.terminationReceipts })
                    : hasUnconfirmedLeases
                      ? status.terminationReceipts === 1
                        ? t("loc.g12.unconfirmedReceiptOne", { unconfirmed: unconfirmedLeaseCount, receipts: status.terminationReceipts })
                        : t("loc.g12.unconfirmedReceiptOther", { unconfirmed: unconfirmedLeaseCount, receipts: status.terminationReceipts })
                      : t("loc.g12.liveCountValue", { count: status.liveProviderSandboxes })
                }
                ok={unconfirmedLeaseCount === 0}
                warning={hasUnconfirmedLeases}
                loading={isDraining && unconfirmedLeaseCount > 0}
                neutral={!isStopped}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
