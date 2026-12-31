import { uiStyle } from "@/lib/ui-refresh";
import { t, useTranslation } from "@/i18n";
import { Fragment, type ReactNode } from "react";
import type {
  ToolRiskLevel,
  ToolConnectionHealthStatus,
  ToolPolicyDecision,
} from "@paperclipai/shared";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { QueryErrorState } from "@/components/QueryView";
import { StatusBadge } from "@/components/StatusBadge";

/**
 * Translate a sentence whose `{{placeholders}}` are React nodes (bold names,
 * links…), so each locale keeps its own word order. `vars` are plain values,
 * e.g. `count` for plural selection.
 */
export function tRich(
  key: string,
  nodes: Record<string, ReactNode>,
  vars: Record<string, unknown> = {},
): ReactNode {
  const tokens = Object.fromEntries(Object.keys(nodes).map((name) => [name, `\u0001${name}\u0001`]));
  return t(key, { ...vars, ...tokens })
    .split("\u0001")
    .map((part, index) => (index % 2 === 1 ? <Fragment key={index}>{nodes[part]}</Fragment> : part));
}

/** Risk classification badge for a catalog tool. */
export function RiskBadge({ risk }: { risk: ToolRiskLevel | null | undefined }) {
  useTranslation();
  if (!risk) return <Badge variant="outline">{t("toolsPages.risk.unknown")}</Badge>;
  const variant =
    risk === "high" || risk === "critical"
      ? "destructive"
      : risk === "medium"
        ? "secondary"
        : "outline";
  return <Badge variant={variant}>{t(`toolsPages.risk.${risk}`, { defaultValue: risk })}</Badge>;
}

/** Read/Write/Destructive capability chips. */
export function CapabilityBadges({
  isReadOnly,
  isWrite,
  isDestructive,
}: {
  isReadOnly?: boolean;
  isWrite?: boolean;
  isDestructive?: boolean;
}) {
  useTranslation();
  return (
    <span className="inline-flex flex-wrap gap-1">
      {isReadOnly ? <Badge variant="outline">{t("toolsPages.capability.readOnly")}</Badge> : null}
      {isWrite ? <Badge variant="secondary">{t("toolsPages.capability.write")}</Badge> : null}
      {isDestructive ? <Badge variant="destructive">{t("toolsPages.capability.destructive")}</Badge> : null}
    </span>
  );
}

/** Catalog quarantine marker — canonical status key. */
export function QuarantineBadge() {
  return <StatusBadge status="quarantined" />;
}

function healthToStatusKey(status: string): string {
  switch (status) {
    case "healthy":
    case "ok":
    case "":
      return "healthy";
    case "degraded":
    case "warning":
      return "degraded";
    case "error":
    case "unhealthy":
    case "critical":
      return "runtime-error";
    case "unchecked":
    case "unknown":
      return "unchecked";
    default:
      return status;
  }
}

/** Connection / runtime health badge, mapped onto canonical status colors. */
export function HealthBadge({
  status,
  label,
}: {
  status: ToolConnectionHealthStatus | string | null | undefined;
  label?: string;
}) {
  useTranslation();
  const raw = (status ?? "unknown").toString();
  const translated = raw ? t(`toolsPages.health.${raw}`, { defaultValue: raw }) : raw;
  return <StatusBadge status={healthToStatusKey(raw)} label={label ?? translated} />;
}

function decisionToStatusKey(decision: string): { key: string; label: string } {
  switch (decision) {
    case "allow":
    case "allowed":
      return { key: "allowed", label: t("toolsPages.decision.allowed") };
    case "deny":
    case "denied":
      return { key: "denied", label: t("toolsPages.decision.denied") };
    case "block":
      return { key: "block", label: t("toolsPages.decision.block") };
    case "require_approval":
    case "requires_approval":
      return { key: "require-approval", label: t("toolsPages.decision.requireApproval") };
    case "redact":
    case "redacted":
      return { key: "redacted", label: t("toolsPages.decision.redacted") };
    case "rate_limited":
      return { key: "rate-limit", label: t("toolsPages.decision.rateLimited") };
    case "defer":
    case "deferred":
      return { key: "deferred", label: t("toolsPages.decision.deferred") };
    case "hidden":
      return { key: "hidden", label: t("toolsPages.decision.hidden") };
    default:
      return { key: decision, label: decision };
  }
}

/** Policy/gateway decision badge — canonical status colors. */
export function DecisionBadge({ decision }: { decision: ToolPolicyDecision | string | null | undefined }) {
  useTranslation();
  if (!decision) return <Badge variant="outline">—</Badge>;
  const { key, label } = decisionToStatusKey(decision.toString());
  return <StatusBadge status={key} label={label} />;
}

/** Compact relative time, falling back to absolute. */
export function RelativeTime({ value }: { value: Date | string | null | undefined }) {
  useTranslation();
  if (!value) return <span className="text-muted-foreground">{t("toolsPages.time.never")}</span>;
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return <span className="text-muted-foreground">—</span>;
  const diffMs = Date.now() - date.getTime();
  const abs = Math.abs(diffMs);
  const mins = Math.round(abs / 60000);
  const isFuture = diffMs < 0;
  let text: string;
  if (mins < 1) text = t("toolsPages.time.justNow");
  else {
    const [unit, n] =
      mins < 60
        ? (["Minutes", mins] as const)
        : mins < 1440
          ? (["Hours", Math.round(mins / 60)] as const)
          : (["Days", Math.round(mins / 1440)] as const);
    text = isFuture
      ? t(`toolsPages.time.in${unit}`, { n })
      : t(`toolsPages.time.${unit.toLowerCase()}Ago`, { n });
  }
  return (
    <span title={date.toLocaleString()} className="text-muted-foreground">
      {text}
    </span>
  );
}

export function ToolsPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        {description ? <p className="max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}

export function LoadingState({ label }: { label?: string }) {
  useTranslation();
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground" />
      {label ?? t("toolsPages.shared.loading")}
    </div>
  );
}

/**
 * Compatibility wrapper over the shared `QueryErrorState`. Reads in this folder
 * gate on `useQueryView` and render `QueryErrorState` directly; this stays
 * exported only because `ui/src/pages/AgentToolsTab.tsx` (owned by another
 * task) still imports it. Remove after that migration lands.
 */
export function ErrorState({
  error,
  onRetry,
  action,
}: {
  error: unknown;
  onRetry?: () => void;
  action?: string;
}) {
  useTranslation();
  return <QueryErrorState error={error} action={action ?? t("toolsPages.shared.loadToolsAccess")} onRetry={onRetry} size="panel" />;
}

/**
 * Honest notice for surfaces whose backend contract has not shipped yet.
 * This must NOT pretend to enforce anything client-side — it links the
 * follow-up issue that owns the missing contract.
 */
export function PendingBackendNotice({
  title,
  body,
  issue,
}: {
  title: string;
  body: ReactNode;
  issue?: { identifier: string; href: string };
}) {
  useTranslation();
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col gap-2 py-8">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <AlertTriangle className={uiStyle("h-4 w-4 text-amber-500", "h-4 w-4 text-warning")} />
          {title}
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">{body}</p>
        {issue ? (
          <a href={issue.href} className="text-sm font-medium text-primary hover:underline">
            {t("toolsPages.shared.trackedIn", { identifier: issue.identifier })}
          </a>
        ) : null}
      </CardContent>
    </Card>
  );
}
