import { t, useTranslation } from "@/i18n";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Globe, Lock, Trash2, UserPlus } from "lucide-react";
import type {
  RecordDatabase,
  RecordDatabaseAccessMode,
  RecordDatabasePermission,
  RecordDatabasePermissionGrantDto,
} from "@paperclipai/shared";
import { accessApi } from "@/api/access";
import { agentsApi } from "@/api/agents";
import { describeError } from "@/api/errors";
import { recordsApi } from "@/api/records";
import {
  renderAccessIdentity,
  type AccessSelectOption,
} from "@/components/AccessSelectIdentity";
import { AgentAvatar } from "@/components/AgentAvatar";
import { Identity } from "@/components/Identity";
import { useQueryView } from "@/components/QueryView";
import {
  SearchableSelect,
  type SearchableSelectGroup,
} from "@/components/SearchableSelect";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/select";
import { useToastActions } from "@/context/ToastContext";
import {
  agentVisibilityFromPermissions,
  isSharedAgentVisibility,
} from "@/lib/issuePrivacy";
import { queryKeys } from "@/lib/queryKeys";
import { ANALYTICS_WORK_CONTENT_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";

export type DatabaseShareLevel = "view" | "edit" | "manage";

const SHARE_LEVEL_LABELS: Record<DatabaseShareLevel, string> = {
  view: "taskPanelRecords.records.share.canView",
  edit: "taskPanelRecords.records.share.canEdit",
  manage: "taskPanelRecords.records.share.canManage",
};

export function permissionToShareLevel(
  perm: Pick<
    RecordDatabasePermission,
    "canCreate" | "canUpdate" | "canDelete" | "canManageSchema"
  >,
): DatabaseShareLevel {
  if (perm.canManageSchema) return "manage";
  if (perm.canUpdate || perm.canCreate || perm.canDelete) return "edit";
  return "view";
}

export function shareLevelToGrantFlags(level: DatabaseShareLevel): Pick<
  RecordDatabasePermissionGrantDto,
  "canRead" | "canCreate" | "canUpdate" | "canDelete" | "canManageSchema"
> {
  if (level === "manage") {
    return {
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canManageSchema: true,
    };
  }
  if (level === "edit") {
    return {
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canManageSchema: false,
    };
  }
  return {
    canRead: true,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    canManageSchema: false,
  };
}

export function permissionRowToGrantDto(
  perm: RecordDatabasePermission,
): RecordDatabasePermissionGrantDto {
  return {
    principalType: perm.principalType,
    principalId: perm.principalId,
    canRead: perm.canRead,
    canCreate: perm.canCreate,
    canUpdate: perm.canUpdate,
    canDelete: perm.canDelete,
    canManageSchema: perm.canManageSchema,
  };
}

export interface OpenDatabaseConfirmDialogProps {
  databaseName: string;
  open: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function OpenDatabaseConfirmDialog({
  databaseName,
  open,
  pending = false,
  onOpenChange,
  onConfirm,
}: OpenDatabaseConfirmDialogProps) {
  useTranslation();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className={ANALYTICS_WORK_CONTENT_CLASS}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("taskPanelRecords.records.share.confirmOpenTitle", { name: databaseName })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("taskPanelRecords.records.share.confirmOpenBody")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-between">
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={onConfirm}>
            {pending ? t("taskPanelRecords.records.share.opening") : t("taskPanelRecords.records.share.openToCompany")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface DatabaseShareDialogProps {
  companyId: string;
  database: Pick<
    RecordDatabase,
    | "id"
    | "path"
    | "name"
    | "accessMode"
    | "createdByUserId"
    | "effectivePermissions"
  > | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DatabaseShareDialog({
  companyId,
  database,
  open,
  onOpenChange,
}: DatabaseShareDialogProps) {
  useTranslation();
  const queryClient = useQueryClient();
  const { pushToast } = useToastActions();

  const [selection, setSelection] = useState("");
  const [inviteLevel, setInviteLevel] = useState<DatabaseShareLevel>("edit");
  const [confirmOpenCompany, setConfirmOpenCompany] = useState(false);

  const dbId = database?.id ?? "";
  const permissionsKey = queryKeys.records.permissions(companyId, dbId);

  const permissionsQuery = useQuery({
    queryKey: permissionsKey,
    queryFn: () => recordsApi.getPermissions(companyId, dbId),
    enabled: Boolean(open && companyId && dbId),
  });
  const directoryQuery = useQuery({
    queryKey: queryKeys.access.companyUserDirectory(companyId || "__none__"),
    queryFn: () => accessApi.listUserDirectory(companyId),
    enabled: Boolean(open && companyId),
  });
  const agentsQuery = useQuery({
    queryKey: queryKeys.agents.list(companyId || "__none__"),
    queryFn: () => agentsApi.list(companyId),
    enabled: Boolean(open && companyId),
  });

  const permissionsView = useQueryView(permissionsQuery);
  const directoryView = useQueryView(directoryQuery);
  const agentsView = useQueryView(agentsQuery);

  const accessMode: RecordDatabaseAccessMode =
    permissionsQuery.data?.accessMode ?? database?.accessMode ?? "company_open";
  const isPrivate = accessMode === "restricted";
  const effectivePermissions =
    permissionsQuery.data?.effectivePermissions ?? database?.effectivePermissions;
  const canManage = effectivePermissions?.manage_schema !== false;
  const permissions = permissionsQuery.data?.permissions ?? [];
  const ownerUserId = database?.createdByUserId ?? null;

  const usersById = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email: string | null; image: string | null }
    >();
    for (const entry of directoryQuery.data?.users ?? []) {
      if (!entry.user) continue;
      map.set(entry.user.id, {
        id: entry.user.id,
        name: entry.user.name ?? entry.user.email ?? entry.user.id,
        email: entry.user.email ?? null,
        image: entry.user.image ?? null,
      });
    }
    return map;
  }, [directoryQuery.data?.users]);

  const agentsById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof agentsQuery.data>[number]>();
    for (const agent of agentsQuery.data ?? []) {
      map.set(agent.id, agent);
    }
    return map;
  }, [agentsQuery.data]);

  const activePrincipalKeys = useMemo(() => {
    const keys = new Set(
      permissions.map((perm) => `${perm.principalType}:${perm.principalId}`),
    );
    if (ownerUserId) {
      keys.add(`user:${ownerUserId}`);
    }
    return keys;
  }, [ownerUserId, permissions]);

  const pickerGroups = useMemo<
    SearchableSelectGroup<string, AccessSelectOption>[]
  >(() => {
    const people = (directoryQuery.data?.users ?? [])
      .filter(
        (entry) =>
          entry.user && !activePrincipalKeys.has(`user:${entry.user.id}`),
      )
      .map((entry) => {
        const displayName =
          entry.user!.name ?? entry.user!.email ?? t("taskPanelRecords.records.share.unknownUser");
        return {
          key: `user:${entry.user!.id}`,
          value: `user:${entry.user!.id}`,
          label: displayName,
          searchText: entry.user!.email ?? "",
          identity: (
            <Identity
              name={displayName}
              avatarUrl={entry.user!.image}
              size="sm"
            />
          ),
        };
      });

    const agentOptions = (agentsQuery.data ?? [])
      .filter((agent) => !activePrincipalKeys.has(`agent:${agent.id}`))
      .map((agent) => ({
        key: `agent:${agent.id}`,
        value: `agent:${agent.id}`,
        label: agent.name,
        identity: (
          <>
            <AgentAvatar agent={agent} size={24} />
            <span className="truncate">{agent.name}</span>
          </>
        ),
      }));

    return [
      ...(people.length
        ? [{ id: "people", label: t("taskPanelRecords.records.share.people"), options: people }]
        : []),
      ...(agentOptions.length
        ? [{ id: "agents", label: t("nav.agents"), options: agentOptions }]
        : []),
    ];
  }, [activePrincipalKeys, agentsQuery.data, directoryQuery.data?.users]);

  const selectedAgent = selection.startsWith("agent:")
    ? agentsById.get(selection.slice("agent:".length)) ?? null
    : null;
  const sharingWithSharedAgent = Boolean(
    isPrivate &&
      selectedAgent &&
      isSharedAgentVisibility(
        agentVisibilityFromPermissions(selectedAgent.permissions),
      ),
  );

  const savePermissionsMutation = useMutation({
    mutationFn: ({
      nextAccessMode,
      nextGrants,
    }: {
      nextAccessMode: RecordDatabaseAccessMode;
      nextGrants: RecordDatabasePermissionGrantDto[];
      toastTitle?: string;
    }) =>
      recordsApi.putPermissions(companyId, dbId, {
        accessMode: nextAccessMode,
        permissions: nextGrants,
      }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: permissionsKey });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.records.all(companyId),
      });
      if (variables.toastTitle) {
        pushToast({ title: variables.toastTitle, tone: "success" });
      }
    },
    onError: (err) => {
      pushToast({
        title: t("taskPanelRecords.records.share.updateFailed"),
        body: describeError(err).body,
        tone: "error",
      });
    },
  });

  if (!database) return null;

  const permissionsReady = permissionsQuery.isSuccess;
  const permissionsMutationDisabled =
    !permissionsReady || savePermissionsMutation.isPending;
  const currentGrants = permissions.map(permissionRowToGrantDto);

  const handleMakePrivate = () => {
    if (!permissionsReady) return;
    savePermissionsMutation.mutate({
      nextAccessMode: "restricted",
      nextGrants: currentGrants,
      toastTitle: t("taskPanelRecords.records.share.nowPrivate", { name: database.name }),
    });
  };

  const handleConfirmOpenCompany = () => {
    if (!permissionsReady) return;
    savePermissionsMutation.mutate(
      {
        nextAccessMode: "company_open",
        nextGrants: currentGrants,
        toastTitle: t("taskPanelRecords.records.share.nowOpen", { name: database.name }),
      },
      {
        onSuccess: () => {
          setConfirmOpenCompany(false);
        },
      },
    );
  };

  const handleAddMember = () => {
    if (!permissionsReady || !selection) return;
    const colonIdx = selection.indexOf(":");
    if (colonIdx <= 0) return;
    const principalType = selection.slice(0, colonIdx) as "user" | "agent";
    const principalId = selection.slice(colonIdx + 1);
    const nextGrants: RecordDatabasePermissionGrantDto[] = [
      ...currentGrants.filter(
        (g) =>
          !(g.principalType === principalType && g.principalId === principalId),
      ),
      {
        principalType,
        principalId,
        ...shareLevelToGrantFlags(inviteLevel),
      },
    ];
    savePermissionsMutation.mutate(
      {
        nextAccessMode: "restricted",
        nextGrants,
        toastTitle: t("taskPanelRecords.records.share.accessUpdated"),
      },
      {
        onSuccess: () => {
          setSelection("");
        },
      },
    );
  };

  const handleChangeMemberLevel = (
    perm: RecordDatabasePermission,
    nextLevel: DatabaseShareLevel,
  ) => {
    if (!permissionsReady) return;
    const nextGrants = currentGrants.map((g) =>
      g.principalType === perm.principalType &&
      g.principalId === perm.principalId
        ? {
            principalType: g.principalType,
            principalId: g.principalId,
            ...shareLevelToGrantFlags(nextLevel),
          }
        : g,
    );
    savePermissionsMutation.mutate({
      nextAccessMode: accessMode,
      nextGrants,
    });
  };

  const handleRemoveMember = (perm: RecordDatabasePermission) => {
    if (!permissionsReady) return;
    const nextGrants = currentGrants.filter(
      (g) =>
        !(
          g.principalType === perm.principalType &&
          g.principalId === perm.principalId
        ),
    );
    savePermissionsMutation.mutate({
      nextAccessMode: accessMode,
      nextGrants,
      toastTitle: t("taskPanelRecords.records.share.accessRemoved"),
    });
  };

  const ownerUser = ownerUserId ? usersById.get(ownerUserId) : undefined;
  const ownerDisplayName = ownerUser?.name ?? t("taskPanelRecords.records.share.workspaceOwner");
  const nonOwnerPermissions = permissions.filter(
    (perm) => !(perm.principalType === "user" && perm.principalId === ownerUserId),
  );

  const directoryLoading = [directoryView.kind, agentsView.kind].some((kind) =>
    ["loading", "reconnecting"].includes(kind),
  );
  const permissionsWaiting = ["loading", "reconnecting"].includes(
    permissionsView.kind,
  );

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelection("");
          }
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent className={cn("sm:max-w-md", ANALYTICS_WORK_CONTENT_CLASS)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isPrivate ? (
                <Lock
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              ) : (
                <Globe
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              )}
              <span className="truncate">{t("taskPanelRecords.records.share.title", { name: database.name })}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("taskPanelRecords.records.share.description", { name: database.name })}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/30 px-3 py-2.5">
              <div className="min-w-0">
                <div className="text-sm font-medium text-foreground">
                  {isPrivate ? t("taskPanelRecords.records.share.private") : t("taskPanelRecords.records.share.openToCompany")}
                </div>
                <div className="text-xs text-muted-foreground">
                  {isPrivate
                    ? t("taskPanelRecords.records.share.privateHint")
                    : t("taskPanelRecords.records.share.openHint")}
                </div>
              </div>

              {canManage ? (
                isPrivate ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={permissionsMutationDisabled}
                    onClick={() => setConfirmOpenCompany(true)}
                  >
                    <Globe className="size-3.5" aria-hidden="true" />
                    {t("taskPanelRecords.records.share.openToCompanyEllipsis")}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={permissionsMutationDisabled}
                    onClick={handleMakePrivate}
                  >
                    <Lock className="size-3.5" aria-hidden="true" />
                    {t("taskPanelRecords.records.share.makePrivate")}
                  </Button>
                )
              ) : null}
            </div>

            {isPrivate ? (
              <div className="space-y-3">
                {directoryView.kind === "error" ||
                agentsView.kind === "error" ? (
                  <p className="text-xs text-destructive">
                    {t("taskPanelRecords.records.share.directoryFailed")}
                  </p>
                ) : null}

                {canManage ? (
                  <div className="flex items-center gap-1.5">
                    <SearchableSelect
                      value={selection}
                      groups={pickerGroups}
                      renderValue={(option) =>
                        option
                          ? renderAccessIdentity(option)
                          : t("taskPanelRecords.records.share.addMember")
                      }
                      renderOption={renderAccessIdentity}
                      onValueChange={setSelection}
                      placeholder={t("taskPanelRecords.records.share.addMember")}
                      triggerAriaLabel={t("taskPanelRecords.records.share.addMember")}
                      searchPlaceholder={t("taskPanelRecords.records.share.searchMembers")}
                      emptyMessage={t("taskPanelRecords.records.share.noMoreMembers")}
                      loading={directoryLoading}
                      disablePortal
                      className="min-w-0 flex-1"
                    />
                    <NativeSelect
                      aria-label={t("taskPanelRecords.records.share.inviteLevel")}
                      value={inviteLevel}
                      onChange={(e) =>
                        setInviteLevel(e.target.value as DatabaseShareLevel)
                      }
                      className="h-9 w-auto shrink-0 py-1 text-base whitespace-nowrap md:text-xs"
                    >
                      <option value="edit">{t("taskPanelRecords.records.share.canEdit")}</option>
                      <option value="view">{t("taskPanelRecords.records.share.canView")}</option>
                      <option value="manage">{t("taskPanelRecords.records.share.canManage")}</option>
                    </NativeSelect>
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        !selection || permissionsMutationDisabled
                      }
                      onClick={handleAddMember}
                    >
                      <UserPlus className="size-3.5" aria-hidden="true" />
                      {t("common.add")}
                    </Button>
                  </div>
                ) : null}

                {sharingWithSharedAgent ? (
                  <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-foreground">
                    {t("taskPanelRecords.records.share.sharedAgentWarning")}
                  </p>
                ) : null}

                <div
                  aria-label={t("taskPanelRecords.records.share.members")}
                  className="divide-y divide-border/60"
                >
                  <div className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <Identity
                        name={ownerDisplayName}
                        avatarUrl={ownerUser?.image ?? null}
                        size="sm"
                      />
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {t("taskPanelRecords.records.share.owner")}
                    </span>
                  </div>

                  {nonOwnerPermissions.map((perm) => {
                    const level = permissionToShareLevel(perm);
                    const user =
                      perm.principalType === "user"
                        ? usersById.get(perm.principalId)
                        : undefined;
                    const agent =
                      perm.principalType === "agent"
                        ? agentsById.get(perm.principalId)
                        : undefined;
                    const displayLabel =
                      perm.principalType === "user"
                        ? (user?.name ?? perm.principalId)
                        : perm.principalType === "agent"
                          ? (agent?.name ?? perm.principalId)
                          : t("taskPanelRecords.records.share.roleLabel", { role: perm.principalId });

                    return (
                      <div
                        key={perm.id}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          {perm.principalType === "user" ? (
                            <Identity
                              name={displayLabel}
                              avatarUrl={user?.image ?? null}
                              size="sm"
                            />
                          ) : perm.principalType === "agent" ? (
                            <div className="flex min-w-0 items-center gap-2">
                              {agent ? (
                                <AgentAvatar agent={agent} size={24} />
                              ) : (
                                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                                  <Bot className="size-3.5" aria-hidden="true" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-sm text-foreground">
                                  {displayLabel}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {t("taskPanelRecords.records.share.agent")}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium capitalize text-foreground">
                                {perm.principalId}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {t("taskPanelRecords.records.share.companyRole")}
                              </div>
                            </div>
                          )}
                        </div>

                        {canManage ? (
                          <div className="flex shrink-0 items-center gap-1">
                            <NativeSelect
                              aria-label={t("taskPanelRecords.records.share.levelFor", { name: displayLabel })}
                              value={level}
                              disabled={permissionsMutationDisabled}
                              onChange={(e) =>
                                handleChangeMemberLevel(
                                  perm,
                                  e.target.value as DatabaseShareLevel,
                                )
                              }
                              className="h-7 w-auto shrink-0 py-0.5 text-base whitespace-nowrap md:text-xs"
                            >
                              <option value="edit">{t("taskPanelRecords.records.share.canEdit")}</option>
                              <option value="view">{t("taskPanelRecords.records.share.canView")}</option>
                              <option value="manage">{t("taskPanelRecords.records.share.canManage")}</option>
                            </NativeSelect>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={t("taskPanelRecords.records.share.removeMember", { name: displayLabel })}
                              disabled={permissionsMutationDisabled}
                              onClick={() => handleRemoveMember(perm)}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        ) : (
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {t(SHARE_LEVEL_LABELS[level])}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {permissionsWaiting ? (
                    <p className="py-2.5 text-xs text-muted-foreground">
                      {t("taskPanelRecords.records.share.loading")}
                    </p>
                  ) : null}

                  {permissionsView.kind === "error" ? (
                    <p className="py-2.5 text-xs text-destructive">
                      {t("taskPanelRecords.records.share.loadFailed")}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <OpenDatabaseConfirmDialog
        databaseName={database.name}
        open={confirmOpenCompany}
        pending={savePermissionsMutation.isPending}
        onOpenChange={setConfirmOpenCompany}
        onConfirm={handleConfirmOpenCompany}
      />
    </>
  );
}
