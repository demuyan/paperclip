import { useState, type FormEvent } from "react";
import { useTranslation } from "@/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, MoreHorizontal, Pencil, RefreshCw } from "lucide-react";
import { agentsApi } from "@/api/agents";
import { issuesApi } from "@/api/issues";
import { queryKeys } from "@/lib/queryKeys";
import { useRecentTasks } from "@/hooks/useRecentTasks";
import {
  isTaskFocusedWarmupRoute,
  useRecentTaskOpenWarmup,
} from "@/hooks/useRecentTaskOpenWarmup";
import { useAccountIdentity } from "@/api/companies-query";
import { useOptionalToastActions } from "@/context/ToastContext";
import {
  recordRecentTask,
  removeRecentTask,
  type RecentTaskEntry,
} from "@/lib/recent-tasks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { StatusIcon } from "./StatusIcon";
import { SidebarSection } from "./SidebarSection";
import { RecentTaskNavItem } from "./RecentTaskNavItem";
import { useLocation } from "@/lib/router";
import { taskStatusIconProps } from "@/lib/task-status-presentation";

const RECENT_TASK_MENU_ITEM_CLASS =
  "h-(--profile-popover-row-height) gap-(--profile-popover-row-gap) rounded-lg px-2.5 py-0 text-(length:--text-compact) font-medium leading-(--profile-popover-label-line-height) focus:bg-accent/50 focus:text-foreground";
const RESTART_WAKE_RETRY_STORAGE_SUFFIX = ":restart-wake-retry";

function restartWakeRetryStorageKey(companyId: string, userId: string | null) {
  // Action retry state must survive changes to the recent-task snapshot format.
  return `paperclip.recentTasks:${companyId}:${userId ?? "__local_board__"}${RESTART_WAKE_RETRY_STORAGE_SUFFIX}`;
}

function readRestartWakeRetryIssueIds(storageKey: string | null) {
  if (!storageKey) return new Set<string>();
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]") as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : []);
  } catch {
    return new Set<string>();
  }
}

