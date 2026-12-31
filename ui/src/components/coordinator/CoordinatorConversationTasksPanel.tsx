import { t, useTranslation } from "@/i18n";
import { useQueryView } from "@/components/QueryView";
import { useMemo, useState } from "react";
import { useCoordinatorChatTaskHandoffs } from "./CoordinatorChatTaskHandoffs";
import { CoordinatorCreatedTaskLink } from "./CoordinatorTaskCommitment";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { NativeSelect } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

/** The task list is source-conversation scoped, independent of reassignment. */
export function CoordinatorConversationTasksPanel({ conversationIssueId }: { conversationIssueId: string }) {
  useTranslation();
  const tasks = useCoordinatorChatTaskHandoffs(conversationIssueId);
  const tasksView = useQueryView(tasks);
  const waiting = ["loading", "reconnecting"].includes(tasksView.kind);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return tasks.handoffs.filter(task => (!status || task.status === status) && (!needle || `${task.identifier ?? ""} ${task.title}`.toLocaleLowerCase().includes(needle)))
      .sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : (sort === "oldest" ? 1 : -1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
  }, [tasks.handoffs, query, status, sort]);
  return <section className="space-y-4" aria-label={t("miscScreens.conversationTasks.ariaLabel")}>
    <div className="space-y-1"><h2 className="text-lg font-medium">{t("miscScreens.common.tasks")}</h2><p className="text-sm text-muted-foreground">{t("miscScreens.conversationTasks.subtitle")}</p></div>
    <ToolbarSearch query={query} onQueryChange={setQuery} label={t("miscScreens.conversationTasks.searchLabel")} placeholder={t("miscScreens.conversationTasks.searchPlaceholder")} />
    <div className="flex flex-wrap gap-2">
      <NativeSelect value={status} onChange={event => setStatus(event.target.value)} aria-label={t("miscScreens.conversationTasks.filterStatus")} className="w-auto"><option value="">{t("miscScreens.conversationTasks.allStatuses")}</option>{["todo", "in_progress", "in_review", "blocked", "done", "cancelled"].map(value => <option key={value} value={value}>{t(`miscScreens.conversationTasks.status.${value}`)}</option>)}</NativeSelect>
      <NativeSelect value={sort} onChange={event => setSort(event.target.value)} aria-label={t("miscScreens.conversationTasks.sortLabel")} className="w-auto"><option value="newest">{t("miscScreens.conversationTasks.sortNewest")}</option><option value="oldest">{t("miscScreens.conversationTasks.sortOldest")}</option><option value="title">{t("miscScreens.conversationTasks.sortTitle")}</option></NativeSelect>
    </div>
    {waiting && <p role="status" className="text-sm text-muted-foreground">{t("miscScreens.common.loadingTasks")}</p>}
    {(tasksView.kind === "error") && <div role="alert" className="space-y-2"><p className="text-sm">{t("miscScreens.conversationTasks.loadFailed")}</p><Button variant="outline" onClick={() => void tasks.refetch()}>{t("miscScreens.common.retry")}</Button></div>}
    <div className="space-y-3">{visible.map(task => <div key={task.id} className="overflow-hidden rounded-xl border border-border bg-card"><CoordinatorCreatedTaskLink task={task} /></div>)}</div>
    {!waiting && !(tasksView.kind === "error") && !visible.length && <p className="py-4 text-sm text-muted-foreground">{query || status ? t("miscScreens.conversationTasks.noMatch") : t("miscScreens.conversationTasks.empty")}</p>}
    {tasks.hasNextPage && <Button variant="outline" disabled={tasks.isFetchingNextPage} onClick={() => void tasks.fetchNextPage()}>{tasks.isFetchingNextPage ? t("miscScreens.common.loading") : t("miscScreens.conversationTasks.loadMore")}</Button>}
  </section>;
}
