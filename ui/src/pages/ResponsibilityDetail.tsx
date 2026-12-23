import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  LinkResponsibility,
  ResponsibilityDetail as ResponsibilityDetailData,
  UpdateResponsibility,
} from "@paperclipai/shared";
import { describeError } from "@/api/errors";
import { instanceSettingsApi } from "@/api/instanceSettings";
import { responsibilitiesApi } from "@/api/responsibilities";
import { ResponsibilityCoordinationView } from "@/components/coordination/ResponsibilityCoordinationView";
import { PageSkeleton } from "@/components/PageSkeleton";
import { QueryErrorState, QueryView, isQueryViewSettled, useQueryView } from "@/components/QueryView";
import { useAgentDirectory } from "@/components/responsibilities/AgentsWorking";
import { useResponsibilityAreas } from "@/components/responsibilities/AreaDialogs";
import { ResponsibilityDelegateDialog } from "@/components/responsibilities/ResponsibilityDelegateDialog";
import { ResponsibilityOneScreen } from "@/components/responsibilities/ResponsibilityOneScreen";
import { ResponsibilityOneScreenV2 } from "@/components/responsibilities/ResponsibilityOneScreenV2";
import {
  ResponsibilityPageLayout,
  type ResponsibilityPageActions,
  type ResponsibilityPageLayoutProps,
  type UnlinkRequest,
} from "@/components/responsibilities/ResponsibilityPageLayout";
import { ResponsibilityScorecard } from "@/components/responsibilities/ResponsibilityScorecard";
import { ResponsibilityWhatsMoving } from "@/components/responsibilities/ResponsibilityWhatsMoving";
import { usePageView } from "@/components/responsibilities/usePageView";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { usePageContentReady } from "@/hooks/usePageContentReady";
import { useResolvedViewerId } from "@/hooks/useResolvedViewerId";
import { useCompany } from "@/context/CompanyContext";
import { Link, useNavigate, useParams } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import {
  RESPONSIBILITY_PAGE_DEFAULT_VIEW,
  RESPONSIBILITY_PAGE_VIEW_OPTIONS,
} from "@/lib/responsibility-views";

interface NewTaskLaunch {
  defaultTitle: string;
  projectId?: string | null;
}

/**
 * The page's data and mutations for one responsibility, so any layout can
 * take them: agents, areas, saving fields and status, removing (with undo)
 * and deleting.
 */
function useResponsibilityPage(responsibility: ResponsibilityDetailData, companyId: string) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [removed, setRemoved] = useState<{ label: string; relink: LinkResponsibility } | null>(null);
  const directory = useAgentDirectory(companyId);
  const areasQuery = useResponsibilityAreas(companyId);
  const detailKey = [...queryKeys.responsibilities.detail(responsibility.id), companyId, responsibility.ownerUserId];
  const refreshAll = () => queryClient.invalidateQueries({ queryKey: queryKeys.responsibilities.all });

  const update = useMutation({
    mutationFn: (patch: UpdateResponsibility) => responsibilitiesApi.update(responsibility.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData<ResponsibilityDetailData>(detailKey, (old) => (old ? { ...old, ...updated } : old));
      void refreshAll();
    },
  });
  const remove = useMutation({
    mutationFn: () => responsibilitiesApi.remove(responsibility.id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: detailKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.responsibilities.overviews(companyId) });
      navigate("/responsibilities");
    },
  });
  const unlink = useMutation({
    mutationFn: (request: UnlinkRequest) => responsibilitiesApi.unlink(responsibility.id, request.linkId),
    onSuccess: (_link, request) => {
      setRemoved({ label: request.label, relink: request.relink });
      void refreshAll();
    },
  });
  const relink = useMutation({
    mutationFn: (body: LinkResponsibility) => responsibilitiesApi.link(responsibility.id, body),
    onSuccess: () => {
      setRemoved(null);
      void refreshAll();
    },
  });
  return { directory, areas: areasQuery.data ?? [], update, remove, unlink, relink, removed, navigate };
}

