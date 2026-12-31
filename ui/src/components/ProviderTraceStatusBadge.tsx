import { uiStyle } from "@/lib/ui-refresh";
import type { ProviderTraceMetadata } from "@paperclipai/shared";
import { Bug, CircleOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export function runRequestedProviderTrace(
  contextSnapshot: Record<string, unknown> | null | undefined,
) {
  if (!contextSnapshot) return false;
  const debug = contextSnapshot.debug;
  return (
    typeof debug === "object" &&
    debug !== null &&
    !Array.isArray(debug) &&
    (debug as Record<string, unknown>).providerTrace === "raw"
  );
}

export function ProviderTraceStatusBadge({
  trace,
  requested = false,
  showOff = false,
  className,
}: {
  trace?: ProviderTraceMetadata | null;
  requested?: boolean;
  showOff?: boolean;
  className?: string;
}) {
  const status = trace?.status;
  const expired = trace
    ? new Date(trace.expiresAt).getTime() <= Date.now()
    : false;
  const traceOffLabel = t("loc.g76.traceOff");
  const label = expired
    ? t("loc.g76.traceExpired")
    : status === "capturing"
      ? t("loc.g76.rawTracingEnabled")
      : status === "complete"
        ? t("loc.g76.traceCaptured")
        : status === "incomplete"
          ? t("loc.g76.traceIncomplete")
          : status === "truncated"
            ? t("loc.g76.traceTruncated")
            : status === "expired"
              ? t("loc.g76.traceExpired")
              : status === "deleted"
                ? t("loc.g76.traceDeleted")
                : requested
                  ? t("loc.g76.traceRequested")
                  : showOff
                    ? traceOffLabel
                    : null;
  if (!label) return null;
  const warning =
    status === "incomplete" ||
    status === "truncated" ||
    status === "expired" ||
    status === "deleted" ||
    expired;
  const Icon = label === traceOffLabel ? CircleOff : Bug;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-(length:--text-micro) font-medium",
        label === traceOffLabel || label === t("loc.g76.traceDeleted") || label === t("loc.g76.traceExpired")
          ? "border-border bg-background text-muted-foreground"
          : warning
            ? uiStyle("border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300", "border-destructive/30 bg-danger-surface text-destructive")
            : uiStyle("border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200", "border-warning/30 bg-warning-surface text-warning"),
        className,
      )}
      title={
        trace
          ? t("loc.g76.traceDetails", {
              frames: trace.frameCount,
              bytes: trace.byteCount,
              expires: new Date(trace.expiresAt).toLocaleString(),
            })
          : requested
            ? t("loc.g76.traceRequestedTitle")
            : t("loc.g76.traceDisabledTitle")
      }
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}
