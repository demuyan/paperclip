import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AgentConfigRevision, AgentDetail as AgentDetailRecord } from "@paperclipai/shared";
import { agentsApi } from "@/api/agents";
import { accessApi } from "@/api/access";
import { AgentChip, agentTableHeadClass, agentTableRowClass } from "@/components/agent-detail/AgentPanels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { useNavigate } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { formatDate } from "@/lib/utils";
import { syncAgentRouteAfterRename } from "./agent-route";
import { agentDetailCompanyAgentsQueryOptions } from "./overview-queries";
import { t } from "@/i18n";

const KEY_LABELS: Record<string, string> = {
  get name() { return t("loc.g64.keyName"); },
  get title() { return t("loc.g64.keyTitle"); },
  get role() { return t("loc.g64.keyRole"); },
  get reportsTo() { return t("loc.g64.keyReportsTo"); },
  get capabilities() { return t("loc.g64.keyCapabilities"); },
  get adapterType() { return t("loc.g64.keyAdapterType"); },
  get adapterConfig() { return t("loc.g64.keyAdapterConfig"); },
  get runtimeConfig() { return t("loc.g64.keyRuntimeConfig"); },
  get budgetMonthlyCents() { return t("loc.g64.keyBudget"); },
  get permissions() { return t("loc.g64.keyPermissions"); },
  get metadata() { return t("loc.g64.keyMetadata"); },
};

export function revisionSummary(revision: Pick<AgentConfigRevision, "changedKeys" | "rolledBackFromRevisionId">): string {
  if (revision.rolledBackFromRevisionId) return t("loc.g64.restoredEarlierVersion");
  if (revision.changedKeys.length === 0) return t("loc.g64.savedNoTrackedChanges");
  const labels = revision.changedKeys.map((key) => KEY_LABELS[key] ?? key);
  const keys = labels.length <= 1
    ? (labels[0] ?? "")
    : labels.length === 2
      ? `${labels[0]}${t("loc.g64.listAnd")}${labels[1]}`
      : `${labels.slice(0, -1).join(t("loc.g64.listSeparator"))}${t("loc.g64.listAnd")}${labels.at(-1)}`;
  return t("loc.g64.changedKeys", { keys });
}

