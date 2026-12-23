import { useRoutineListView } from "../hooks/useRoutineListView";
import { routineFilterKeys } from "../lib/routine-list-view";
import { buildRoutineFilterOptions, selectRoutineRows } from "../lib/routine-list-data";
import { RoutineTable, RoutineTableGroup } from "../components/RoutineTable";
import { companyProjectsQuery } from "@/lib/company-projects-query";
import { companyAgentsQuery } from "@/lib/company-agents-query";
import { useUpdateIssueMutation } from "@/hooks/useUpdateIssueMutation";
import { startTransition, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "@/lib/router";
import { Plus, Repeat } from "lucide-react";
import { routinesApi } from "../api/routines";
import { foldersApi } from "../api/folders";
import {
  routineFoldersQueryOptions,
  routineListQueryOptions,
  routineLiveRunsQueryOptions,
  routineRecentRunsQueryOptions,
  routineUserDirectoryQueryOptions,
} from "../components/routine-page/routine-query-options";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { useToastActions } from "../context/ToastContext";
import { buildCompanyUserProfileMap } from "../lib/company-members";
import { cn } from "../lib/utils";
import { queryKeys } from "../lib/queryKeys";
import { groupBy } from "../lib/groupBy";
import { createIssueDetailLocationState } from "../lib/issueDetailBreadcrumb";
import { collectLiveIssueIds } from "../lib/liveIssueIds";
import { usePublishSharedQueryData, useSharedPollingQuery } from "../hooks/useSharedPolling";
import { EmptyState } from "../components/EmptyState";
import { IssuesList } from "../components/IssuesList";
import { PageSkeleton } from "../components/PageSkeleton";
import { QueryErrorState, useQueryView } from "../components/QueryView";
import { describeError } from "../api/errors";
import { PageTabBar } from "../components/PageTabBar";
import { RoutineTableRow, nextRoutineStatus } from "../components/RoutineList";
import { routineEditPath, routinePath } from "../components/routine-page/routine-routes";
import { RoutineCreateDialog } from "../components/routine-page/RoutineCreateDialog";
import {
  RoutineRunVariablesDialog,
  type RoutineRunDialogSubmitData,
} from "../components/RoutineRunVariablesDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RoutinesToolbar, type RoutineGroupBy } from "@/components/RoutinesToolbar";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import type { RoutineListItem } from "@paperclipai/shared";
import type { FolderListItem } from "@paperclipai/shared";
import {
  AllUnfiledBanner,
  BulkBar,
  DeleteFolderDialog,
  FolderChip,
  FolderFormDialog,
  FolderRail,
  FolderSwatch,
  MobileFolderSheet,
  MoveToMenu,
  folderSearchValue,
  normalizeFolderSelection,
  selectedFolderFromList,
  type FolderSelection,
} from "../components/folders/FolderControls";
import { useRecordRoutineRunInRecents } from "@/hooks/useRecordRoutineRunInRecents";


type RoutinesTab = "routines" | "runs";
type RoutineGroup = {
  key: string;
  label: string | null;
  items: RoutineListItem[];
};

const builtInRoutineGroupKey = "__built_in_routines";


type RoutineFolderGroupMeta = { name: string; position?: number | null };

export function buildRoutineGroups(
  routines: RoutineListItem[],
  groupByValue: RoutineGroupBy,
  projectById: Map<string, { name: string }>,
  agentById: Map<string, { name: string }>,
  folderById: Map<string, RoutineFolderGroupMeta>,
): RoutineGroup[] {
  if (groupByValue === "none") {
    return [{ key: "__all", label: null, items: routines }];
  }

  if (groupByValue === "folder") {
    const groups = groupBy(routines, (routine) => routine.folderId ?? "__unfiled");
    return Object.keys(groups)
      .sort((left, right) => {
        if (left === "__unfiled" || right === "__unfiled") {
          if (left === right) return 0;
          return left === "__unfiled" ? 1 : -1;
        }

        const leftFolder = folderById.get(left);
        const rightFolder = folderById.get(right);
        const leftPosition = Number.isFinite(leftFolder?.position) ? leftFolder!.position! : Number.POSITIVE_INFINITY;
        const rightPosition = Number.isFinite(rightFolder?.position) ? rightFolder!.position! : Number.POSITIVE_INFINITY;
        const positionCompare = leftPosition - rightPosition;
        if (positionCompare !== 0) return positionCompare;

        const labelCompare = (leftFolder?.name ?? "不明なフォルダ").localeCompare(
          rightFolder?.name ?? "不明なフォルダ",
          undefined,
          { sensitivity: "base" },
        );
        return labelCompare || left.localeCompare(right);
      })
      .map((key) => ({
        key,
        label: key === "__unfiled" ? "未分類" : (folderById.get(key)?.name ?? "不明なフォルダ"),
        items: groups[key]!,
      }));
  }

  if (groupByValue === "project") {
    const groups = groupBy(routines, (routine) => routine.projectId ?? "__no_project");
    return Object.keys(groups)
      .sort((left, right) => {
        const leftLabel = left === "__no_project" ? "プロジェクトなし" : (projectById.get(left)?.name ?? "不明なプロジェクト");
        const rightLabel = right === "__no_project" ? "プロジェクトなし" : (projectById.get(right)?.name ?? "不明なプロジェクト");
        return leftLabel.localeCompare(rightLabel);
      })
      .map((key) => ({
        key,
        label: key === "__no_project" ? "プロジェクトなし" : (projectById.get(key)?.name ?? "不明なプロジェクト"),
        items: groups[key]!,
      }));
  }

  const groups = groupBy(routines, (routine) => routine.assigneeAgentId ?? "__unassigned");
  return Object.keys(groups)
    .sort((left, right) => {
      const leftLabel = left === "__unassigned" ? "未割り当て" : (agentById.get(left)?.name ?? "不明なエージェント");
      const rightLabel = right === "__unassigned" ? "未割り当て" : (agentById.get(right)?.name ?? "不明なエージェント");
      return leftLabel.localeCompare(rightLabel);
    })
    .map((key) => ({
      key,
      label: key === "__unassigned" ? "未割り当て" : (agentById.get(key)?.name ?? "不明なエージェント"),
      items: groups[key]!,
    }));
}

export function isBuiltInRoutine(routine: Pick<RoutineListItem, "originKind">) {
  return routine.originKind === "built_in_agent_bundle";
}

export function buildRoutineSections(
  routines: RoutineListItem[],
  groupByValue: RoutineGroupBy,
  projectById: Map<string, { name: string }>,
  agentById: Map<string, { name: string }>,
  folderById: Map<string, { name: string }>,
): RoutineGroup[] {
  const builtInRoutines = routines.filter(isBuiltInRoutine);
  const customRoutines = routines.filter((routine) => !isBuiltInRoutine(routine));
  const customGroups = buildRoutineGroups(customRoutines, groupByValue, projectById, agentById, folderById)
    .filter((group) => group.items.length > 0)
    .map((group) => (
      builtInRoutines.length > 0 && groupByValue === "none" && group.key === "__all"
        ? { ...group, label: "カスタムルーティン" }
        : group
    ));

  if (builtInRoutines.length === 0) return customGroups;

  return [
    ...customGroups,
    {
      key: builtInRoutineGroupKey,
      label: "組み込みルーティン",
      items: builtInRoutines,
    },
  ];
}


function buildRoutinesTabHref(tab: RoutinesTab) {
  return tab === "runs" ? "/routines?tab=runs" : "/routines";
}

export function Routines() {
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useToastActions();
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [folderDialogTarget, setFolderDialogTarget] = useState<FolderListItem | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<FolderListItem | null>(null);
  const [mobileFoldersOpen, setMobileFoldersOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedRoutineIds, setSelectedRoutineIds] = useState<string[]>([]);
  const [moveAfterCreateIds, setMoveAfterCreateIds] = useState<string[]>([]);
  const [runningRoutineId, setRunningRoutineId] = useState<string | null>(null);
  const [statusMutationRoutineId, setStatusMutationRoutineId] = useState<string | null>(null);
  const [runDialogRoutine, setRunDialogRoutine] = useState<RoutineListItem | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [createFolderId, setCreateFolderId] = useState<string | null>(null);
  const activeTab: RoutinesTab = searchParams.get("tab") === "runs" ? "runs" : "routines";
  const [routineViewState, updateRoutineView] = useRoutineListView(selectedCompanyId);
  const query = routineViewState.query;
  const folderSelection = normalizeFolderSelection(searchParams.get("folder"));

  useEffect(() => {
    setBreadcrumbs([{ label: "ルーティン" }]);
  }, [setBreadcrumbs]);

  const routinesQuery = useQuery({
    ...routineListQueryOptions(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const { data: routines, isLoading } = routinesQuery;
  const routinesView = useQueryView(routinesQuery);
  const { data: routineFolders, isLoading: foldersLoading } = useQuery({
    ...routineFoldersQueryOptions(selectedCompanyId!),
    enabled: !!selectedCompanyId && activeTab === "routines",
  });
  const { data: agents } = useQuery({
    ...companyAgentsQuery(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const { data: projects } = useQuery({
    ...companyProjectsQuery(selectedCompanyId!, { includeArchived: true }),
    enabled: !!selectedCompanyId,
  });
  const companyMembersQuery = useQuery({
    ...routineUserDirectoryQueryOptions(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const { data: companyMembers } = companyMembersQuery;
  const companyMembersView = useQueryView(companyMembersQuery);
  const recentRunsQuery = useQuery({
    ...routineRecentRunsQueryOptions(selectedCompanyId!),
    enabled: !!selectedCompanyId && activeTab === "runs",
  });
  const { data: routineExecutionIssues, isLoading: recentRunsLoading } = recentRunsQuery;
  const recentRunsView = useQueryView(recentRunsQuery);
  const liveRunsQueryKey = queryKeys.liveRuns(selectedCompanyId!);
  const sharedLiveRuns = useSharedPollingQuery({
    companyId: selectedCompanyId,
    resourceKey: "live-runs",
    queryKey: liveRunsQueryKey,
    enabled: !!selectedCompanyId && activeTab === "runs",
    // Event-sourced via LiveUpdatesProvider (GitHub issue 9627); no interval poll needed.
    refetchInterval: false,
    leaderOnly: true,
  });
  const { data: liveRuns, dataUpdatedAt: liveRunsUpdatedAt } = useQuery({
    ...routineLiveRunsQueryOptions(selectedCompanyId!),
    enabled: sharedLiveRuns.enabled,
    refetchInterval: sharedLiveRuns.refetchInterval,
  });
  usePublishSharedQueryData(sharedLiveRuns, liveRuns, liveRunsUpdatedAt);


  const createFolder = useMutation({
    mutationFn: (payload: { name: string; color: string | null }) =>
      foldersApi.create(selectedCompanyId!, { kind: "routine", ...payload }),
    onSuccess: async (folder) => {
      setFolderDialogOpen(false);
      setFolderDialogTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(selectedCompanyId!, "routine") });
      if (moveAfterCreateIds.length > 0) {
        const ids = moveAfterCreateIds;
        setMoveAfterCreateIds([]);
        try {
          await Promise.all(ids.map((itemId) =>
            foldersApi.moveItem(selectedCompanyId!, { kind: "routine", itemId, folderId: folder.id })
          ));
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.routines.list(selectedCompanyId!) }),
            queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(selectedCompanyId!, "routine") }),
          ]);
        } catch (moveError) {
          pushToast({
            title: "フォルダを作成しましたが、移動に失敗しました",
            body: describeError(moveError, { action: "選択したルーティンの移動" }).body,
            tone: "error",
          });
          return;
        }
      } else {
        setFolderSelection(folder.id);
      }
      pushToast({ title: "フォルダを作成しました", body: folder.name, tone: "success" });
    },
    onError: (mutationError) => {
      pushToast({
        title: "フォルダの保存に失敗しました",
        body: describeError(mutationError, { action: "フォルダの保存" }).body,
        tone: "error",
      });
    },
  });
  const updateFolder = useMutation({
    mutationFn: ({ folderId, payload }: { folderId: string; payload: { name?: string; color?: string | null } }) =>
      foldersApi.update(selectedCompanyId!, folderId, payload),
    onSuccess: async () => {
      setFolderDialogOpen(false);
      setFolderDialogTarget(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(selectedCompanyId!, "routine") });
    },
    onError: (mutationError) => {
      pushToast({
        title: "フォルダの保存に失敗しました",
        body: describeError(mutationError, { action: "フォルダの更新" }).body,
        tone: "error",
      });
    },
  });
  const deleteFolder = useMutation({
    mutationFn: (folderId: string) => foldersApi.delete(selectedCompanyId!, folderId),
    onSuccess: async (_, folderId) => {
      if (folderSelection === folderId) setFolderSelection("all");
      setDeleteFolderTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.list(selectedCompanyId!) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(selectedCompanyId!, "routine") }),
      ]);
      pushToast({ title: "フォルダを削除しました", body: "項目は「未分類」に移動されました。", tone: "success" });
    },
    onError: (mutationError) => {
      pushToast({
        title: "フォルダの削除に失敗しました",
        body: describeError(mutationError, { action: "フォルダの削除" }).body,
        tone: "error",
      });
    },
  });
  const moveRoutineToFolder = useMutation({
    mutationFn: ({ itemId, folderId }: { itemId: string; folderId: string | null }) =>
      foldersApi.moveItem(selectedCompanyId!, { kind: "routine", itemId, folderId }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.list(selectedCompanyId!) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(selectedCompanyId!, "routine") }),
      ]);
    },
    onError: (mutationError) => {
      pushToast({
        title: "移動に失敗しました",
        body: describeError(mutationError, { action: "ルーティンの移動" }).body,
        tone: "error",
      });
    },
  });
  const updateIssue = useUpdateIssueMutation({
    companyId: selectedCompanyId,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...queryKeys.issues.list(selectedCompanyId!), "routine-executions"] });
    },
  });

  const updateRoutineStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => routinesApi.update(id, { status }),
    onMutate: ({ id }) => {
      setStatusMutationRoutineId(id);
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.list(selectedCompanyId!) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.detail(variables.id) }),
      ]);
    },
    onSettled: () => {
      setStatusMutationRoutineId(null);
    },
    onError: (mutationError) => {
      pushToast({
        title: "ルーティンの更新に失敗しました",
        body: describeError(mutationError, { action: "ルーティンの更新" }).body,
        tone: "error",
      });
    },
  });

  const recordRoutineRunInRecents = useRecordRoutineRunInRecents();
  const runRoutine = useMutation({
    mutationFn: ({ id, data }: { id: string; data?: RoutineRunDialogSubmitData }) => routinesApi.run(id, {
      ...(data?.variables && Object.keys(data.variables).length > 0 ? { variables: data.variables } : {}),
      ...(data?.assigneeAgentId !== undefined ? { assigneeAgentId: data.assigneeAgentId } : {}),
      ...(data?.projectId !== undefined ? { projectId: data.projectId } : {}),
      ...(data?.executionWorkspaceId !== undefined ? { executionWorkspaceId: data.executionWorkspaceId } : {}),
      ...(data?.executionWorkspacePreference !== undefined
        ? { executionWorkspacePreference: data.executionWorkspacePreference }
        : {}),
      ...(data?.executionWorkspaceSettings !== undefined
        ? { executionWorkspaceSettings: data.executionWorkspaceSettings }
        : {}),
    }),
    onMutate: ({ id }) => {
      setRunningRoutineId(id);
    },
    onSuccess: async (run, { id }) => {
      recordRoutineRunInRecents(run);
      setRunDialogRoutine(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.list(selectedCompanyId!) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.detail(id) }),
      ]);
    },
    onSettled: () => {
      setRunningRoutineId(null);
    },
    onError: (mutationError) => {
      pushToast({
        title: "ルーティンの実行に失敗しました",
        body: describeError(mutationError, { action: "ルーティン実行の開始" }).body,
        tone: "error",
      });
    },
  });

  const agentById = useMemo(
    () => new Map((agents ?? []).map((agent) => [agent.id, agent])),
    [agents],
  );
  const projectById = useMemo(
    () => new Map((projects ?? []).map((project) => [project.id, project])),
    [projects],
  );
  const folderById = useMemo(
    () => new Map((routineFolders?.folders ?? []).map((folder) => [folder.id, folder])),
    [routineFolders],
  );
  const liveIssueIds = useMemo(() => collectLiveIssueIds(liveRuns, routineExecutionIssues), [liveRuns, routineExecutionIssues]);
  const userById = useMemo(() => buildCompanyUserProfileMap(companyMembers?.users), [companyMembers]);
  const filterOptions = useMemo(() => buildRoutineFilterOptions({ projects: projects ?? [], agents: agents ?? [], userById, routines: routines ?? [] }), [projects, agents, userById, routines]);
  const { visibleRoutines, sortedRoutines, railFolderResult } = useMemo(
    () => selectRoutineRows(routines ?? [], routineViewState, routineFolders, folderSelection),
    [routines, routineViewState, routineFolders, folderSelection],
  );
  const routineSections = useMemo(
    () => buildRoutineSections(sortedRoutines, routineViewState.groupBy, projectById, agentById, folderById),
    [agentById, folderById, projectById, routineViewState.groupBy, sortedRoutines],
  );
  const recentRunsIssueLinkState = useMemo(
    () =>
      createIssueDetailLocationState(
        "最近の実行",
        buildRoutinesTabHref("runs"),
        "issues",
      ),
    [],
  );
  const activeFolder = selectedFolderFromList(routineFolders?.folders ?? [], folderSelection);
  const hasRoutineFolders = (routineFolders?.folders.length ?? 0) > 0;
  const canShowFolderRail = activeTab === "routines" && routineViewState.groupBy === "folder" && hasRoutineFolders;
  const showFolderRail = canShowFolderRail && !routineViewState.folderRailCollapsed;

  function handleTabChange(tab: string) {
    startTransition(() => navigate(buildRoutinesTabHref(tab === "runs" ? "runs" : "routines")));
  }

  function setFolderSelection(selection: FolderSelection) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      const value = folderSearchValue(selection);
      if (value) params.set("folder", value);
      else params.delete("folder");
      return params;
    });
  }

  function openCreateFolder(moveItemIds: string[] = []) {
    setMoveAfterCreateIds(moveItemIds);
    setFolderDialogTarget(null);
    setFolderDialogOpen(true);
  }

  function openCreateRoutine() {
    setCreateFolderId(folderSelection === "all" || folderSelection === "unfiled" ? null : folderSelection);
    setComposerOpen(true);
  }

  async function moveSelectedRoutines(folderId: string | null) {
    const ids = selectedRoutineIds;
    if (ids.length === 0) return;
    try {
      await Promise.all(ids.map((itemId) => foldersApi.moveItem(selectedCompanyId!, { kind: "routine", itemId, folderId })));
      setSelectedRoutineIds([]);
      setSelectMode(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.routines.list(selectedCompanyId!) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.folders.list(selectedCompanyId!, "routine") }),
      ]);
      pushToast({ title: "ルーティンを移動しました", body: `${ids.length} 件のルーティンをフォルダに整理しました。`, tone: "success" });
    } catch (moveError) {
      pushToast({
        title: "ルーティンの移動に失敗しました",
        body: describeError(moveError, { action: "選択したルーティンの移動" }).body,
        tone: "error",
      });
    }
  }

  function handleRunNow(routine: RoutineListItem) {
    setRunDialogRoutine(routine);
  }

  function handleToggleEnabled(routine: RoutineListItem, enabled: boolean) {
    if (!enabled && !routine.assigneeAgentId) {
      pushToast({
        title: "デフォルトのエージェントが必要です",
        body: "ルーティンの自動化を有効にする前に、デフォルトのエージェントを設定してください。",
        tone: "warn",
      });
      return;
    }
    updateRoutineStatus.mutate({
      id: routine.id,
      status: nextRoutineStatus(routine.status, !enabled),
    });
  }

  function handleToggleArchived(routine: RoutineListItem) {
    updateRoutineStatus.mutate({
      id: routine.id,
      status: routine.status === "archived" ? "active" : "archived",
    });
  }

  if (!selectedCompanyId) {
    return <EmptyState placement="upper" icon={Repeat} message="会社を選択するとルーティンが表示されます。" />;
  }

  // Keep loaded routines on screen through a failed refetch; only a real
  // failure, or an outage before the first load, replaces the page.
  if (isLoading || routinesView.kind === "reconnecting") {
    return <PageSkeleton variant="issues-list" />;
  }

  const emptyList = activeTab === "routines" && sortedRoutines.length === 0;
  return (
    <div className={cn("space-y-6", emptyList && "empty-state-page")}>
      <h1 className="sr-only">ルーティン</h1>
      <RoutinesToolbar
        showListControls={activeTab === "routines"}
        query={query} onQueryChange={query => updateRoutineView({ query })}
        sortField={routineViewState.sortField} sortDir={routineViewState.sortDir} groupBy={routineViewState.groupBy}
        onSortChange={(sortField, sortDir) => updateRoutineView({ sortField, sortDir })}
        onGroupChange={groupBy => updateRoutineView({ groupBy, collapsedGroups: [] })}
        onNewFolder={routineViewState.groupBy === "folder" && routineFolders && !hasRoutineFolders ? () => openCreateFolder() : undefined}
        onCreateRoutine={openCreateRoutine}
        filters={routineViewState} filterOptions={filterOptions} onFiltersChange={updateRoutineView}
        columns={routineViewState.columns} onColumnsChange={columns => updateRoutineView({ columns })}
        folderRailCollapsed={routineViewState.folderRailCollapsed}
        onToggleFolderRail={canShowFolderRail ? () => updateRoutineView({ folderRailCollapsed: !routineViewState.folderRailCollapsed }) : undefined}
        tasksHref="/issues?view=all&originKind=routine_execution&sortField=created&sortDir=desc"
      />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <PageTabBar
          align="start"
          value={activeTab}
          onValueChange={handleTabChange}
          items={[
            { value: "routines", label: "ルーティン" },
            { value: "runs", label: "最近の実行" },
          ]}
        />
        <TabsContent value="routines" className="space-y-4">
          {routineViewState.groupBy === "folder" ? (
            <div className="md:hidden">
              <FolderChip
                result={railFolderResult}
                selection={folderSelection}
                allLabel="すべてのルーティン"
                onClick={() => setMobileFoldersOpen(true)}
              />
            </div>
          ) : null}
        </TabsContent>
        <TabsContent value="runs">
          <IssuesList
            issues={routineExecutionIssues ?? []}
            isLoading={recentRunsLoading || recentRunsView.kind === "reconnecting"}
            error={recentRunsView.kind === "error" ? (recentRunsView.error as Error) : null}
            onRetry={recentRunsView.retry}
            retrying={recentRunsView.isFetching}
            agents={agents}
            projects={projects}
            liveIssueIds={liveIssueIds}
            viewStateKey="paperclip:routine-recent-runs-view"
            issueLinkState={recentRunsIssueLinkState}
            onUpdateIssue={(id, data) => updateIssue.mutate({ id, data })}
          />
        </TabsContent>
      </Tabs>

      {selectedCompanyId ? (
        <RoutineCreateDialog
          companyId={selectedCompanyId}
          open={composerOpen}
          onOpenChange={setComposerOpen}
          folderId={createFolderId}
        />
      ) : null}

      {routinesView.kind === "error" ? (
        <QueryErrorState
          error={routinesView.error}
          action="ルーティンの読み込み"
          onRetry={routinesView.retry}
          retrying={routinesView.isFetching}
        />
      ) : null}

      {activeTab === "routines" && companyMembersView.kind === "error" ? (
        <QueryErrorState error={companyMembersView.error} action="担当者の読み込み" size="inline"
          onRetry={companyMembersView.retry} retrying={companyMembersView.isFetching} />
      ) : null}

      {activeTab === "routines" ? (
        <div className={cn(showFolderRail && "flex gap-4", emptyList && "flex flex-1")}>
          {showFolderRail ? (
            <FolderRail
              result={railFolderResult}
              selection={folderSelection}
              allLabel="すべてのルーティン"
              itemLabelPlural="ルーティン"
              loading={foldersLoading}
              onSelect={setFolderSelection}
              onCreate={() => openCreateFolder()}
              onRename={(folder, name) => updateFolder.mutate({ folderId: folder.id, payload: { name } })}
              onEdit={(folder) => {
                setFolderDialogTarget(folder);
                setFolderDialogOpen(true);
              }}
              onDelete={setDeleteFolderTarget}
              onCollapse={() => updateRoutineView({ folderRailCollapsed: true })}
            />
          ) : null}
          <div className={cn("min-w-0 flex-1", emptyList && "flex flex-col")}>
          {routineViewState.groupBy === "folder" && hasRoutineFolders ? (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {folderSelection === "all" ? <FolderIconHeader label="すべてのルーティン" count={sortedRoutines.length} /> : (
                <div className="flex min-w-0 items-center gap-2 text-sm">
                  <FolderSwatch color={activeFolder?.color} />
                  <span className="truncate font-medium">{folderSelection === "unfiled" ? "未分類" : activeFolder?.name ?? "フォルダ"}</span>
                  <span className="text-muted-foreground">{sortedRoutines.length} 件のルーティン</span>
                </div>
              )}
            </div>
          ) : null}
          {routineViewState.groupBy === "folder" && !hasRoutineFolders && !foldersLoading && visibleRoutines.length > 0 ? (
            <AllUnfiledBanner
              storageKey={`paperclip:routines-folder-nudge:${selectedCompanyId ?? "none"}`}
              itemLabelPlural="ルーティン"
              onCreateFolder={() => openCreateFolder()}
            />
          ) : null}
          {canShowFolderRail ? <Button variant="ghost" size="sm" onClick={() => setSelectMode(current => !current)}>{selectMode ? "完了" : "選択"}</Button> : null}
          {selectMode ? (
            <BulkBar
              selectedCount={selectedRoutineIds.length}
              folders={routineFolders?.folders ?? []}
              onMove={(folderId) => void moveSelectedRoutines(folderId)}
              onCreateAndMove={() => openCreateFolder(selectedRoutineIds)}
              onClear={() => setSelectedRoutineIds([])}
              onDone={() => {
                setSelectMode(false);
                setSelectedRoutineIds([]);
              }}
            />
          ) : null}
          {visibleRoutines.length === 0 && !routineViewState.statuses.length ? (
            <EmptyState placement="upper" message="有効なルーティンはありません。" action="新しいルーティン" onAction={openCreateRoutine} />
          ) : sortedRoutines.length === 0 ? (
            <EmptyState placement="upper"
              message={query.trim() ? "検索条件に一致するルーティンがありません。" : routineFilterKeys.some(key => routineViewState[key].length) || folderSelection === "all" ? "この表示条件に一致するルーティンがありません。" : "このフォルダは空です。"}
              action={folderSelection !== "all" ? "このフォルダに新しいルーティンを作成" : undefined}
              onAction={openCreateRoutine}
            />
          ) : (
            <RoutineTable columns={routineViewState.columns} label="ルーティン" selectMode={selectMode} grouped>
              {routineSections.map((group) => {
                const isOpen = !routineViewState.collapsedGroups.includes(group.key);
                return (
                  <RoutineTableGroup
                    key={group.key}
                    label={group.label}
                    count={group.items.length}
                    open={isOpen}
                    onOpenChange={(open) => {
                      updateRoutineView({
                        collapsedGroups: open
                          ? routineViewState.collapsedGroups.filter((item) => item !== group.key)
                          : [...routineViewState.collapsedGroups, group.key],
                      });
                    }}
                  >
                    {group.items.map((routine) => (
                      <RoutineTableRow
                        key={routine.id}
                        routine={routine}
                        columns={routineViewState.columns}
                        userById={userById}
                        projectById={projectById}
                        agentById={agentById}
                        runningRoutineId={runningRoutineId}
                        statusMutationRoutineId={statusMutationRoutineId}
                        href={routinePath(routine.id)}
                        configureHref={routineEditPath(routine.id)}
                        runNowButton
                        divider={false}
                        onRunNow={handleRunNow}
                        onToggleEnabled={handleToggleEnabled}
                        onToggleArchived={handleToggleArchived}
                        selectMode={selectMode}
                        selected={selectedRoutineIds.includes(routine.id)}
                        onSelectChange={(selectedRoutine, selected) => {
                          setSelectedRoutineIds((current) =>
                            selected
                              ? Array.from(new Set([...current, selectedRoutine.id]))
                              : current.filter((id) => id !== selectedRoutine.id)
                          );
                        }}
                        extraMenuItems={
                          <MoveToMenu
                            folders={routineFolders?.folders ?? []}
                            currentFolderId={routine.folderId ?? null}
                            onMove={(folderId) => {
                              const previousFolderId = routine.folderId ?? null;
                              moveRoutineToFolder.mutate({ itemId: routine.id, folderId });
                              pushToast({
                                title: "ルーティンを移動しました",
                                body: folderId
                                  ? `「${routine.title}」を ${routineFolders?.folders.find((folder) => folder.id === folderId)?.name ?? "フォルダ"} に移動しました。`
                                  : `「${routine.title}」を「未分類」に移動しました。`,
                                tone: "success",
                                action: {
                                  label: "元に戻す",
                                  onClick: () => moveRoutineToFolder.mutate({ itemId: routine.id, folderId: previousFolderId }),
                                },
                              });
                            }}
                            onCreateAndMove={() => openCreateFolder([routine.id])}
                          />
                        }
                      />
                    ))}
                  </RoutineTableGroup>
                );
              })}
            </RoutineTable>
          )}
          </div>
        </div>
      ) : null}

      <FolderFormDialog
        open={folderDialogOpen}
        kind="routine"
        folder={folderDialogTarget}
        pending={createFolder.isPending || updateFolder.isPending}
        onOpenChange={setFolderDialogOpen}
        onSubmit={(payload) => {
          if (folderDialogTarget) updateFolder.mutate({ folderId: folderDialogTarget.id, payload });
          else createFolder.mutate(payload);
        }}
      />
      <DeleteFolderDialog
        open={deleteFolderTarget !== null}
        folder={deleteFolderTarget}
        itemLabelPlural="ルーティン"
        pending={deleteFolder.isPending}
        onOpenChange={(open) => {
          if (!open) setDeleteFolderTarget(null);
        }}
        onConfirm={() => {
          if (deleteFolderTarget) deleteFolder.mutate(deleteFolderTarget.id);
        }}
      />
      <MobileFolderSheet
        open={mobileFoldersOpen}
        onOpenChange={setMobileFoldersOpen}
        result={railFolderResult}
        selection={folderSelection}
        allLabel="すべてのルーティン"
        itemLabelPlural="ルーティン"
        onSelect={setFolderSelection}
        onCreate={() => openCreateFolder()}
      />

      <RoutineRunVariablesDialog
        open={runDialogRoutine !== null}
        onOpenChange={(next) => {
          if (!next) setRunDialogRoutine(null);
        }}
        companyId={selectedCompanyId}
        routineName={runDialogRoutine?.title ?? null}
        agents={agents ?? []}
        projects={projects ?? []}
        defaultProjectId={runDialogRoutine?.projectId ?? null}
        defaultAssigneeAgentId={runDialogRoutine?.assigneeAgentId ?? null}
        variables={runDialogRoutine?.variables ?? []}
        isPending={runRoutine.isPending}
        onSubmit={(data) => {
          if (!runDialogRoutine) return;
          runRoutine.mutate({ id: runDialogRoutine.id, data });
        }}
      />
    </div>
  );
}

function FolderIconHeader({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <Repeat className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="truncate font-medium">{label}</span>
      <span className="text-muted-foreground">{count} 件のルーティン</span>
    </div>
  );
}
