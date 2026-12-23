import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { HelpCircle, PackageCheck } from "lucide-react";
import {
  policyGovernsAgent,
  type AgentDetail as AgentDetailRecord,
  type ConnectionGrant,
  type ToolCatalogEntry,
  type ToolConnectionPermissionsView,
} from "@paperclipai/shared";

export { policyGovernsAgent };
import { Link } from "@/lib/router";
import { queryKeys } from "../lib/queryKeys";
import { toolCatalogQuery } from "../lib/tools-queries";
import { toolsApi } from "../api/tools";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { GithubIcon } from "@/components/icons/github-icon";
import { InlineBanner } from "@/components/InlineBanner";
import { EnforcementBanner } from "../components/EnforcementBanner";
import {
  RiskBadge,
  CapabilityBadges,
  LoadingState as ToolsLoadingState,
  ErrorState as ToolsErrorState,
} from "./tools/shared";
import { cn } from "../lib/utils";
import { brandChipBadge } from "../lib/status-colors";
import { installPayload, installStateFrom, isAgentInstalled, INSTALLED_HINT } from "../lib/tool-installs";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { dedicatedGitHubIdentityFor } from "@/lib/dedicated-github-identity";

function isGitHubConnection(connection: ToolConnectionPermissionsView): boolean {
  return (connection.config?.sourceTemplateKey ?? connection.transportConfig?.sourceTemplateKey) === "github";
}

function isEligibleGitHubIdentityConnection(connection: ToolConnectionPermissionsView, agentId: string): boolean {
  return isGitHubConnection(connection)
    && connection.enabled
    && connection.status === "active"
    && (connection.credentialPolicy === "per_agent" || isAgentInstalled(installStateFrom(connection.installs), agentId));
}