function useRevisionAuthor(agent: AgentDetailRecord, companyId: string | undefined, enabled: boolean) {
  const agentsQuery = useQuery(
    agentDetailCompanyAgentsQueryOptions({
      companyId: companyId ?? agent.companyId,
      enabled,
    }),
  );
  const directoryQuery = useQuery({
    queryKey: queryKeys.access.companyUserDirectory(agent.companyId),
    queryFn: () => accessApi.listUserDirectory(agent.companyId),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  return (revision: AgentConfigRevision) => {
    if (revision.createdByAgentId) {
      const matchedAgent = agentsQuery.data?.find((candidate) => candidate.id === revision.createdByAgentId);
      if (matchedAgent) return matchedAgent.name;
      return agentsQuery.isPending ? t("loc.g64.loadingEllipsis") : t("loc.g64.anAgent");
    }
    if (revision.createdByUserId) {
      const entry = directoryQuery.data?.users.find((candidate) => candidate.principalId === revision.createdByUserId);
      const label = entry?.user?.name?.trim() || entry?.user?.email;
      if (label) return label;
      if (revision.createdByUserId === "local-board") return t("loc.g64.localUser");
      return directoryQuery.isPending ? t("loc.g64.loadingEllipsis") : t("loc.g64.formerMember");
    }
    return t("common.unknown");
  };
}

export function AgentHistoryDialog({
  agent,
  companyId,
  open,
  onOpenChange,
}: {
  agent: AgentDetailRecord;
  companyId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState<AgentConfigRevision | null>(null);
  const authorOf = useRevisionAuthor(agent, companyId, open);
  const { data: revisions, isLoading, error } = useQuery({
    queryKey: queryKeys.agents.configRevisions(agent.id),
    queryFn: () => agentsApi.listConfigRevisions(agent.id, companyId),
    enabled: open,
  });
  const rollback = useMutation({
    mutationFn: (revisionId: string) => agentsApi.rollbackConfigRevision(agent.id, revisionId, companyId),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.detail(agent.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.configRevisions(agent.id) });
      setPending(null);
      if (!syncAgentRouteAfterRename(queryClient, navigate, agent, updated, "overview")) {
        queryClient.invalidateQueries({ queryKey: queryKeys.agents.detail(agent.urlKey) });
      }
    },
  });
  const restoreError = rollback.error
    ? rollback.error instanceof Error && rollback.error.message
      ? rollback.error.message
      : t("loc.g64.restoreVersionError")
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-(--agent-detail-dialog-max-h) flex-col gap-5 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-base">{t("loc.g64.agentHistory")}</DialogTitle>
          <DialogDescription>{t("loc.g64.agentHistoryDescription", { name: agent.name })}</DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : t("loc.g64.loadHistoryError")}</p>
        ) : isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">{t("loc.g64.loadingHistory")}</p>
        ) : (revisions ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("loc.g64.noSavedChanges")}</p>
        ) : (
          <div className="min-h-0 overflow-y-auto rounded-lg border border-border">
            <div className={`${agentTableHeadClass} grid-cols-(--agent-detail-history-cols)`}>
              <span>{t("loc.g64.columnConfiguration")}</span>
              <span>{t("loc.g64.columnTeamMember")}</span>
              <span>{t("loc.g64.columnDateConfigured")}</span>
              <span aria-hidden />
            </div>
            {(revisions ?? []).map((revision) => (
              <div key={revision.id} className={`${agentTableRowClass} grid-cols-(--agent-detail-history-cols)`}>
                <span className="min-w-0">
                  <span className="block text-sm text-foreground">{revisionSummary(revision)}</span>
                  {revision.changedKeys.length > 0 ? (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {revision.changedKeys.map((key) => (
                        <AgentChip key={key} mono>
                          {key}
                        </AgentChip>
                      ))}
                    </span>
                  ) : null}
                </span>
                <span className="truncate text-sm text-foreground">{authorOf(revision)}</span>
                <span className="truncate text-sm tabular-nums text-muted-foreground">{formatDate(revision.createdAt)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="-mr-2.5 justify-self-end"
                  onClick={() => {
                    rollback.reset();
                    setPending(revision);
                  }}
                  disabled={rollback.isPending}
                >
                  <RotateCcw />
                  {t("common.restore")}
                </Button>
              </div>
            ))}
          </div>
        )}
        {restoreError && pending === null ? (
          <p role="alert" className="text-sm text-destructive">{restoreError}</p>
        ) : null}
      </DialogContent>
      <AlertDialog open={pending !== null} onOpenChange={(next) => (next ? undefined : setPending(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("loc.g64.restoreVersionTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending
                ? t("loc.g64.restoreVersionDescription", { name: agent.name, date: formatDate(pending.createdAt) })
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pending ? (
            <div className="flex flex-col gap-2 rounded-lg bg-(--agent-detail-tile) p-4">
              <span className="text-xs text-muted-foreground">
                {t("loc.g64.savedBy", { date: formatDate(pending.createdAt), author: authorOf(pending) })}
              </span>
              <span className="text-sm text-foreground">{revisionSummary(pending)}</span>
              {pending.changedKeys.length > 0 ? (
                <span className="flex flex-wrap gap-1">
                  {pending.changedKeys.map((key) => (
                    <AgentChip key={key} mono>
                      {key}
                    </AgentChip>
                  ))}
                </span>
              ) : null}
            </div>
          ) : null}
          {restoreError ? (
            <p role="alert" className="text-sm text-destructive">{restoreError}</p>
          ) : null}
          <AlertDialogFooter className="sm:justify-between">
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={rollback.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (pending) rollback.mutate(pending.id);
              }}
            >
              <RotateCcw />
              {rollback.isPending ? t("loc.g64.restoring") : t("loc.g64.restoreVersion")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
