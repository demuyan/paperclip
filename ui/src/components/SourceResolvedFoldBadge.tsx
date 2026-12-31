import { uiStyle } from "@/lib/ui-refresh";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export interface SourceResolvedFoldBadgeProps {
  className?: string;
  title?: string;
  /** When true (default) the leading sparkles icon is rendered. */
  showIcon?: boolean;
}

export function SourceResolvedFoldBadge({
  className,
  title = t("loc.g43.foldBadgeDefaultTitle"),
  showIcon = true,
}: SourceResolvedFoldBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-(length:--text-micro) font-medium",
        uiStyle("border-emerald-300/60 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200", "border-success/30 bg-success-surface text-success"),
        className,
      )}
      title={title}
      aria-label={t("loc.g43.sourceResolvedWatchdogFold")}
    >
      {showIcon ? <Sparkles className={uiStyle("h-3 w-3 text-emerald-700 dark:text-emerald-300", "h-3 w-3 text-success")} aria-hidden /> : null}
      {t("loc.g43.sourceResolved")}
    </span>
  );
}

export default SourceResolvedFoldBadge;
