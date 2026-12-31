import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { t } from "@/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Agent, DecisionHistoryScope } from "@paperclipai/shared";
import { attentionApi } from "@/api/attention";
import { companyProjectsQuery } from "@/lib/company-projects-query";
import { queryKeys } from "@/lib/queryKeys";
import { DECISION_HISTORY_OUTCOME_OPTIONS, DECISION_HISTORY_SCOPE_OPTIONS, DEFAULT_DECISION_HISTORY_SCOPE } from "@/lib/coordinator-attention";
import { CoordinatorDecisionReceipt as Receipt } from "@/components/coordinator/CoordinatorDecisionReceipt";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { InboxFilter } from "@/components/InboxFilter";

type Group = "none" | "task" | "agent" | "project";

/** "Handled for me" is a filter on who the card was for, not an outcome (PAP-749 plan §6). */
const HANDLED_FOR_ME = "handled_for_me";
const SEARCH_DEBOUNCE_MS = 200;

/**
 * The Decision history panel of both Decisions pages (PAP-749 plan §3): every
 * closed card — answered, approved, withdrawn, expired or closed with its
 * task, approvals included. It opens on "Handled by me or for me"; Everyone
 * lists every person's (PAP-768). Search, filter by outcome, agent and
 * project within either, and open the task or approval.
 */
export function DecisionHistoryPanel({
  companyId,
  agents,
  userLabelMap,
  afterControls,
  onReadyChange,
}: {
  companyId: string;
  agents: Agent[];
  userLabelMap?: ReadonlyMap<string, string>;
  afterControls?: ReactNode;
  onReadyChange?: (ready: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [outcome, setOutcome] = useState("");
  const [agentId, setAgentId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [groupBy, setGroupBy] = useState<Group>("none");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [scope, setScope] = useState<DecisionHistoryScope>(DEFAULT_DECISION_HISTORY_SCOPE);
  useEffect(() => {
    if (search === "") {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);
  const projects = useQuery(companyProjectsQuery(companyId));
  const history = useInfiniteQuery({
    queryKey: [...queryKeys.attention(companyId), "history", { search: debouncedSearch, outcome, agentId, projectId, sort, scope }],
    queryFn: ({ pageParam, signal }) => attentionApi.history(
      companyId,
      {
        search: debouncedSearch, agentId, projectId, sort, scope, cursor: pageParam, limit: 40,
        ...(outcome === HANDLED_FOR_ME ? { handledForMe: true } : { outcome }),
      },
      { signal },
    ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const historyView = useQueryView(history);
  const waiting = historyView.kind === "loading" || historyView.kind === "reconnecting";
  useEffect(() => {
    onReadyChange?.(!waiting);
  }, [onReadyChange, waiting]);
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const label = groupBy === "task" ? item.issueIdentifier ?? item.issueTitle ?? t("decisionHistory.noTask") : groupBy === "agent" ? item.agentName ?? t("decisionHistory.otherAgents") : groupBy === "project" ? item.projectName ?? t("toolbars.decisions.noProject") : "";
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  return <div className="space-y-5" data-decision-history>
    <div role="toolbar" aria-label={t("decisionHistory.controls")} className="space-y-5">
      <ToolbarSearch query={search} onQueryChange={setSearch} label={t("decisionHistory.search")} placeholder={t("decisionHistory.searchPlaceholder")} />
      <div data-canonical-toolbar="history">
        <InboxFilter<DecisionHistoryScope> label={t("decisionHistory.whoseHistory")} heading={t("decisionHistory.whoseDecisions")} value={scope}
          options={DECISION_HISTORY_SCOPE_OPTIONS} onChange={setScope} />
        <InboxFilter label={t("decisionHistory.filterOutcomes")} heading={t("decisionHistory.outcome")} value={outcome} onChange={setOutcome}
          options={[{ value: "", label: t("decisionHistory.allOutcomes") }, ...DECISION_HISTORY_OUTCOME_OPTIONS, { value: HANDLED_FOR_ME, label: t("decisionHistory.handledForMe") }]} />
        <InboxFilter<typeof sort> label={t("decisionHistory.sortHistory")} heading={t("decisionHistory.sortBy")} value={sort} onChange={setSort}
          options={[{ value: "newest", label: t("decisionHistory.newestFirst") }, { value: "oldest", label: t("decisionHistory.oldestFirst") }]} />
        <InboxFilter label={t("decisionHistory.filterByAgent")} heading={t("nav.agents")} value={agentId} onChange={setAgentId}
          options={[{ value: "", label: t("decisionHistory.allAgents") }, ...agents.map(agent => ({ value: agent.id, label: agent.name }))]} />
        <InboxFilter label={t("decisionHistory.filterByProject")} heading={t("nav.projects")} value={projectId} onChange={setProjectId}
          options={[{ value: "", label: t("decisionHistory.allProjects") }, ...(projects.data ?? []).map(project => ({ value: project.id, label: project.name }))]} />
        <InboxFilter<Group> label={t("decisionHistory.groupHistory")} heading={t("decisionHistory.groupBy")} value={groupBy} onChange={setGroupBy}
          options={[{ value: "none", label: t("decisionHistory.noGrouping") }, { value: "task", label: t("decisionHistory.byTask") }, { value: "agent", label: t("decisionHistory.byAgent") }, { value: "project", label: t("decisionHistory.byProject") }]} />
      </div>
    </div>
    {afterControls}
    {waiting ? <p role="status" className="text-sm text-muted-foreground">{t("decisionHistory.loading")}</p> : null}
    {historyView.kind === "error" ? <QueryErrorState error={historyView.error} onRetry={historyView.retry} /> : null}
    {!waiting && historyView.kind !== "error" && !items.length && <EmptyState placement="upper"
      message={scope === "mine" && !debouncedSearch && !outcome && !agentId && !projectId ? t("decisionHistory.emptyMine") : t("decisionHistory.emptyFiltered")}
      action={scope === "mine" ? t("decisionHistory.showEveryones") : undefined}
      onAction={() => setScope("all")}
      hideActionIcon
    />}
    <div className="space-y-4">{[...groups].map(([label, entries]) => <section key={label} className="space-y-3">
      {label && <h3 className="text-sm font-medium text-muted-foreground">{label}</h3>}
      {entries.map(item => <Receipt key={item.id} item={item} userLabelMap={userLabelMap} showTimestamp />)}
    </section>)}</div>
    {history.hasNextPage ? <Button variant="outline" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>{history.isFetchingNextPage ? t("common.loading") : t("decisionHistory.loadMore")}</Button> : null}
  </div>;
}
