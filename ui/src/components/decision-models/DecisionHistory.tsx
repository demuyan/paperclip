import { t, useTranslation } from "@/i18n";
import { useQuery } from "@tanstack/react-query";
import type { DecisionHistoryEntry } from "@paperclipai/shared";
import { decisionModelsApi } from "@/api/decision-models";
import { Link } from "@/lib/router";
import { formatDateTime, formatTokens, formatDetailedCents } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";

export function DecisionHistoryTable({ entries, fastResponse = false, fastResponsesEnabled = true }: { entries: (DecisionHistoryEntry & { publicationStatus?: string; connectionName?: string | null })[]; fastResponse?: boolean; fastResponsesEnabled?: boolean }) {
  useTranslation();
  // The settings link sits inside the sentence, so the sentence is split around its slot.
  const [runTestBefore, runTestAfter = ""] = t("miscScreens.costs.runTestHint", { link: "\u0001" }).split("\u0001");
  if (!entries.length) return <p className="text-sm text-muted-foreground">{fastResponse ? t("miscScreens.costs.noFastResponses") : t("miscScreens.costs.noDecisionRequests")} {runTestBefore}<Link to={fastResponse && !fastResponsesEnabled ? "/company/settings/instance/experimental" : "/company/settings/connections"} className="underline underline-offset-4">{fastResponse ? fastResponsesEnabled ? t("miscScreens.costs.configureFastResponse") : t("miscScreens.costs.enableExperimentalFastResponses") : t("miscScreens.costs.configureDecisionModel")}</Link>{runTestAfter}</p>;
  return <div className="space-y-3">
    <p className="text-xs text-muted-foreground">{t("miscScreens.costs.recentRequests")}</p>
    <div className="overflow-x-auto"><table className="w-full text-sm" aria-label={fastResponse ? t("miscScreens.costs.fastResponses") : t("miscScreens.costs.decisionRequests")}>
      <thead><tr className="border-b border-border text-muted-foreground">{["when", "responsible", "task", ...(fastResponse ? ["connection"] : []), "model", "status", "duration", "tokens", "cost"].map(column => <th key={column} className="px-3 py-2 text-left font-medium">{t(`miscScreens.costs.column.${column}`)}</th>)}</tr></thead>
      <tbody>{entries.map(row => <tr key={row.id} className="border-b border-border last:border-0">
        <td className="px-3 py-3"><div className="whitespace-nowrap">{formatDateTime(row.startedAt)}</div><div className="text-xs text-muted-foreground">{row.feature === "settings.test" ? t("miscScreens.costs.feature.setupTest") : row.feature === "attention.user_priority" ? t("miscScreens.costs.feature.prioritization") : row.feature === "attention.profile_distillation" ? t("miscScreens.costs.feature.profileLearning") : row.feature}</div></td>
        <td className="px-3 py-3">{row.actorType === "system" ? t("miscScreens.costs.paperclipServices") : row.userName ?? (row.responsibleUserId === "local-board" ? t("miscScreens.costs.localUser") : t("miscScreens.costs.formerUser"))}</td>
        <td className="px-3 py-3">{row.issueId ? <Link className="underline underline-offset-4" to={`/issues/${row.issueIdentifier ?? row.issueId}`}>{row.issueIdentifier ?? t("miscScreens.costs.viewTask")}</Link> : "—"}</td>
        {fastResponse && <td className={`px-3 py-3 ${ANALYTICS_MASK_CLASS}`}>{row.connectionName ?? (row.connectionId ? t("miscScreens.costs.removedConnection") : "—")}</td>}
        <td className="px-3 py-3 font-mono text-xs">{row.model}</td>
        <td className="px-3 py-3"><div>{t(`miscScreens.costs.status.${["succeeded", "running", "unknown", "skipped", "pending"].includes(row.status) ? row.status : "failed"}`)}</div>{row.publicationStatus && <div className="text-xs text-muted-foreground">{row.publicationStatus}</div>}{row.errorCode && <div className="text-xs text-muted-foreground">{row.errorCode.replaceAll("_", " ")}</div>}</td>
        <td className="px-3 py-3 font-mono">{row.durationMs === null ? "—" : `${(row.durationMs / 1000).toFixed(1)}s`}</td>
        <td className="whitespace-nowrap px-3 py-3 font-mono">{row.inputTokens === null ? "—" : formatTokens(row.inputTokens)} / {row.outputTokens === null ? "—" : formatTokens(row.outputTokens)}</td>
        <td className="px-3 py-3 font-mono"><div>{row.costCents === null ? t("miscScreens.costs.costUnknown") : formatDetailedCents(row.costCents)}</div>{row.costStatus !== "unpriced" && row.costStatus && <span className="text-xs text-muted-foreground">{row.costStatus === "estimated" ? t("miscScreens.costs.costEstimated") : t("miscScreens.costs.costReported")}</span>}</td>
      </tr>)}</tbody>
    </table></div>
  </div>;
}
export function DecisionHistory({ companyId, from, to }: { companyId: string; from?: string | null; to?: string | null }) {
  useTranslation();
  const query = useQuery({ queryKey: ["decision-history", companyId, from, to], queryFn: () => decisionModelsApi.history(companyId, from, to), refetchInterval: q => q.state.data?.some(row => row.status === "running") ? 5000 : false });
  if (query.isPending) return <p className="text-sm text-muted-foreground">{t("miscScreens.costs.loadingDecisionRequests")}</p>;
  if (query.error) return <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{t("miscScreens.costs.decisionRequestsLoadFailed")}</p><Button variant="outline" onClick={() => void query.refetch()}>{t("miscScreens.costs.tryAgain")}</Button></div>;
  return <DecisionHistoryTable entries={query.data ?? []} />;
}
