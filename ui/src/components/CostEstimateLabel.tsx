import type { CostByAgent } from "@paperclipai/shared";
import { Badge } from "./ui/badge";
import { t } from "@/i18n";

/** Use this group's ledger counts, never the page-wide estimate count. */
export function CostEstimateLabel({
  eventCount,
  estimatedEventCount,
}: Partial<Pick<CostByAgent, "eventCount" | "estimatedEventCount">>) {
  if (!estimatedEventCount) return null;
  const allEstimated = estimatedEventCount === eventCount;
  return (
    <Badge
      variant="outline"
      className="font-normal text-muted-foreground"
      title={
        estimatedEventCount === 1
          ? t("loc.g76.costEstimateTooltipOne", { count: estimatedEventCount })
          : t("loc.g76.costEstimateTooltipOther", { count: estimatedEventCount })
      }
    >
      {allEstimated ? t("loc.g76.estimated") : t("loc.g76.partiallyEstimated")}
    </Badge>
  );
}
