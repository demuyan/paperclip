import type { ReactNode } from "react";
import { CheckCircle2, ChevronRight, RotateCcw } from "lucide-react";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export function formatRecoveredRetryCount(count: number): string {
  return count === 1
    ? t("loc.g32.recoveredAfterOne")
    : t("loc.g32.recoveredAfterCount", { count });
}

export function RecoveredRetryDisclosure({
  count,
  expanded,
  onToggle,
  children,
  className,
  compact = false,
}: {
  count: number;
  expanded: boolean;
  onToggle: () => void;
  children?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  if (count <= 0) return null;
  return (
    <div className={cn("min-w-0", className)}>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className={cn(
          "flex w-full items-center gap-1.5 text-left text-(length:--text-micro) text-muted-foreground transition-colors hover:text-foreground",
          compact
            ? "border-b border-border bg-muted/20 px-3 py-1.5"
            : "rounded-md border border-border/60 bg-muted/20 px-2.5 py-1.5",
        )}
      >
        <ChevronRight
          className={cn("h-3 w-3 shrink-0 transition-transform", expanded && "rotate-90")}
          aria-hidden="true"
        />
        <RotateCcw className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span>{formatRecoveredRetryCount(count)}</span>
        <span className="ml-auto shrink-0 text-muted-foreground">
          {expanded ? t("loc.g32.hideAttempts") : count === 1 ? t("loc.g32.showAttempt") : t("loc.g32.showAttempts")}
        </span>
      </button>
      {expanded && children ? <div className={cn(!compact && "mt-1.5 space-y-1.5")}>{children}</div> : null}
    </div>
  );
}

export function RecoveredAttemptNotice({
  winnerRunId,
  agentRouteId,
  className,
}: {
  winnerRunId: string;
  agentRouteId: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      data-testid="recovered-attempt-notice"
      className={cn(
        "flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-(--status-completed)" aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-5">
        <span className="font-medium text-foreground">{t("loc.g32.recoveredAutomatically")}</span>{" "}
        {t("loc.g32.inRun")}{" "}
        <Link
          to={`/agents/${encodeURIComponent(agentRouteId)}/runs/${encodeURIComponent(winnerRunId)}`}
          className="font-mono text-foreground underline-offset-2 hover:underline"
        >
          {winnerRunId.slice(0, 8)}
        </Link>
        {t("loc.g32.retainedBelow")}
      </div>
    </div>
  );
}
