import { ToolbarSearch } from "@/components/ToolbarSearch";
import { uiRefresh } from "@/lib/ui-refresh";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import type { ToolMcpGatewayWithTokens } from "@paperclipai/shared";
import { useNavigate } from "@/lib/router";
import { useCompany } from "@/context/CompanyContext";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useToast } from "@/context/ToastContext";
import { toolApplicationsQuery, toolConnectionsQuery, toolProfilesQuery } from "@/lib/tools-queries";
import { toolsApi } from "@/api/tools";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { RelativeTime } from "@/pages/tools/shared";
import { CopyableGatewayUrl } from "./CopyableGatewayUrl";
import { NewGatewayDialog, gatewaysQueryKey } from "./NewGatewayDialog";
import { gatewayTabHref } from "./gateway-tabs";
import {
  activeTokenCount,
  allowedToolsLabel,
  deriveGatewayApps,
  expiringTokenCount,
  formatScope,
  isGatewayOn,
  latestTokenActivity,
} from "./gateway-helpers";
import { describeError } from "@/api/errors";
import { companyAgentsQuery } from "@/lib/company-agents-query";
import { companyProjectsQuery } from "@/lib/company-projects-query";

export function GatewaysList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setBreadcrumbs([
      { label: "プラグイン", href: "/apps" },
      { label: "ゲートウェイ" },
    ]);
    return () => setBreadcrumbs([]);
  }, [setBreadcrumbs]);

  const gatewaysQuery = useQuery({
    queryKey: gatewaysQueryKey(selectedCompanyId ?? "__none__"),
    queryFn: () => toolsApi.listGateways(selectedCompanyId!),
    enabled: !!selectedCompanyId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const profilesQuery = useQuery({
    ...toolProfilesQuery(selectedCompanyId ?? "__none__"),
    enabled: !!selectedCompanyId,
  });
  const connectionsQuery = useQuery({
    ...toolConnectionsQuery(selectedCompanyId ?? "__none__"),
    enabled: !!selectedCompanyId,
  });
  const applicationsQuery = useQuery({
    ...toolApplicationsQuery(selectedCompanyId ?? "__none__"),
    enabled: !!selectedCompanyId,
  });
  const agentsQuery = useQuery({
    ...companyAgentsQuery(selectedCompanyId ?? "__none__"),
    enabled: !!selectedCompanyId,
  });
  const projectsQuery = useQuery({
    ...companyProjectsQuery(selectedCompanyId ?? "__none__", { includeArchived: true }),
    enabled: !!selectedCompanyId,
    refetchOnWindowFocus: false,
  });
  const gatewaysView = useQueryView(gatewaysQuery);

  const profileById = useMemo(
    () => new Map((profilesQuery.data?.profiles ?? []).map((profile) => [profile.id, profile])),
    [profilesQuery.data],
  );
  const agentNames = useMemo(
    () => new Map((agentsQuery.data ?? []).map((agent) => [agent.id, agent.name])),
    [agentsQuery.data],
  );
  const projectNames = useMemo(
    () => new Map((projectsQuery.data ?? []).map((project) => [project.id, project.name])),
    [projectsQuery.data],
  );

  const toggleMutation = useMutation({
    mutationFn: ({ gateway }: { gateway: ToolMcpGatewayWithTokens }) =>
      toolsApi.updateGateway(selectedCompanyId!, gateway.id, {
        status: isGatewayOn(gateway) ? "disabled" : "active",
      }),
    onSuccess: async (gateway) => {
      pushToast({
        title: gateway.status === "active" ? "ゲートウェイをオンにしました" : "ゲートウェイをオフにしました",
        body:
          gateway.status === "active"
            ? `${gateway.name} が再びツールを公開しています。`
            : `${gateway.name} はオフになりました — すべてのクライアントとの通信が停止します。`,
        tone: "success",
      });
      await queryClient.invalidateQueries({ queryKey: gatewaysQueryKey(selectedCompanyId!) });
    },
    onError: (error) =>
      pushToast({
        title: "ゲートウェイを更新できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });

  if (!selectedCompanyId) {
    return <div className="p-6 text-sm text-muted-foreground">ゲートウェイを管理するには組織を選択してください。</div>;
  }

  const gateways = gatewaysQuery.data?.gateways ?? [];
  const term = search.trim().toLowerCase();
  const filtered = term
    ? gateways.filter((gateway) => {
        const scope = formatScope(gateway, projectNames, agentNames).toLowerCase();
        return (
          gateway.name.toLowerCase().includes(term) ||
          gateway.displaySlug.toLowerCase().includes(term) ||
          scope.includes(term)
        );
      })
    : gateways;

  return (
    <div className="max-w-5xl space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">アプリ</h1>
        <p className="text-sm text-muted-foreground">
          ゲートウェイは、割り当てたアプリのみを公開する安全な MCP エンドポイントです。Cursor や Claude Desktop などのクライアントに設定して使用します。
        </p>
      </header>

      {gatewaysQuery.isLoading || gatewaysView.kind === "reconnecting" ? (
        <div className="space-y-3 pt-2">
          <Skeleton className="h-9 w-full max-w-sm" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : gatewaysView.kind === "error" ? (
        <QueryErrorState
          error={gatewaysQuery.error}
          action="ゲートウェイの読み込み"
          onRetry={gatewaysView.retry}
          retrying={gatewaysView.isFetching}
        />
      ) : gateways.length === 0 ? (
        <EmptyGateways onCreate={() => setCreating(true)} />
      ) : (
        <div className="space-y-4 pt-1">
          <div data-canonical-toolbar="gateways" role="toolbar" aria-label="ゲートウェイ操作" className="flex flex-wrap items-center justify-between gap-3">
            {uiRefresh ? (
              <ToolbarSearch query={search} onQueryChange={setSearch} label="ゲートウェイを検索" placeholder="名前、アプリ、または所有者で検索" />
            ) : (
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="名前、アプリ、または所有者で検索"
                  className="pl-9"
                  aria-label="ゲートウェイを検索"
                />
              </div>
            )}
            <Button data-toolbar-primary className="ml-auto" onClick={() => setCreating(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              新しいゲートウェイ
            </Button>
          </div>

          {(() => {
            const rows = filtered.map((gateway) => {
              const profile = profileById.get(gateway.profileId);
              const apps = deriveGatewayApps(
                profile,
                applicationsQuery.data?.applications ?? [],
                connectionsQuery.data?.connections ?? [],
              );
              return {
                gateway,
                profile,
                scope: formatScope(gateway, projectNames, agentNames),
                appsLabel: `${apps.length} 個のアプリ${
                  profile ? ` · ${allowedToolsLabel(profile)}` : ""
                }`,
                active: activeTokenCount(gateway),
                expiring: expiringTokenCount(gateway),
                lastUsed: latestTokenActivity(gateway),
                href: gatewayTabHref(gateway.id, "overview"),
              };
            });
            const toggle = (gateway: ToolMcpGatewayWithTokens) => (
              <ToggleSwitch
                checked={isGatewayOn(gateway)}
                disabled={toggleMutation.isPending}
                onClick={(event) => event.stopPropagation()}
                onCheckedChange={() => toggleMutation.mutate({ gateway })}
                aria-label={`${gateway.name} を${isGatewayOn(gateway) ? "オフ" : "オン"}にする`}
              />
            );
            const empty = (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                「{search.trim()}」に一致するゲートウェイはありません。
              </div>
            );
            return (
              <>
                {/* Desktop / tablet: full table. */}
                <div className="hidden overflow-x-auto rounded-lg border border-border sm:block">
                  <table className="w-full min-w-(--sz-40rem) text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-left text-(length:--text-micro) font-semibold uppercase tracking-wide text-muted-foreground">
                        <th className="whitespace-nowrap px-4 py-2.5">ゲートウェイ</th>
                        <th className="whitespace-nowrap px-4 py-2.5">スコープ</th>
                        <th className="whitespace-nowrap px-4 py-2.5">アプリ</th>
                        <th className="whitespace-nowrap px-4 py-2.5">トークン</th>
                        <th className="whitespace-nowrap px-4 py-2.5">最終利用</th>
                        <th className="whitespace-nowrap px-4 py-2.5 text-right">有効</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ gateway, scope, appsLabel, active, expiring, lastUsed, href }) => (
                        <tr
                          key={gateway.id}
                          onClick={() => navigate(href)}
                          className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-muted/30"
                        >
                          <td className="w-64 max-w-64 whitespace-nowrap px-4 py-3">
                            <div className="font-medium text-foreground">{gateway.name}</div>
                            <CopyableGatewayUrl endpointPath={gateway.endpointPath} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{scope}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{appsLabel}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                            有効 {active} 件{expiring > 0 ? ` · 期限間近 ${expiring} 件` : ""}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                            {lastUsed ? <RelativeTime value={lastUsed} /> : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end">{toggle(gateway)}</div>
                          </td>
                        </tr>
                      ))}
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={6}>{empty}</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: stacked cards so the On toggle stays reachable and thumb-sized. */}
                <div className="space-y-3 sm:hidden">
                  {rows.map(({ gateway, scope, appsLabel, active, expiring, lastUsed, href }) => (
                    <div
                      key={gateway.id}
                      onClick={() => navigate(href)}
                      className="cursor-pointer rounded-lg border border-border p-4 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-foreground">{gateway.name}</div>
                          <CopyableGatewayUrl endpointPath={gateway.endpointPath} />
                        </div>
                        <div className="shrink-0">{toggle(gateway)}</div>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <MobileField label="スコープ" value={scope} />
                        <MobileField label="アプリ" value={appsLabel} />
                        <MobileField
                          label="トークン"
                          value={`有効 ${active} 件${expiring > 0 ? ` · 期限間近 ${expiring} 件` : ""}`}
                        />
                        <MobileField
                          label="最終利用"
                          value={lastUsed ? <RelativeTime value={lastUsed} /> : "—"}
                        />
                      </dl>
                    </div>
                  ))}
                  {rows.length === 0 ? (
                    <div className="rounded-lg border border-border">{empty}</div>
                  ) : null}
                </div>
              </>
            );
          })()}

          <div className="rounded-lg border border-border bg-muted/30 px-4 py-3">
            <div className="text-sm font-semibold text-foreground">ゲートウェイを使う理由</div>
            <p className="mt-1 text-sm text-muted-foreground">
              どのアプリを公開するか、誰が使えるか、どのように使うかを選択できます。トークンを取り消せばゲートウェイ全体が停止するため、アプリごとの後処理は不要です。
            </p>
          </div>
        </div>
      )}

      <NewGatewayDialog
        companyId={selectedCompanyId}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(gatewayId) => navigate(gatewayTabHref(gatewayId, "overview"))}
      />
    </div>
  );
}

/** One label:value pair inside a mobile stacked card. */
function MobileField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-(length:--text-micro) font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-foreground">{value}</dd>
    </div>
  );
}

function EmptyGateways({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-12 text-center">
      <h2 className="text-lg font-semibold text-foreground">ゲートウェイはまだありません</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        接続済みのアプリを安全な 1 つのエンドポイントにまとめてクライアントに渡し、一括で無効化できます。
      </p>
      <Button className="mt-5" onClick={onCreate}>
        <Plus className="mr-1.5 h-4 w-4" />
        新しいゲートウェイ
      </Button>
    </div>
  );
}
