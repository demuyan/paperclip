import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { t } from "@/i18n";
import { useQuery } from "@tanstack/react-query";
import { toolsApi } from "@/api/tools";
import { AgentPanel } from "@/components/agent-detail/AgentPanels";
import { Button } from "@/components/ui/button";
import { Link } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { toolApplicationsQuery } from "@/lib/tools-queries";
import { AppLogo } from "../apps/AppLogo";

const SHOWN_LOGOS = 3;

export function AgentAllowedConnectors({ agentId, companyId }: { agentId: string; companyId: string }) {
  const effective = useQuery({
    queryKey: [...queryKeys.tools.effectiveProfilesForAgent(companyId, agentId), "connections"],
    queryFn: ({ signal }) => toolsApi.getEffectiveProfileConnectionsForAgent(companyId, agentId, { signal }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const connections = useQuery({
    queryKey: [...queryKeys.tools.connections(companyId), "permissions"],
    queryFn: ({ signal }) => toolsApi.listConnections(companyId, { view: "permissions", signal }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const applications = useQuery(toolApplicationsQuery(companyId));

  const apps = useMemo(() => {
    const connectionApp = new Map((connections.data?.connections ?? []).map((connection) => [connection.id, connection.applicationId]));
    const appById = new Map((applications.data?.applications ?? []).map((application) => [application.id, application]));
    const seen = new Map<string, { id: string; name: string; key?: string }>();
    for (const connectionId of effective.data?.allowedConnectionIds ?? []) {
      const applicationId = connectionApp.get(connectionId);
      const application = applicationId ? appById.get(applicationId) : undefined;
      if (!application || seen.has(application.id)) continue;
      seen.set(application.id, { id: application.id, name: application.name, key: application.applicationKey });
    }
    return [...seen.values()];
  }, [applications.data?.applications, connections.data?.connections, effective.data?.allowedConnectionIds]);

  const loading = effective.isLoading || connections.isLoading || applications.isLoading;
  const failed = effective.error || connections.error || applications.error;

  return (
    <AgentPanel
      title={t("loc.g63.allowedConnectorsTitle")}
      aria-label={t("loc.g63.allowedConnectorsTitle")}
      action={
        <Button variant="ghost" size="icon-xs" asChild>
          <Link to="/apps?source=installed" aria-label={t("loc.g63.manageConnectors")} title={t("loc.g63.manageConnectors")}>
            <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      }
    >
      <div className="flex min-w-0 flex-1 flex-col justify-center px-(--agent-detail-module-inset) pb-(--agent-detail-module-inset)">
        {loading ? (
          <p role="status" className="text-xs text-muted-foreground">{t("loc.g63.resolvingAccess")}</p>
        ) : failed ? (
          <p role="alert" className="text-xs text-destructive">{t("loc.g63.loadConnectorsFailed")}</p>
        ) : apps.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("loc.g63.noConnectorsAllowed")}</p>
        ) : (
          <ul aria-label={t("loc.g63.connectorsLabel")} className="flex max-h-(--agent-detail-logo-rows-h) flex-wrap gap-3 overflow-hidden">
            {apps.slice(0, SHOWN_LOGOS).map((app) => (
              <li key={app.id} className="flex shrink-0" title={app.name}>
                <AppLogo name={app.name} brandKey={app.key} size={24} compact />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AgentPanel>
  );
}