function setRestartWakeRetryPending(storageKey: string | null, issueId: string, pending: boolean) {
  if (!storageKey) return;
  const issueIds = readRestartWakeRetryIssueIds(storageKey);
  if (pending) issueIds.add(issueId);
  else issueIds.delete(issueId);
  try {
    if (issueIds.size > 0) window.localStorage.setItem(storageKey, JSON.stringify([...issueIds]));
    else window.localStorage.removeItem(storageKey);
  } catch {
    // Recent Tasks remains usable when browser storage is unavailable.
  }
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

export function SidebarRecentTasks({
  companyId,
  liveIssueIds,
}: {
  companyId: string | null | undefined;
  liveIssueIds: ReadonlySet<string>;
}) {
  const { userId, settled } = useAccountIdentity();

  if (!companyId || !settled) return null;

  return (
    <RecentTasksList
      key={`${companyId}:${userId ?? "__local_board__"}`}
      companyId={companyId}
      userId={userId}
      liveIssueIds={liveIssueIds}
    />
  );
}

function RecentTasksList({
  companyId,
  userId,
  liveIssueIds,
}: {
  companyId: string;
  userId: string | null;
  liveIssueIds: ReadonlySet<string>;
}) {
  const { t } = useTranslation();
  const { entries, hasMore, loadMore } = useRecentTasks({ companyId, userId });
  const { pathname } = useLocation();
  const warmupNavigationKey = pathname.replace(/^(\/[^/]+)?\/chats(?:\/.*)?$/, "$1/chats");
  const queryClient = useQueryClient();
  const toastActions = useOptionalToastActions();
  const [renameEntry, setRenameEntry] = useState<RecentTaskEntry | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [pendingAction, setPendingAction] = useState<"rename" | "archive" | "pause" | null>(null);
  const restartRetryStorageKey = restartWakeRetryStorageKey(companyId, userId);
  const isTaskFocusedRoute = isTaskFocusedWarmupRoute(pathname);
  useRecentTaskOpenWarmup({
    companyId,
    userId,
    tasks: entries,
    navigationKey: warmupNavigationKey,
    enabled: isTaskFocusedRoute,
  });

  if (entries.length === 0) return null;

  const refreshIssueQueries = async (issueId: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.issues.detail(issueId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.issues.list(companyId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.issues.activity(issueId) }),
    ]);
  };

  const beginRename = (entry: RecentTaskEntry) => {
    setRenameEntry(entry);
    setRenameValue(entry.title);
  };

  const submitRename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextTitle = renameValue.trim();
    if (!renameEntry || !nextTitle || nextTitle === renameEntry.title) {
      setRenameEntry(null);
      return;
    }

    setPendingAction("rename");
    try {
      const updated = await issuesApi.update(renameEntry.id, { title: nextTitle });
      queryClient.setQueryData(queryKeys.issues.detail(renameEntry.id), updated);
      recordRecentTask(updated, userId, Date.now());
      await refreshIssueQueries(renameEntry.id);
      setRenameEntry(null);
      toastActions?.pushToast({ title: "タスク名を変更しました", tone: "success" });
    } catch (error) {
      toastActions?.pushToast({
        title: "タスク名の変更に失敗しました",
        body: errorMessage(error, "このタスクの名前を変更できませんでした。"),
        tone: "error",
      });
    } finally {
      setPendingAction(null);
    }
  };

  const archiveTask = async (entry: RecentTaskEntry) => {
    setPendingAction("archive");
    try {
      await issuesApi.archiveFromInbox(entry.id);
      removeRecentTask(companyId, entry.id, userId);
      await refreshIssueQueries(entry.id);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.sidebarBadges(companyId),
      });
    } catch (error) {
      toastActions?.pushToast({
        title: "タスクのアーカイブに失敗しました",
        body: errorMessage(error, "このタスクを受信箱からアーカイブできませんでした。"),
        tone: "error",
      });
    } finally {
      setPendingAction(null);
    }
  };

  const toggleTaskPause = async (entry: RecentTaskEntry) => {
    setPendingAction("pause");
    try {
      const state = await issuesApi.getTreeControlState(entry.id);
      if (state.activePauseHold?.isRoot) {
        const restartIssue = await issuesApi.get(entry.id);
        setRestartWakeRetryPending(restartRetryStorageKey, entry.id, true);
        await issuesApi.releaseTreeHold(entry.id, state.activePauseHold.holdId, {
          reason: "Restarted from Recent Tasks.",
        });
        if (restartIssue.assigneeAgentId) {
          const wakeResult = await agentsApi.wakeup(
            restartIssue.assigneeAgentId,
            {
              source: "assignment",
              triggerDetail: "manual",
              reason: "recent_task_restart",
              payload: { issueId: restartIssue.id },
            },
            restartIssue.companyId,
          );
          if (!("id" in wakeResult)) {
            throw new Error(wakeResult.message ?? "The assignee wake was skipped.");
          }
        }
        setRestartWakeRetryPending(restartRetryStorageKey, entry.id, false);
        toastActions?.pushToast({ title: t("sidebar.taskRestarted"), tone: "success" });
      } else if (state.activePauseHold) {
        throw new Error("このタスクは親タスクによって一時停止されています。親タスクから再開してください。");
      } else if (readRestartWakeRetryIssueIds(restartRetryStorageKey).has(entry.id)) {
        const restartIssue = await issuesApi.get(entry.id);
        if (restartIssue.assigneeAgentId) {
          const wakeResult = await agentsApi.wakeup(
            restartIssue.assigneeAgentId,
            {
              source: "assignment",
              triggerDetail: "manual",
              reason: "recent_task_restart_retry",
              payload: { issueId: restartIssue.id },
            },
            restartIssue.companyId,
          );
          if (!("id" in wakeResult)) {
            throw new Error(wakeResult.message ?? "担当者の起動がスキップされました。");
          }
        }
        setRestartWakeRetryPending(restartRetryStorageKey, entry.id, false);
        toastActions?.pushToast({ title: t("sidebar.taskRestarted"), tone: "success" });
      } else {
        await issuesApi.createTreeHold(entry.id, {
          mode: "pause",
          reason: "Paused from Recent Tasks.",
          releasePolicy: { strategy: "manual" },
        });
        toastActions?.pushToast({ title: t("sidebar.taskPaused"), tone: "success" });
      }
      await queryClient.invalidateQueries({
        queryKey: ["issues", "tree-control-state", entry.id],
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.issues.summaries(companyId) });
    } catch (error) {
      toastActions?.pushToast({
        title: t("sidebar.taskPauseUpdateFailed"),
        body: errorMessage(error, "このタスクを一時停止または再起動できませんでした。"),
        tone: "error",
      });
    } finally {
      setPendingAction(null);
    }
  };

  const renderTaskRow = (entry: RecentTaskEntry) => (
  <div key={entry.id} className="sidebar-action-row group/recent-task relative">
    <RecentTaskNavItem
      task={entry}
      label={entry.title}
      iconNode={entry.displayStatus === "monitoring" && !liveIssueIds.has(entry.id) ? <StatusIcon {...taskStatusIconProps(entry)} /> : undefined}
      trailing={entry.status === "in_review" && entry.externalConversationState === "waiting"
        ? <span className="text-xs text-muted-foreground">{t("status.idle")}</span> : undefined}
      className="sidebar-action-link pointer-coarse:pr-8"
      liveCount={liveIssueIds.has(entry.id) ? 1 : undefined}
    />
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`${entry.title} のその他の操作`}
          className="sidebar-action-menu absolute right-2 top-(--pct-50) z-10 -translate-y-(--pct-50) text-muted-foreground pointer-events-none opacity-0 transition-opacity hover:bg-sidebar-accent dark:hover:bg-sidebar-accent hover:text-foreground focus-visible:pointer-events-auto focus-visible:opacity-100 pointer-coarse:pointer-events-auto pointer-coarse:opacity-100 pointer-coarse:before:hidden group-hover/recent-task:pointer-events-auto group-hover/recent-task:opacity-100 group-focus-within/recent-task:pointer-events-auto group-focus-within/recent-task:opacity-100 data-[state=open]:pointer-events-auto data-[state=open]:bg-sidebar-accent data-[state=open]:text-foreground data-[state=open]:opacity-100"
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="start"
        className="w-(--profile-popover-width) rounded-xl p-1.5 shadow-(--shadow-profile-popover)"
      >
        <DropdownMenuItem
          className={RECENT_TASK_MENU_ITEM_CLASS}
          onSelect={() => beginRename(entry)}
        >
          <Pencil aria-hidden="true" />
          名前を変更
        </DropdownMenuItem>
        <DropdownMenuItem
          className={RECENT_TASK_MENU_ITEM_CLASS}
          disabled={pendingAction !== null}
          onSelect={() => void archiveTask(entry)}
        >
          <Archive aria-hidden="true" />
          {t("common.archive")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className={RECENT_TASK_MENU_ITEM_CLASS}
          disabled={pendingAction !== null}
          onSelect={() => void toggleTaskPause(entry)}
        >
          <RefreshCw aria-hidden="true" />
          一時停止 / 再起動
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
  );

  return (
    <>
      <SidebarSection label={t("sidebar.recentTasks")}>
        {entries.map(renderTaskRow)}
        {hasMore ? (
          <button
            type="button"
            onClick={loadMore}
            className="w-full px-3 py-1.5 text-left text-xs text-muted-foreground hover:text-foreground"
          >
            もっと見る
          </button>
        ) : null}
      </SidebarSection>

      <Dialog
        open={renameEntry !== null}
        onOpenChange={(open) => {
          if (!open && pendingAction !== "rename") setRenameEntry(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form className="grid gap-4" onSubmit={(event) => void submitRename(event)}>
            <DialogHeader>
              <DialogTitle>タスク名を変更</DialogTitle>
              <DialogDescription>このタスクに短く分かりやすい名前を付けてください。</DialogDescription>
            </DialogHeader>
            <Input
              autoFocus
              aria-label="タスク名"
              value={renameValue}
              disabled={pendingAction === "rename"}
              onChange={(event) => setRenameValue(event.target.value)}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pendingAction === "rename"}
                onClick={() => setRenameEntry(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={pendingAction === "rename" || !renameValue.trim()}
              >
                {pendingAction === "rename" ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
