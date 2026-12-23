import { uiStyle } from "@/lib/ui-refresh";
import { connectionRemovalToast, GOOGLE_CONTENT_DELETION_NOTICE } from "@/features/connections/googleAccessRemoval";
import { useAuthorizationWindow } from "@/hooks/useAuthorizationWindow";
import { isGoogleWorkspaceConnectionConfig, isRetiredComposioConnection, RETIRED_COMPOSIO_MESSAGE } from "@paperclipai/shared";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppWindow, Cloud, Loader2, ShieldAlert, ShieldCheck, ShieldQuestion, Trash2 } from "lucide-react";
import type {
  ToolApplication,
  ToolConnection,
  ToolProfileWithDetails,
} from "@paperclipai/shared";
import {
  humanizeConnectionDisplayName,
  isToolConnectionAttentionHealth as isAttentionHealthStatus,
} from "@paperclipai/shared";
import { useNavigate } from "@/lib/router";
import { useCompany } from "@/context/CompanyContext";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useToast } from "@/context/ToastContext";
import { queryKeys } from "@/lib/queryKeys";
import { toolsApi } from "@/api/tools";
import { accessApi } from "@/api/access";
import { useQueryView } from "@/components/QueryView";
import { buildCompanyUserProfileMap } from "@/lib/company-members";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/timeAgo";
import { AppLogo } from "./AppLogo";
import { ConnectionProvenanceChip } from "./ConnectionProvenanceChip";
import {
  appApplicationSourceSlug,
  appDefinitionDarkLogoUrl,
  appDefinitionLogoUrl,
  appDefinitionName,
  appDefinitionSlug,
  type AppGalleryDisplayEntry,
} from "./app-definition-display";
import { useReviewCount } from "./useReviewCount";
import { connectionNameForCredentialPolicy, connectionTypeLabel, isConnectionAvailableToAgents } from "./connection-identity";
import {
  ConnectionOwnerIdentity,
  connectionDisplayNameForOwner,
  connectionOwnerProfile,
  type ConnectionOwnerProfile,
} from "./connection-owner";
import { describeError } from "@/api/errors";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";

const BROWSE_HREF = "/apps";

type StatusFilter = "all" | "attention";

type AppStatus = {
  label: "正常" | "要対応" | "設定未完了" | "一時停止" | "未接続" | "廃止";
  tone: "connected" | "attention" | "paused" | "not_connected";
};

type AppRow = {
  application: ToolApplication;
  connection: ToolConnection | null;
  displayName: string;
  brandKey: string;
  owner: ConnectionOwnerProfile | null;
  remainingAgentAvailableConnectionCount: number;
  status: AppStatus;
  actionCount: number;
  lastUsedAt: Date | string | null;
  logoUrl?: string | null;
  darkLogoUrl?: string | null;
};

/**
 * F6 (PAP-13254 / U3 §4): a single health signal is the source of truth for
 * BOTH the row highlight and the Status pill so they can never disagree. The
 * pill's `attention` tone and the row highlight are now the *same* predicate.
 */
function statusFor(application: ToolApplication, connections: ToolConnection[]): AppStatus {
  if (connections.some(isRetiredComposioConnection)) return { label: "廃止", tone: "attention" };
  if (connections.length === 0) {
    return { label: "未接続", tone: "not_connected" };
  }
  if (connections.every((connection) => connection.status === "draft" && (connection.firstSignInPending === true || connection.authKind !== "oauth"))) {
    return { label: "設定未完了", tone: "attention" };
  }
  if (connections.every((connection) => connection.status === "draft")) {
    return { label: "要対応", tone: "attention" };
  }
  if (
    application.status === "disabled" ||
    application.status === "archived" ||
    connections.every((connection) => connection.enabled === false || connection.status === "disabled")
  ) {
    return { label: "一時停止", tone: "paused" };
  }
  if (connections.some((connection) => isAttentionHealthStatus(connection.healthStatus))) {
    return { label: "要対応", tone: "attention" };
  }
  return { label: "正常", tone: "connected" };
}