function ResponsibilityView({ responsibility, companyId }: { responsibility: ResponsibilityDetailData; companyId: string }) {
  const page = useResponsibilityPage(responsibility, companyId);
  const { update, remove, unlink, relink, removed, navigate } = page;
  const [newTask, setNewTask] = useState<NewTaskLaunch | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // One page, no switch between views. Editing the bar from an older view and
  // reviewing a proposal visit the full layout.
  const { view, visiting, visit, leave } = usePageView(RESPONSIBILITY_PAGE_VIEW_OPTIONS, RESPONSIBILITY_PAGE_DEFAULT_VIEW);
  const now = useMemo(() => new Date(), []);

  // "Edit the bar" outside the full layout runs the full layout's own bar
  // flow: the one the bar card owns (talking it through with an agent, or its
  // private dialog when no agent can), so this stays the single seam to
  // repoint when that flow changes.
  const pendingBarEdit = useRef(false);
  useEffect(() => {
    if (!pendingBarEdit.current || view !== "full") return;
    pendingBarEdit.current = false;
    const frame = requestAnimationFrame(() => {
      const card = document.getElementById("responsibility-bar");
      card?.scrollIntoView?.({ block: "start" });
      card?.querySelector<HTMLButtonElement>("button[data-bar-edit-primary]")?.click();
    });
    return () => cancelAnimationFrame(frame);
  }, [view]);
  const editBar = () => {
    pendingBarEdit.current = true;
    visit("full");
  };

  const actions: ResponsibilityPageActions = {
    saveTitle: (title) => update.mutateAsync({ title }),
    saveDescription: (description) => update.mutateAsync({ description }),
    setStatus: (status) => update.mutate({ status }),
    requestDelete: () => setConfirmDelete(true),
    newTask: setNewTask,
    unlink: (request) => unlink.mutate(request),
    unlinkingId: unlink.isPending ? unlink.variables?.linkId ?? null : null,
    onProposalReviewed: ({ dismissed }) => {
      if (dismissed.length > 0) navigate("/responsibilities");
    },
  };

  const notices = (
    <>
      {update.error ? (
        <p role="alert" className="text-sm text-destructive">
          変更を保存できませんでした。 {describeError(update.error).body}
        </p>
      ) : null}
      {removed ? (
        <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>「{removed.label}」をこの責任から外しました。項目自体は残っており、他の責任への紐付けも維持されます。</span>
          <Button size="xs" variant="ghost" disabled={relink.isPending} onClick={() => relink.mutate(removed.relink)}>
            元に戻す
          </Button>
        </div>
      ) : null}
      {unlink.error ? (
        <p role="alert" className="text-sm text-destructive">
          この責任から外せませんでした。 {describeError(unlink.error).body}
        </p>
      ) : null}
      {relink.error ? (
        <p role="alert" className="text-sm text-destructive">
          元に戻せませんでした。 {describeError(relink.error).body}
        </p>
      ) : null}
    </>
  );

  const layoutProps: ResponsibilityPageLayoutProps = {
    responsibility,
    companyId,
    agents: page.directory.agents,
    agentsById: page.directory.byId,
    areas: page.areas,
    now,
    actions,
    notices,
  };
  const viewProps = {
    ...layoutProps,
    onReviewProposal: () => visit("full"),
    onEditBar: responsibility.status === "dismissed" ? undefined : editBar,
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        {visiting ? (
          <div className="mx-auto flex w-full max-w-5xl justify-end">
            <Button variant="ghost" onClick={leave} data-responsibility-back="">
              戻る
            </Button>
          </div>
        ) : null}
        {view === "scorecard" ? (
          <ResponsibilityScorecard {...viewProps} />
        ) : view === "moving" ? (
          <ResponsibilityWhatsMoving {...viewProps} />
        ) : view === "one_screen" ? (
          <ResponsibilityOneScreen {...viewProps} />
        ) : view === "one_screen_v2" ? (
          <ResponsibilityOneScreenV2 {...viewProps} />
        ) : (
          <ResponsibilityPageLayout {...layoutProps} />
        )}
      </div>

      {newTask ? (
        <ResponsibilityDelegateDialog
          open
          onOpenChange={(open) => {
            if (!open) setNewTask(null);
          }}
          companyId={companyId}
          responsibility={{ id: responsibility.id, title: responsibility.title }}
          defaultTitle={newTask.defaultTitle}
          projectId={newTask.projectId ?? null}
        />
      ) : null}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{responsibility.title} を削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              この操作により、責任・基準・数値が削除されます。紐付けられたプロジェクト、タスク、ルーティンは残ります。履歴を残したまま担当を外れる場合は、代わりに「手放す」を選択してください。
            </AlertDialogDescription>
          </AlertDialogHeader>
          {remove.error ? (
            <p role="alert" className="text-sm text-destructive">
              削除できませんでした。 {describeError(remove.error).body}
            </p>
          ) : null}
          <AlertDialogFooter className="items-center sm:justify-between">
            <AlertDialogCancel>残す</AlertDialogCancel>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {remove.isPending ? "削除中…" : "責任を削除"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function LegacyResponsibilityDetail({
  responsibilityId,
  selectedCompanyId,
}: {
  responsibilityId: string;
  selectedCompanyId: string;
}) {
  const { setBreadcrumbs } = useBreadcrumbs();
  const viewer = useResolvedViewerId();
  const { userId } = viewer;
  const detailQuery = useQuery({
    queryKey: [...queryKeys.responsibilities.detail(responsibilityId), selectedCompanyId, userId],
    queryFn: () => responsibilitiesApi.get(responsibilityId),
    enabled: !!responsibilityId && !!selectedCompanyId && !!userId,
  });
  const detailView = useQueryView(detailQuery);
  usePageContentReady(
    Boolean(viewer.error) ||
      (viewer.loaded && !userId) ||
      (Boolean(userId) && isQueryViewSettled(detailView.kind)),
  );
  const title = detailQuery.data?.title;

  useEffect(() => {
    setBreadcrumbs([
      { label: "ダッシュボード", href: "/responsibilities" },
      ...(title ? [{ label: title }] : []),
    ]);
  }, [setBreadcrumbs, title]);

  if (viewer.error) {
    return (
      <QueryErrorState
        size="page"
        error={viewer.error}
        action="この責任の読み込み"
        onRetry={() => { void viewer.retry(); }}
      />
    );
  }

  return (
    <QueryView
      query={detailQuery}
      size="page"
      action="この責任の読み込み"
      loading={<PageSkeleton variant="detail" />}
      notFound={
        <div className="mx-auto flex max-w-xl flex-col items-start gap-3 py-10">
          <h1 className="text-xl font-semibold text-foreground">この責任は利用できません</h1>
          <p className="text-sm text-muted-foreground">削除されたか、他のユーザーの所有である可能性があります。</p>
          <Button asChild variant="outline">
            <Link to="/responsibilities">ダッシュボードに戻る</Link>
          </Button>
        </div>
      }
    >
      {(responsibility) =>
        responsibility.companyId === selectedCompanyId ? (
          <ResponsibilityView responsibility={responsibility} companyId={selectedCompanyId} />
        ) : (
          <div className="mx-auto flex max-w-xl flex-col items-start gap-3 py-10">
            <h1 className="text-xl font-semibold text-foreground">この責任は別の組織に属しています</h1>
            <Button asChild variant="outline">
              <Link to="/responsibilities">ダッシュボードに戻る</Link>
            </Button>
          </div>
        )
      }
    </QueryView>
  );
}

/** One responsibility: renders the workflow coordination view when experimental Records are enabled, otherwise the classic view. */
export function ResponsibilityDetail() {
  const { responsibilityId } = useParams<{ responsibilityId: string }>();
  const { selectedCompanyId, loading: companiesLoading } = useCompany();
  const experimentalQuery = useQuery({
    queryKey: queryKeys.instance.experimentalSettings,
    queryFn: () => instanceSettingsApi.getExperimental(),
  });
  const experimentalView = useQueryView(experimentalQuery);
  const experimentalSettled = isQueryViewSettled(experimentalView.kind);
  const delegatesToChild = Boolean(selectedCompanyId && responsibilityId && experimentalSettled);
  usePageContentReady((!selectedCompanyId && !companiesLoading) || !responsibilityId, null, {
    enabled: !delegatesToChild,
  });

  if (!selectedCompanyId || !responsibilityId) return null;
  if (!experimentalSettled) return <PageSkeleton variant="detail" />;

  if (experimentalQuery.data?.enableRecords === true) {
    return (
      <ResponsibilityCoordinationView
        responsibilityId={responsibilityId}
        companyId={selectedCompanyId}
      />
    );
  }

  return (
    <LegacyResponsibilityDetail
      responsibilityId={responsibilityId}
      selectedCompanyId={selectedCompanyId}
    />
  );
}
