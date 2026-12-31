import { uiStyle } from "@/lib/ui-refresh";
import { t } from "@/i18n";
import { useEffect, useState } from "react";
import { AlertTriangle, RotateCcw, TimerReset } from "lucide-react";
import { healthApi, type DevServerHealthStatus } from "../api/health";
import { Badge } from "@/components/ui/badge";

const RESTART_PENDING_RESET_MS = 30_000;

function formatRelativeTimestamp(value: string | null): string | null {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return null;

  const deltaMs = Date.now() - timestamp;
  if (deltaMs < 60_000) return t("loc.g14.justNow");
  const deltaMinutes = Math.round(deltaMs / 60_000);
  if (deltaMinutes < 60) return t("loc.g14.minutesAgo", { count: deltaMinutes });
  const deltaHours = Math.round(deltaMinutes / 60);
  if (deltaHours < 24) return t("loc.g14.hoursAgo", { count: deltaHours });
  const deltaDays = Math.round(deltaHours / 24);
  return t("loc.g14.daysAgo", { count: deltaDays });
}

function describeReason(devServer: DevServerHealthStatus): string {
  if (devServer.reason === "backend_changes_and_pending_migrations") {
    return t("loc.g14.reasonBackendAndMigrations");
  }
  if (devServer.reason === "pending_migrations") {
    return t("loc.g14.reasonPendingMigrations");
  }
  return t("loc.g14.reasonBackendChanged");
}

export function DevRestartBanner({ devServer }: { devServer?: DevServerHealthStatus }) {
  const [restartPending, setRestartPending] = useState(false);
  useEffect(() => {
    if (!restartPending) return;
    const timeout = window.setTimeout(() => {
      setRestartPending(false);
    }, RESTART_PENDING_RESET_MS);
    return () => window.clearTimeout(timeout);
  }, [restartPending]);

  if (!devServer?.enabled || !devServer.restartRequired) return null;

  const currentDevServer = devServer;
  const changedAt = formatRelativeTimestamp(devServer.lastChangedAt);
  const sample = devServer.changedPathsSample.slice(0, 3);
  const activeRunLabel = `${devServer.activeRunCount} ${
    devServer.activeRunCount === 1 ? t("loc.g14.liveRun") : t("loc.g14.liveRuns")
  }`;

  async function requestRestartNow() {
    const warning =
      currentDevServer.activeRunCount > 0
        ? t("loc.g14.restartWarningWithRuns", { runs: activeRunLabel })
        : t("loc.g14.restartWarning");
    if (!window.confirm(warning)) return;

    setRestartPending(true);
    try {
      await healthApi.requestDevServerRestart();
    } catch (error) {
      setRestartPending(false);
      window.alert(error instanceof Error ? error.message : t("loc.g14.failedToRequestRestart"));
    }
  }

  return (
    <div className={uiStyle("border-b border-amber-300/60 bg-amber-50 text-amber-950 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100", "border-b border-warning/30 bg-warning-surface text-warning")}>
      <div className="flex flex-col gap-3 px-3 py-2.5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-(--tracking-caps)">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{t("loc.g14.restartRequired")}</span>
            {devServer.autoRestartEnabled ? (
              <Badge variant="ghost" className={uiStyle("bg-amber-900/10 text-(length:--text-nano) tracking-(--tracking-eyebrow) dark:bg-amber-100/10", "bg-warning-surface text-(length:--text-nano) tracking-(--tracking-eyebrow)")}>
                {t("loc.g14.autoRestartOn")}
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm">
            {describeReason(devServer)}
            {changedAt ? t("loc.g14.updatedAt", { when: changedAt }) : ""}
          </p>
          <div className={`mt-2 flex flex-wrap items-center gap-2 text-xs ${uiStyle("text-amber-900/80 dark:text-amber-100/75", "text-warning")}`}>
            {sample.length > 0 ? (
              <span>
                {t("loc.g14.changedLabel")} {sample.join(", ")}
                {devServer.changedPathCount > sample.length ? ` ${t("loc.g14.moreCount", { count: devServer.changedPathCount - sample.length })}` : ""}
              </span>
            ) : null}
            {devServer.pendingMigrations.length > 0 ? (
              <span>
                {t("loc.g14.pendingMigrationsLabel")} {devServer.pendingMigrations.slice(0, 2).join(", ")}
                {devServer.pendingMigrations.length > 2 ? ` ${t("loc.g14.moreCount", { count: devServer.pendingMigrations.length - 2 })}` : ""}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium md:justify-end">
          {devServer.waitingForIdle ? (
            <div className={`inline-flex items-center gap-2 rounded-full ${uiStyle("bg-amber-900/10 px-3 py-1.5 dark:bg-amber-100/10", "bg-warning-surface px-3 py-1.5")}`}>
              <TimerReset className="h-3.5 w-3.5" />
              <span>{t("loc.g14.waitingForRun", { runs: activeRunLabel })}</span>
            </div>
          ) : devServer.autoRestartEnabled ? (
            <div className={`inline-flex items-center gap-2 rounded-full ${uiStyle("bg-amber-900/10 px-3 py-1.5 dark:bg-amber-100/10", "bg-warning-surface px-3 py-1.5")}`}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t("loc.g14.autoRestartIdle")}</span>
            </div>
          ) : (
            <div className={`inline-flex items-center gap-2 rounded-full ${uiStyle("bg-amber-900/10 px-3 py-1.5 dark:bg-amber-100/10", "bg-warning-surface px-3 py-1.5")}`}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t("loc.g14.restartInstructionPrefix")} <code>pnpm dev:once</code> {t("loc.g14.restartInstructionSuffix")}</span>
            </div>
          )}
          <button
            type="button"
            className={`inline-flex items-center gap-2 rounded-md ${uiStyle("bg-amber-950 px-3 py-1.5 text-xs font-semibold text-amber-50 transition-colors hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100", "bg-warning-surface px-3 py-1.5 text-xs font-semibold text-warning transition-colors hover:bg-warning/15 disabled:cursor-not-allowed disabled:opacity-60")}`}
            onClick={() => {
              void requestRestartNow();
            }}
            disabled={restartPending}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{restartPending ? t("loc.g14.restartRequested") : t("loc.g14.restartNow")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