/** The single health-derived predicate that drives highlight, pill, banner, filter (F6). */
function rowNeedsAttention(row: AppRow): boolean {
  return row.status.tone === "attention";
}

const STATUS_CLASS: Record<AppStatus["tone"], string> = {
  connected: uiStyle("border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", "border-success/30 bg-success-surface text-success"),
  attention: uiStyle("border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300", "border-warning/30 bg-warning-surface text-warning"),
  paused: "border-border bg-muted text-muted-foreground",
  not_connected: "border-border bg-background text-muted-foreground",
};

export function Connections() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const { selectedCompany, selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const reviewCount = useReviewCount();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [connectionToDelete, setConnectionToDelete] = useState<{
    id: string;
    appName: string;
    remainingConnectionCount: number;
    googleWorkspace: boolean;
  } | null>(null);

  useEffect(() => {
    setBreadcrumbs([
      { label: "プラグイン", href: "/apps" },
      { label: "接続" },
    ]);
    return () => setBreadcrumbs([]);
  }, [setBreadcrumbs]);

  const galleryQuery = useQuery({
    queryKey: queryKeys.apps.gallery(selectedCompanyId ?? "__none__"),
    queryFn: () => toolsApi.listGallery(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const applicationsQuery = useQuery({
    queryKey: queryKeys.tools.applications(selectedCompanyId ?? "__none__"),
    queryFn: () => toolsApi.listApplications(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const connectionsQuery = useQuery({
    queryKey: queryKeys.tools.connections(selectedCompanyId ?? "__none__"),
    queryFn: () => toolsApi.listConnections(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const profilesQuery = useQuery({
    queryKey: queryKeys.tools.profiles(selectedCompanyId ?? "__none__"),
    queryFn: () => toolsApi.listProfiles(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const userDirectoryQuery = useQuery({
    queryKey: queryKeys.access.companyUserDirectory(selectedCompanyId ?? "__none__"),
    queryFn: () => accessApi.listUserDirectory(selectedCompanyId!),
    enabled: !!selectedCompanyId,
  });
  const connectorEnrollmentQuery = useQuery({
    queryKey: ["cloud-connector", "enrollment"],
    queryFn: () => toolsApi.getCloudConnectorEnrollment(),
    // An unanswered Cloud check is a successful response, so query retries do
    // not run; check again on a timer until Cloud answers.
    refetchInterval: (query) => query.state.data?.status === "unreachable" ? CLOUD_RECHECK_INTERVAL_MS : false,
  });
  const authorization = useAuthorizationWindow();
  const galleryView = useQueryView(galleryQuery);
  const applicationsView = useQueryView(applicationsQuery);
  const connectionsView = useQueryView(connectionsQuery);
  const connectorEnrollmentView = useQueryView(connectorEnrollmentQuery);
  const startConnectorEnrollment = useMutation({
    mutationFn: () => toolsApi.startCloudConnectorEnrollment(selectedCompanyId!, selectedCompany?.name),
    onSuccess: async (status) => {
      if (status.verificationUrl) await authorization.open(status.verificationUrl);
      else authorization.cancel();
    },
    onError: (error) => {
      authorization.cancel();
      pushToast({ title: "Paperclip Cloudに接続できませんでした", body: describeError(error).body, tone: "error" });
    },
  });

  const deleteConnection = useMutation({
    mutationFn: (target: {
      id: string;
      appName: string;
      remainingConnectionCount: number;

    }) =>
      toolsApi.archiveConnection(target.id),
    onSuccess: (removed, target) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tools.connections(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tools.applications(selectedCompanyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.apps.attention(selectedCompanyId!) });
      const body = target.remainingConnectionCount > 0
        ? `${target.appName} にはエージェントが利用できる有効な接続が他に ${target.remainingConnectionCount} 件残っています。`
        : `${target.appName} はエージェントから利用できなくなり、認証情報は削除されました。再度接続するには新しいサインインまたはキーが必要です。`;
      pushToast(connectionRemovalToast({ title: "接続を削除しました", body, providerAccess: removed?.removal?.providerAccess, signInRemoval: removed?.removal?.signInRemoval }));
      setConnectionToDelete(null);
    },
    onError: (error) =>
      pushToast({
        title: "接続を削除できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });

  const gallery = (galleryQuery.data?.apps ?? []) as AppGalleryDisplayEntry[];
  const logoByName = useMemo(() => {
    const map = new Map<string, AppGalleryDisplayEntry>();
    for (const entry of gallery) map.set(appDefinitionName(entry).toLowerCase(), entry);
    return map;
  }, [gallery]);
  const logoByKey = useMemo(() => {
    const map = new Map<string, AppGalleryDisplayEntry>();
    for (const entry of gallery) map.set(appDefinitionSlug(entry), entry);
    return map;
  }, [gallery]);

  // "Actions on" = enabled tools in each app's per-connection access profile,
  // mirroring what App detail shows so the count never disagrees with the page.
  const actionCountByConnection = useMemo(() => {
    const map = new Map<string, number>();
    for (const profile of profilesQuery.data?.profiles ?? []) {
      map.set(profile.profileKey, enabledActionCount(profile));
    }
    return map;
  }, [profilesQuery.data]);

  const connections = (connectionsQuery.data?.connections ?? []).filter(
    (c) => c.status !== "archived",
  );
  const applications = (applicationsQuery.data?.applications ?? []).filter(
    (application) => application.status !== "archived",
  );
  const connectionsByApplication = useMemo(() => {
    const map = new Map<string, ToolConnection[]>();
    for (const connection of connections) {
      map.set(connection.applicationId, [...(map.get(connection.applicationId) ?? []), connection]);
    }
    return map;
  }, [connections]);
  const userProfileById = useMemo(
    () => buildCompanyUserProfileMap(userDirectoryQuery.data?.users),
    [userDirectoryQuery.data],
  );

  const rows = useMemo<AppRow[]>(() => {
    return applications.flatMap((application): AppRow[] => {
      const appConnections = connectionsByApplication.get(application.id) ?? [];
      const appSourceSlug = appApplicationSourceSlug(application);
      const resolvedGalleryEntry = logoByKey.get(appSourceSlug ?? "") ??
        logoByName.get(application.name.toLowerCase());
      const logoUrl = appDefinitionLogoUrl(resolvedGalleryEntry);
      const brandKey = appSourceSlug ?? application.name;
      const darkLogoUrl = appDefinitionDarkLogoUrl(resolvedGalleryEntry);
      const agentAvailableConnectionCount = appConnections.filter(isConnectionAvailableToAgents).length;
      if (appConnections.length === 0) {
        return [{
          application,
          connection: null,
          displayName: application.name,
          brandKey,
          owner: null,
          remainingAgentAvailableConnectionCount: 0,
          status: statusFor(application, []),
          actionCount: 0,
          lastUsedAt: null,
          logoUrl,
          darkLogoUrl,
        }];
      }
      return appConnections.map((connection) => {
        const owner = connectionOwnerProfile(connection, userProfileById);
        const type = connectionTypeLabel(connection.credentialPolicy);
        const displayName = type === "Organization"
          ? connectionNameForCredentialPolicy(
              humanizeConnectionDisplayName(connection),
              connection.credentialPolicy,
            )
          : connectionDisplayNameForOwner(connection, application.name, owner);
        return {
          application,
          connection,
          displayName,
          brandKey,
          owner,
          remainingAgentAvailableConnectionCount: Math.max(
            0,
            agentAvailableConnectionCount -
              (isConnectionAvailableToAgents(connection) ? 1 : 0),
          ),
          status: statusFor(application, [connection]),
          actionCount: actionCountByConnection.get(`app:${connection.id}`) ?? 0,
          lastUsedAt: connection.lastUsedAt ?? null,
          logoUrl,
          darkLogoUrl,
        };
      });
    });
  }, [actionCountByConnection, applications, connectionsByApplication, logoByKey, logoByName, userProfileById]);

  const rowsNeedingAttention = rows.filter(rowNeedsAttention);
  const visibleRows = filter === "attention" ? rowsNeedingAttention : rows;

  if (!selectedCompanyId) {
    return <div className="p-6 text-sm text-muted-foreground">アプリを管理するには組織を選択してください。</div>;
  }

  const loading = applicationsQuery.isLoading || connectionsQuery.isLoading || galleryQuery.isLoading
    || [applicationsView, connectionsView, galleryView].some((view) => view.kind === "reconnecting");

  return (
    <div className="max-w-5xl space-y-5">
      {authorization.fallback}
      {!(connectorEnrollmentQuery.isLoading || connectorEnrollmentView.kind === "reconnecting") ? (
        <CloudConnectorEnrollmentBanner
          status={connectorEnrollmentQuery.data}
          unavailable={connectorEnrollmentView.kind === "error"}
          busy={startConnectorEnrollment.isPending}
          onEnable={() => {
            authorization.reserve();
            const verificationUrl = connectorEnrollmentQuery.data?.verificationUrl;
            if (verificationUrl) void authorization.open(verificationUrl).catch(error => pushToast({ title: "サインインを開けませんでした", body: error.message, tone: "error" }));
            else startConnectorEnrollment.mutate();
          }}
        />
      ) : null}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyConnections onBrowse={() => navigate(BROWSE_HREF)} />
      ) : (
        <div className="space-y-5">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">接続</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                接続済みのツールとその動作状況です。
              </p>
            </div>
            <Button onClick={() => navigate(BROWSE_HREF)}>アプリを接続</Button>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
              すべて ({rows.length})
            </FilterChip>
            <FilterChip
              active={filter === "attention"}
              tone="danger"
              disabled={rowsNeedingAttention.length === 0}
              onClick={() => setFilter("attention")}
            >
              要対応 ({rowsNeedingAttention.length})
            </FilterChip>
          </div>

          {reviewCount > 0 && (
            <button
              type="button"
              onClick={() => navigate("/apps/review")}
              className={`flex w-full items-center gap-3 rounded-xl border ${uiStyle("border-amber-500/40 bg-amber-500/10 px-4 py-3 text-left transition-colors hover:bg-amber-500/15", "border-warning/30 bg-warning-surface px-4 py-3 text-left transition-colors hover:bg-warning/15")}`}
            >
              <ShieldQuestion className={uiStyle("h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400", "h-5 w-5 shrink-0 text-warning")} />
              <div className="min-w-0 flex-1">
                <div className={uiStyle("text-sm font-semibold text-amber-900 dark:text-amber-100", "text-sm font-semibold text-warning")}>
                  {reviewCount}件のアクションが確認待ちです
                </div>
                <div className={uiStyle("truncate text-xs text-amber-700 dark:text-amber-300", "truncate text-xs text-warning")}>
                  変更を行う前にエージェントがあなたの確認を待っています。
                </div>
              </div>
              <span className={uiStyle("shrink-0 text-xs font-semibold text-amber-800 dark:text-amber-200", "shrink-0 text-xs font-semibold text-warning")}>確認 →</span>
            </button>
          )}

          {rowsNeedingAttention.length > 0 && (
            <button
              type="button"
              onClick={() => setFilter("attention")}
              className={`flex w-full items-center gap-3 rounded-xl border ${uiStyle("border-red-500/40 bg-red-500/10 px-4 py-3 text-left transition-colors hover:bg-red-500/15", "border-destructive/30 bg-danger-surface px-4 py-3 text-left transition-colors hover:bg-destructive/15")}`}
            >
              <ShieldAlert className={uiStyle("h-5 w-5 shrink-0 text-red-600 dark:text-red-400", "h-5 w-5 shrink-0 text-destructive")} />
              <div className="min-w-0 flex-1">
                <div className={uiStyle("text-sm font-semibold text-red-900 dark:text-red-100", "text-sm font-semibold text-destructive")}>
                  {rowsNeedingAttention.length}件の接続で対応が必要です
                </div>
                <div className={uiStyle("truncate text-xs text-red-700 dark:text-red-300", "truncate text-xs text-destructive")}>
                  {floatSummary(rowsNeedingAttention)}
                </div>
              </div>
              <span className={uiStyle("shrink-0 text-xs font-semibold text-red-800 dark:text-red-200", "shrink-0 text-xs font-semibold text-destructive")}>修復 →</span>
            </button>
          )}

          <div className={cn("max-w-full overflow-x-auto rounded-lg border border-border", ANALYTICS_MASK_CLASS)}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-(length:--text-micro) font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2.5">接続</th>
                  <th className="px-4 py-2.5">種類</th>
                  <th className="px-4 py-2.5">接続者</th>
                  <th className="px-4 py-2.5">ステータス</th>
                  <th className="px-4 py-2.5">アクション</th>
                  <th className="px-4 py-2.5">最終使用</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const { application, connection, status } = row;
                  const attention = rowNeedsAttention(row);
                  const hint =
                    connection && isRetiredComposioConnection(connection) ? RETIRED_COMPOSIO_MESSAGE :
                    status.tone === "attention"
                      ? connection?.authKind === "oauth"
                        ? "再接続が必要です — アクセスを回復するには再度サインインしてください。"
                        : "キーが無効になりました — 修復するには再接続してください。"
                      : status.tone === "paused"
                        ? "一時停止中 — 現在エージェントは使用できません。"
                        : status.tone === "not_connected"
                          ? "エージェントが使用できるように接続してください。"
                          : row.displayName !== application.name
                            ? application.name
                            : null;
                  const appHref = connection
                    ? `/apps/${connection.id}/permissions`
                    : `/apps/app/${application.id}/permissions`;
                  const actionLabel = !connection
                    ? "接続"
                    : connection && isRetiredComposioConnection(connection) ? "確認"
                    : status.tone === "attention"
                      ? "再接続"
                      : "権限";
                  return (
                    <tr
                      key={connection?.id ?? application.id}
                      onClick={() => navigate(appHref)}
                      className={cn(
                        "cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-muted/30",
                        attention && uiStyle("bg-amber-500/[0.06]", "bg-warning-surface"),
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <AppLogo
                            name={row.displayName}
                            brandKey={row.brandKey}
                            logoUrl={row.logoUrl}
                            darkLogoUrl={row.darkLogoUrl}
                            size={32}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={cn("font-medium text-foreground", ANALYTICS_MASK_CLASS)}>{row.displayName}</span>
                              <ConnectionProvenanceChip connection={row.connection} />
                            </div>
                            {hint && (
                              <div className="truncate text-xs text-muted-foreground">{hint}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium text-foreground">
                          {connection ? connectionTypeLabel(connection.credentialPolicy) : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <ConnectionOwnerIdentity owner={row.owner} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                            STATUS_CLASS[status.tone],
                          )}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">{row.actionCount} 有効</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {row.lastUsedAt ? timeAgo(row.lastUsedAt) : "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant={attention ? "default" : "outline"}
                            size="sm"
                            onClick={(event) => {
                              event.stopPropagation();
                              navigate(appHref);
                            }}
                          >
                            {actionLabel}
                          </Button>
                          {connection && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-muted-foreground hover:text-destructive"
                              aria-label={`${row.displayName} 接続を削除`}
                              onClick={(event) => {
                                event.stopPropagation();
                                setConnectionToDelete({
                                  id: connection.id,
                                  appName: application.name,
                                  remainingConnectionCount: row.remainingAgentAvailableConnectionCount,
                                  googleWorkspace: isGoogleWorkspaceConnectionConfig(connection.config, connection.transportConfig, application.metadata),

                                });
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-muted-foreground">
              接続したアプリは、「使用できるユーザー」を変更しない限りすべてのエージェントが利用できます。
            </p>
          </div>
        </div>
      )}

      <AlertDialog
        open={connectionToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleteConnection.isPending) setConnectionToDelete(null);
        }}
      >
        <AlertDialogContent className={ANALYTICS_MASK_CLASS}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {connectionToDelete?.appName ?? "この"}接続を削除しますか？
            </AlertDialogTitle>
            <AlertDialogDescription>
              {connectionToDelete && connectionToDelete.remainingConnectionCount > 0
                ? `この接続の保存済み認証情報は削除され、エージェントはこの接続経由で即座にアクセスできなくなります。${connectionToDelete.appName} には他の有効な接続が ${connectionToDelete.remainingConnectionCount} 件あるため、エージェントは引き続き利用できます。`
                : "保存済みの認証情報は削除され、エージェントは即座にアクセスできなくなります。後で再接続するには新しいサインインまたはキーが必要です。"}
              {connectionToDelete?.googleWorkspace ? ` ${GOOGLE_CONTENT_DELETION_NOTICE}` : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteConnection.isPending}>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={!connectionToDelete || deleteConnection.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (connectionToDelete) deleteConnection.mutate(connectionToDelete);
              }}
            >
              {deleteConnection.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {deleteConnection.isPending ? "削除中..." : "接続を削除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const CLOUD_RECHECK_INTERVAL_MS = 15_000;

function CloudConnectorEnrollmentBanner({
  status,
  unavailable,
  busy,
  onEnable,
}: {
  status: Awaited<ReturnType<typeof toolsApi.getCloudConnectorEnrollment>> | undefined;
  unavailable: boolean;
  busy: boolean;
  onEnable: () => void;
}) {
  if (status?.configured) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <ShieldCheck className="h-5 w-5 text-primary" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-foreground">Paperclip管理のサインインが利用可能です</div>
          <div className="truncate text-xs text-muted-foreground">
            プロバイダーの認可には {status.brokerBaseUrl} を使用します。認証情報はこのインスタンス内に保存されます。
          </div>
        </div>
      </div>
    );
  }
  // Neither state can be fixed by enrolling: Cloud did not answer, or the
  // managed settings are incomplete and only an administrator can finish them.
  if (unavailable || status?.status === "unreachable" || status?.status === "misconfigured") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <Cloud className="h-5 w-5 text-muted-foreground" />
        <div className="text-sm text-muted-foreground">
          {status?.status === "unreachable"
            ? "Paperclip Cloudに接続できませんでした。管理サインインはまもなく再確認されます。"
            : status?.status === "misconfigured"
            ? "このインスタンスのPaperclip Cloud設定が不完全です。インスタンス管理者に完了を依頼してください。"
            : "Paperclip Cloudの登録ステータスを取得できません。"}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
      <Cloud className="h-5 w-5 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-foreground">
          {status?.status === "pending" ? "Paperclip Cloudの登録を完了" : "Paperclip管理のサインインを有効化"}
        </div>
        <div className="text-xs text-muted-foreground">
          Cloudが暗号化されたGoogle認証情報を返せるように、このサーバーの正確なアドレスを確認してください。
        </div>
      </div>
      <Button variant="outline" size="sm" disabled={busy} onClick={onEnable}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {status?.status === "pending" ? "登録を続行" : "有効化"}
      </Button>
    </div>
  );
}

function FilterChip({
  active,
  tone = "default",
  disabled = false,
  onClick,
  children,
}: {
  active: boolean;
  tone?: "default" | "danger";
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        disabled && "cursor-not-allowed opacity-50",
        active
          ? tone === "danger"
            ? uiStyle("border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300", "border-destructive/30 bg-danger-surface text-destructive")
            : "border-foreground/30 bg-foreground/[0.06] text-foreground"
          : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function enabledActionCount(profile: ToolProfileWithDetails): number {
  let count = 0;
  for (const entry of profile.entries ?? []) {
    if (entry.effect === "include" && entry.catalogEntryId) count += 1;
  }
  return count;
}

function floatSummary(rows: AppRow[]): string {
  const names = rows.map((row) => humanizeConnectionDisplayName(row.application.name));
  if (names.length <= 2) return names.join("、");
  return `${names.slice(0, 2).join("、")} 他${names.length - 2}件`;
}

function EmptyConnections({ onBrowse }: { onBrowse: () => void }) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">接続</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          接続済みのツールとその動作状況です。
        </p>
      </header>

      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <AppWindow className="h-6 w-6 text-muted-foreground" />
        </div>
        <p className="mt-4 text-sm font-medium text-foreground">まだ接続がありません。</p>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">アプリ</span>から追加して、エージェントに必要なツールを提供しましょう。
        </p>
        <Button className="mt-6" onClick={onBrowse}>
          アプリを見る
        </Button>
      </div>
    </div>
  );
}