function GitHubIdentitySection({
  agentName,
  dedicatedIdentity,
  sharedIdentity = false,
  personalIdentity,
  loading,
  loadError,
  onRetry,
}: {
  agentName: string;
  dedicatedIdentity: { connection: ToolConnectionPermissionsView; grant: ConnectionGrant } | null;
  sharedIdentity?: boolean;
  personalIdentity: { connection: ToolConnectionPermissionsView; grant: ConnectionGrant } | null;
  loading: boolean;
  loadError: boolean;
  onRetry: () => void;
}) {
  const dedicatedLogin = dedicatedIdentity?.grant.providerTenant?.github?.login;
  const personalLogin = personalIdentity?.grant.providerTenant?.github?.login;

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 px-3 py-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="rounded-md border border-border bg-muted/40 p-2 text-foreground">
            <GithubIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">GitHub ID</h3>
            {loading ? (
              <p className="mt-0.5 text-xs text-muted-foreground">GitHub ID を確認中…</p>
            ) : loadError ? (
              <>
                <p className="mt-0.5 text-sm font-medium text-foreground">GitHub ID を読み込めませんでした</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Paperclip はこのエージェントの現在の接続を確認できませんでした。既存の設定は変更されていません。
                </p>
              </>
            ) : dedicatedIdentity ? (
              <>
                <p className="mt-0.5 text-sm font-medium text-foreground">
                  {dedicatedLogin ? `@${dedicatedLogin}` : "専用 GitHub アカウント"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {sharedIdentity
                    ? `${dedicatedIdentity.connection.name} に選択されたエージェントで共有されています。`
                    : `${agentName} のみが使用します。`} この専用接続は担当者の GitHub より優先されます。
                </p>
              </>
            ) : (
              <>
                <p className="mt-0.5 text-sm font-medium text-foreground">担当者の GitHub を使用</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  実行開始時、Paperclip はタスクの担当者の個人 GitHub 接続を使用します。
                </p>
                {personalIdentity ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    あなたのアカウントは{personalLogin ? ` @${personalLogin} として` : ""}接続されています。
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>

        {!loading ? (
          <div className="flex flex-wrap items-center gap-2">
            {loadError ? (
              <Button variant="outline" size="sm" onClick={onRetry}>再試行</Button>
            ) : dedicatedIdentity ? (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/apps/${dedicatedIdentity.connection.id}/permissions`}>GitHub ID を管理</Link>
              </Button>
            ) : (
              <>
                {personalIdentity ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/apps/${personalIdentity.connection.id}/permissions`}>自分の GitHub を管理</Link>
                  </Button>
                ) : (
                  <Button size="sm" asChild>
                    <Link to="/apps/connect?source=github">自分の GitHub を接続</Link>
                  </Button>
                )}
                <Button variant="outline" size="sm" asChild>
                  <Link to="/apps/connect?source=github">専用アカウントを使用</Link>
                </Button>
              </>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function mergeInstallDraft(
  serverDraft: Record<string, boolean>,
  currentDraft: Record<string, boolean>,
  lastSavedDraft: Record<string, boolean>,
): { draft: Record<string, boolean>; hasPendingChanges: boolean } {
  const draft = { ...serverDraft };
  let hasPendingChanges = false;
  for (const [connectionId, installed] of Object.entries(currentDraft)) {
    if (installed === (lastSavedDraft[connectionId] ?? false)) continue;
    draft[connectionId] = installed;
    hasPendingChanges = true;
  }
  return { draft, hasPendingChanges };
}

function InstalledAppsSection({
  agentId,
  agentName,
  connections,
  draft,
  permittedConnectionIds,
  pendingConnectionId,
  saving,
  unsaved,
  error,
  onChange,
}: {
  agentId: string;
  agentName: string;
  connections: ToolConnectionPermissionsView[];
  draft: Record<string, boolean>;
  permittedConnectionIds: Set<string>;
  pendingConnectionId: string | null;
  saving: boolean;
  unsaved: boolean;
  error: boolean;
  onChange: (connectionId: string, installed: boolean) => void;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-3 py-2.5">
        <div>
          <h3 className="text-sm font-semibold text-foreground">インストール済みアプリ</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            インストール済みアプリは実行ごとに {agentName} のコンテキストにツールを読み込みます。許可のみのアプリはコンテキストコストを追加しません。
          </p>
        </div>
        <InstallSaveStatusChip pending={saving} unsaved={unsaved} error={error} />
      </div>

      <div className="space-y-3 p-3">
        <InlineBanner tone="info" compact>
          「アクセス権あり」はアプリが許可されていることを意味します。「インストール済み」はそのツールがこのエージェントのランタイムコンテキストに追加されることを意味します。
        </InlineBanner>

        {connections.length === 0 ? (
          <p className="rounded-md border border-border bg-muted/30 px-3 py-4 text-sm text-muted-foreground">
            許可されたアプリはまだありません。ここでアプリを利用できるようにするにはアクセスプロファイルを割り当ててください。
          </p>
        ) : (
          <div className="divide-y divide-border rounded-md border border-border">
            {connections.map((connection) => {
              const installState = installStateFrom(connection.installs);
              const installedForAll = installState.onAll;
              const checked = installedForAll || (draft[connection.id] ?? installState.agentIds.has(agentId));
              const permitted = permittedConnectionIds.has(connection.id);
              const rowPending = pendingConnectionId === connection.id;
              return (
                <div key={connection.id} className="space-y-2 px-3 py-3">
                  <label className="flex items-start gap-3">
                    <Checkbox
                      checked={checked}
                      disabled={installedForAll || rowPending}
                      aria-label={`${agentName} に ${connection.name} をインストール`}
                      onCheckedChange={(next) => onChange(connection.id, Boolean(next))}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={cn("truncate text-sm font-medium text-foreground", ANALYTICS_MASK_CLASS)}>{connection.name}</span>
                        <InstallBadge installed={checked} installedForAll={installedForAll} permitted={permitted} />
                        {rowPending ? <span className="text-xs text-muted-foreground">保存中...</span> : null}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {installedForAll
                          ? "アプリページからすべてのエージェント向けにインストールされています。全エージェント向けインストールはアプリページから解除してください。"
                          : checked
                            ? "このエージェントのランタイムコンテキストに読み込まれています。"
                            : INSTALLED_HINT}
                      </span>
                    </span>
                  </label>
                  {permitted && !checked ? (
                    <InlineBanner
                      tone="warning"
                      compact
                      className="ml-7"
                      actions={(
                        <Link
                          to={`/apps/${connection.id}/permissions`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          権限を開く
                        </Link>
                      )}
                    >
                      許可されていますが未インストールです — 実行時にツールは表示されません。
                    </InlineBanner>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function InstallBadge({
  installed,
  installedForAll,
  permitted,
}: {
  installed: boolean;
  installedForAll: boolean;
  permitted: boolean;
}) {
  const label = installed ? (installedForAll ? "全エージェントにインストール済み" : "インストール済み") : permitted ? "許可のみ" : "未許可";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        installed ? brandChipBadge.green : brandChipBadge.gray,
      )}
    >
      {installed ? <PackageCheck className="h-3 w-3" /> : null}
      {label}
    </span>
  );
}

function InstallSaveStatusChip({
  pending,
  unsaved,
  error,
}: {
  pending: boolean;
  unsaved: boolean;
  error: boolean;
}) {
  if (pending) return <span className="text-xs text-muted-foreground">保存中...</span>;
  if (error) return <span className="text-xs text-destructive">保存できませんでした</span>;
  if (unsaved) return <span className="text-xs text-muted-foreground">未保存の変更</span>;
  return <span className="text-xs text-muted-foreground">保存済み</span>;
}

const POLICY_EFFECT_LABEL: Record<string, string> = {
  allow: "許可",
  block: "ブロック",
  deny: "拒否",
  require_approval: "承認が必要",
  redact: "マスク",
  rate_limit: "レート制限",
};

const DENIED_TOOLS_DISPLAY_LIMIT = 30;

/**
 * Agent detail · Tools tab (PAP-10788, surface 09 of the PAP-10771 v2 spec).
 *
 * Communicates the agent's resolved tool access: the banner makes clear the
 * prompt can narrow the list but never expand it, and the side panel explains
 * which access profiles and rules shape the final list.
 */
export function AgentToolsTab({ agent, companyId }: { agent: AgentDetailRecord; companyId: string }) {
  const queryClient = useQueryClient();
  const [installDraft, setInstallDraft] = useState<Record<string, boolean>>({});
  const lastSavedInstallRef = useRef<Record<string, boolean>>({});
  const skipNextInstallAutosaveRef = useRef(true);
  const failedInstallDraftRef = useRef<{ connectionId: string; installed: boolean } | null>(null);

  const effective = useQuery({
    queryKey: queryKeys.tools.effectiveProfilesForAgent(companyId, agent.id),
    queryFn: ({ signal }) => toolsApi.getEffectiveProfilesForAgent(companyId, agent.id, { signal }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const connectionsQuery = useQuery({
    queryKey: [...queryKeys.tools.connections(companyId), "permissions"],
    queryFn: ({ signal }) => toolsApi.listConnections(companyId, { view: "permissions", signal }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const policiesQuery = useQuery({
    queryKey: [...queryKeys.tools.policies(companyId), { agentId: agent.id }],
    queryFn: ({ signal }) => toolsApi.listPolicies(companyId, { agentId: agent.id, signal }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const connectionList = connectionsQuery.data?.connections ?? [];
  const eligibleGitHubConnections = useMemo(
    () => connectionList.filter((connection) => isEligibleGitHubIdentityConnection(connection, agent.id)),
    [agent.id, connectionList],
  );
  const githubGrantQueries = useQueries({
    queries: eligibleGitHubConnections.map((connection) => ({
      queryKey: queryKeys.tools.connectionGrants(connection.id),
      queryFn: ({ signal }) => toolsApi.listConnectionGrants(connection.id, { signal }),
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    })),
  });
  const githubIdentityRows = eligibleGitHubConnections.flatMap((connection, index) =>
    (githubGrantQueries[index]?.data?.grants ?? []).map((grant) => ({
      connection,
      grant,
      currentUserId: githubGrantQueries[index]?.data?.currentUserId,
      dedicatedAgentIds: githubGrantQueries[index]?.data?.dedicatedAgentIds ?? [],
    })),
  );
  const { row: dedicatedGitHubIdentity, shared: sharedGitHubIdentity } = dedicatedGitHubIdentityFor(githubIdentityRows, agent.id);
  const personalGitHubIdentity = githubIdentityRows.find(({ grant, currentUserId }) => (
    grant.kind === "user"
    && grant.subjectUserId === currentUserId
    && grant.status === "active"
  )) ?? null;
  const connectionInstallSignature = useMemo(
    () =>
      connectionList
        .map((connection) => {
          const installKey = (connection.installs ?? [])
            .map((install) => `${install.targetType}:${install.targetId}`)
            .sort()
            .join(",");
          return `${connection.id}=${installKey}`;
        })
        .join("|"),
    [connectionList],
  );

  const syncInstall = useMutation({
    mutationFn: ({ connection, installed }: { connection: ToolConnectionPermissionsView; installed: boolean }) => {
      const nextState = installStateFrom(connection.installs);
      if (!nextState.onAll) {
        if (installed) nextState.agentIds.add(agent.id);
        else nextState.agentIds.delete(agent.id);
      }
      return toolsApi.putConnectionInstalls(
        connection.id,
        installPayload(connection.companyId ?? companyId, nextState),
      );
    },
    onSuccess: async (_snapshot, variables) => {
      failedInstallDraftRef.current = null;
      lastSavedInstallRef.current = {
        ...lastSavedInstallRef.current,
        [variables.connection.id]: variables.installed,
      };
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.tools.connections(companyId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.tools.effectiveProfilesForAgent(companyId, agent.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.tools.testAgentAccessesForConnection(variables.connection.id) }),
      ]);
    },
    onError: (_error, variables) => {
      failedInstallDraftRef.current = {
        connectionId: variables.connection.id,
        installed: variables.installed,
      };
    },
  });

  useEffect(() => {
    setInstallDraft({});
    lastSavedInstallRef.current = {};
    skipNextInstallAutosaveRef.current = true;
    failedInstallDraftRef.current = null;
  }, [agent.id, companyId]);

  useEffect(() => {
    const next = Object.fromEntries(
      connectionList.map((connection) => [
        connection.id,
        isAgentInstalled(installStateFrom(connection.installs), agent.id),
      ]),
    );
    failedInstallDraftRef.current = null;
    setInstallDraft((current) => {
      const merged = mergeInstallDraft(next, current, lastSavedInstallRef.current);
      lastSavedInstallRef.current = next;
      skipNextInstallAutosaveRef.current = !merged.hasPendingChanges;
      return merged.draft;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent.id, connectionInstallSignature]);

  useEffect(() => {
    if (skipNextInstallAutosaveRef.current) {
      skipNextInstallAutosaveRef.current = false;
      return;
    }
    if (syncInstall.isPending) return;

    const changedConnection = connectionList.find((connection) => {
      const saved = lastSavedInstallRef.current[connection.id] ?? false;
      const draft = installDraft[connection.id] ?? false;
      const failed = failedInstallDraftRef.current;
      return saved !== draft && !(failed?.connectionId === connection.id && failed.installed === draft);
    });
    if (!changedConnection) return;

    const timeout = window.setTimeout(() => {
      const installed = installDraft[changedConnection.id] ?? false;
      const saved = lastSavedInstallRef.current[changedConnection.id] ?? false;
      const failed = failedInstallDraftRef.current;
      if (saved !== installed && !(failed?.connectionId === changedConnection.id && failed.installed === installed)) {
        syncInstall.mutate({ connection: changedConnection, installed });
      }
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [connectionList, installDraft, syncInstall.isPending, syncInstall.mutate]);

  // The effective endpoint returns the *allowed* slice of the catalog. To show
  // "Denied tools (suppressed)" we need the full company catalog, which is only
  // exposed per-connection — same aggregation the Applications tab uses.
  const catalogQueries = useQueries({
    queries: connectionList.map((connection) => toolCatalogQuery(connection.id)),
  });

  const connectionNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const connection of connectionList) map.set(connection.id, connection.name);
    return map;
  }, [connectionList]);

  const allowedTools = useMemo(
    () =>
      [...(effective.data?.allowedTools ?? [])].sort((a, b) =>
        a.toolName.localeCompare(b.toolName),
      ),
    [effective.data?.allowedTools],
  );

  const permittedConnectionIds = useMemo(
    () => new Set([
      ...(effective.data?.entries ?? [])
        .filter((entry) => entry.effect === "include" && entry.connectionId)
        .map((entry) => entry.connectionId!),
      ...allowedTools.map((tool) => tool.connectionId),
    ]),
    [allowedTools, effective.data?.entries],
  );
  const installedAppConnections = useMemo(
    () =>
      connectionList
        .filter((connection) => permittedConnectionIds.has(connection.id) || (installDraft[connection.id] ?? false))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [connectionList, installDraft, permittedConnectionIds],
  );
  const hasInstallUnsavedChanges = installedAppConnections.some(
    (connection) => (installDraft[connection.id] ?? false) !== (lastSavedInstallRef.current[connection.id] ?? false),
  );

  const catalogStamp = catalogQueries.map((q) => q.dataUpdatedAt).join(",");
  const deniedTools = useMemo(() => {
    const allowedIds = new Set((effective.data?.allowedTools ?? []).map((tool) => tool.id));
    const seen = new Set<string>();
    const denied: ToolCatalogEntry[] = [];
    for (const result of catalogQueries) {
      for (const entry of result.data?.catalog ?? []) {
        if (entry.status !== "active") continue;
        if (allowedIds.has(entry.id) || seen.has(entry.id)) continue;
        seen.add(entry.id);
        denied.push(entry);
      }
    }
    return denied.sort((a, b) => a.toolName.localeCompare(b.toolName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effective.data?.allowedTools, catalogStamp]);

  const governingPolicies = useMemo(() => {
    const policies = policiesQuery.data?.policies ?? [];
    return policies
      .map((policy, index) => ({ policy, order: policy.order ?? index + 1 }))
      .filter(({ policy }) => policy.enabled && policyGovernsAgent(policy, agent.id));
  }, [policiesQuery.data?.policies, agent.id]);

  const profiles = effective.data?.profiles ?? [];
  const catalogLoading = catalogQueries.some((q) => q.isLoading);

  if (effective.isLoading) return <ToolsLoadingState label="有効なアクセス権限を解決中…" />;
  if (effective.error) {
    return <ToolsErrorState error={effective.error} onRetry={() => effective.refetch()} />;
  }

  const profilesHref = "/apps/advanced/profiles";

  return (
    <div className="space-y-4">
      <EnforcementBanner
        tone="info"
        title="有効なアクセス権限"
        body={
          <>
            これは Paperclip が{" "}
            <span className="font-medium">{agent.name}</span> に許可するツールセットそのものです。
            プロファイルとポリシーの編集は約 5 秒以内に反映されます。エージェントのプロンプトはこのリストを絞り込むことはできますが、{" "}
            <span className="font-medium">拡張することはできません</span> — それ以外はすべてデフォルトでブロックされます。
          </>
        }
      />

      <GitHubIdentitySection
        agentName={agent.name}
        dedicatedIdentity={dedicatedGitHubIdentity}
        sharedIdentity={sharedGitHubIdentity}
        personalIdentity={personalGitHubIdentity}
        loading={connectionsQuery.isLoading || githubGrantQueries.some((query) => query.isLoading)}
        loadError={connectionsQuery.isError || githubGrantQueries.some((query) => query.isError)}
        onRetry={() => {
          if (connectionsQuery.isError) void connectionsQuery.refetch();
          for (const query of githubGrantQueries) {
            if (query.isError) void query.refetch();
          }
        }}
      />

      <InstalledAppsSection
        agentId={agent.id}
        agentName={agent.name}
        connections={installedAppConnections}
        draft={installDraft}
        permittedConnectionIds={permittedConnectionIds}
        pendingConnectionId={syncInstall.isPending ? syncInstall.variables?.connection.id ?? null : null}
        saving={syncInstall.isPending}
        unsaved={hasInstallUnsavedChanges}
        error={syncInstall.isError && hasInstallUnsavedChanges} // query-error-ok: syncInstall is a save mutation result, not a query read
        onChange={(connectionId, installed) => {
          failedInstallDraftRef.current = null;
          setInstallDraft((current) => ({ ...current, [connectionId]: installed }));
        }}
      />

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Allowed tools table */}
        <div className="min-w-0 lg:col-span-2">
          <div className="rounded-lg border border-border">
            <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
              <h3 className="text-sm font-semibold text-foreground">許可されたツール</h3>
              <span className="text-xs text-muted-foreground tabular-nums">
                {allowedTools.length} 件
              </span>
            </div>
            {allowedTools.length === 0 ? (
              <p className="px-3 py-6 text-sm text-muted-foreground">
                このエージェントに許可されたツールはありません。アクセス権を付与するにはツールプロファイルを割り当ててください。
              </p>
            ) : (
              <div className="max-w-full overflow-x-auto">
                <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="px-3 py-2 font-medium">ツール</th>
                    <th className="px-3 py-2 font-medium">機能</th>
                    <th className="px-3 py-2 font-medium">リスク</th>
                    <th className="px-3 py-2 font-medium">ソース</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allowedTools.map((tool) => (
                    <tr key={tool.id} className="align-top">
                      <td className="px-3 py-2">
                        <div className="font-mono text-xs text-foreground">{tool.toolName}</div>
                        {tool.title ? (
                          <div className="text-(length:--text-micro) text-muted-foreground">{tool.title}</div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        <CapabilityBadges
                          isReadOnly={tool.isReadOnly}
                          isWrite={tool.isWrite}
                          isDestructive={tool.isDestructive}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <RiskBadge risk={tool.riskLevel} />
                      </td>
                      <td className={cn("px-3 py-2 text-xs text-muted-foreground", ANALYTICS_MASK_CLASS)}>
                        {connectionNameById.get(tool.connectionId) ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>
        </div>

        {/* Why these tools? side panel */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-border bg-background/60 p-3">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
              これらのツールが選ばれる理由
            </h3>

            {/* Access profiles */}
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-(length:--text-micro) font-medium uppercase tracking-wide text-muted-foreground">
                  アクセスプロファイル
                </div>
                <Link
                  to={`${profilesHref}?check=1`}
                  className="text-(length:--text-micro) font-medium text-primary hover:underline"
                >
                  アクセスを確認
                </Link>
              </div>
              {profiles.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  このエージェントに適用される有効なプロファイルがないため、許可されたツールはありません。
                </p>
              ) : (
                profiles.map((profile) => {
                  return (
                    <div key={profile.id} className="rounded-md border border-border/70 px-2.5 py-2">
                      <Link
                        to={`${profilesHref}/${profile.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {profile.name}
                      </Link>
                      {profile.summary.isCompanyDefault ? (
                        <div className="mt-1">
                          <span className="rounded border border-border px-1.5 py-0.5 text-(length:--text-nano) uppercase text-muted-foreground">
                            組織のデフォルト
                          </span>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            {/* Policies mutating the allow list */}
            <div className="mt-3 space-y-1.5">
              <div className="text-(length:--text-micro) font-medium uppercase tracking-wide text-muted-foreground">
                有効なポリシー
              </div>
              {policiesQuery.isLoading ? (
                <p className="text-xs text-muted-foreground">ポリシーを読み込み中…</p>
              ) : governingPolicies.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  現在、このエージェントの許可リストを変更する有効なポリシーはありません。
                </p>
              ) : (
                governingPolicies.map(({ policy, order }) => (
                  <div key={policy.id} className="rounded-md border border-border/70 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate text-xs font-medium text-foreground"
                        title={`ポリシー #${order}: ${policy.name}`}
                      >
                        #{order} {policy.name}
                      </span>
                      <span className="shrink-0 rounded border border-border px-1.5 py-0.5 text-(length:--text-nano) uppercase text-muted-foreground">
                        {POLICY_EFFECT_LABEL[policy.policyType] ?? policy.policyType}
                      </span>
                    </div>
                    {policy.description ? (
                      <div className="mt-0.5 truncate text-(length:--text-micro) text-muted-foreground">
                        {policy.description}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {/* Unavailable tools */}
            <div className="mt-3 space-y-1.5">
              <div className="text-(length:--text-micro) font-medium uppercase tracking-wide text-muted-foreground">
                利用できないツール
              </div>
              {catalogLoading ? (
                <p className="text-xs text-muted-foreground">ツールを確認中…</p>
              ) : deniedTools.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  このエージェントが指定できる既知のツールはすべて許可されています。
                </p>
              ) : (
                <>
                  <p className="text-(length:--text-micro) text-muted-foreground">
                    エージェントが指定できるものの Paperclip がブロックするツール:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {deniedTools.slice(0, DENIED_TOOLS_DISPLAY_LIMIT).map((tool) => (
                      <span
                        key={tool.id}
                        className="inline-flex items-center gap-1 rounded border border-border/70 bg-muted/40 px-1.5 py-0.5 font-mono text-(length:--text-micro) text-muted-foreground"
                        title={connectionNameById.get(tool.connectionId) ?? undefined}
                      >
                        {tool.toolName}
                      </span>
                    ))}
                  </div>
                  {deniedTools.length > DENIED_TOOLS_DISPLAY_LIMIT ? (
                    <p className="text-(length:--text-micro) text-muted-foreground">
                      他 +{deniedTools.length - DENIED_TOOLS_DISPLAY_LIMIT} 件
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
