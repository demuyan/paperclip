import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { brandChipBadge, type BrandChipColor } from "@/lib/status-colors";
import { t } from "@/i18n";

/**
 * The load-bearing visual grammar for the built-in bundle status panel
 * (Reflection Coach — [PAP-13099], ux-spec §4). Each variant double-encodes
 * state as glyph + word + color so it never relies on color alone
 * (WCAG 1.4.1). Colors route through the shared `brandChipBadge` families — no
 * bespoke tints are minted here (ux-spec §10).
 *
 * A single resource shows at most one readiness chip and at most one drift
 * chip; when both a readiness problem and a drift state coexist, the caller
 * suppresses the drift chip until readiness is `ready` (ux-spec §4).
 */
export type ResourceStatusVariant =
  | "ready"
  | "needs_setup"
  | "missing"
  | "error"
  | "update_available"
  | "drifted"
  | "schedule_off"
  | "schedule_on"
  | "pending_approval"
  | "proposal_pending";

interface VariantSpec {
  color: BrandChipColor;
  glyph: string;
  label: string;
  title: string;
}

const VARIANTS: Record<ResourceStatusVariant, VariantSpec> = {
  ready: { color: "green", glyph: "●", get label() { return t("loc.g32.statusReady"); }, title: t("loc.g32.statusReadyTitle") },
  needs_setup: { color: "amber", glyph: "⚠", get label() { return t("loc.g32.statusNeedsSetup"); }, title: t("loc.g32.statusNeedsSetupTitle") },
  missing: { color: "amber", glyph: "⚠", get label() { return t("loc.g32.statusMissing"); }, title: t("loc.g32.statusMissingTitle") },
  error: { color: "red", glyph: "✕", get label() { return t("loc.g32.statusError"); }, title: t("loc.g32.statusErrorTitle") },
  update_available: {
    color: "blue",
    glyph: "↑",
    get label() { return t("loc.g32.statusUpdateAvailable"); },
    title: t("loc.g32.statusUpdateAvailableTitle"),
  },
  drifted: {
    color: "gray",
    glyph: "✎",
    get label() { return t("loc.g32.statusDrifted"); },
    title: t("loc.g32.statusDriftedTitle"),
  },
  schedule_off: {
    color: "gray",
    glyph: "◌",
    get label() { return t("loc.g32.statusScheduleOff"); },
    title: t("loc.g32.statusScheduleOffTitle"),
  },
  schedule_on: { color: "green", glyph: "●", get label() { return t("loc.g32.statusWeekly"); }, title: t("loc.g32.statusWeeklyTitle") },
  pending_approval: {
    color: "amber",
    glyph: "⚠",
    get label() { return t("loc.g32.statusPendingApproval"); },
    title: t("loc.g32.statusPendingApprovalTitle"),
  },
  proposal_pending: {
    color: "blue",
    glyph: "↑",
    get label() { return t("loc.g32.statusProposalPending"); },
    title: t("loc.g32.statusProposalPendingTitle"),
  },
};

export function ResourceStatusChip({
  variant,
  label,
  compact = false,
  className,
}: {
  variant: ResourceStatusVariant;
  /** Override the default label (e.g. "Weekly · Mon 09:00 UTC"). */
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const spec = VARIANTS[variant];
  return (
    <Badge
      variant="outline"
      className={cn(
        brandChipBadge[spec.color],
        "font-medium",
        compact && "px-1.5 py-0 text-(length:--text-nano)",
        className,
      )}
      title={spec.title}
    >
      <span aria-hidden="true">{spec.glyph}</span>
      {label ?? spec.label}
    </Badge>
  );
}
