import { useId } from "react";
import { Plus, UserRound } from "lucide-react";
import {
  aiConnectionCatalogSlug,
  type AiConnectionBinding,
  type AiProviderPluginSummary,
} from "@paperclipai/shared";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppLogo } from "@/pages/apps/AppLogo";
import { Button } from "@/components/ui/button";
import { aiConnectionDisplayLabel, aiConnectionProblem, isAiConnectionCompatibleForSelection, personalAiDefault } from "./model";
import { isHiddenManagedPluginConnection } from "./managed-harness";
import type { AiConnectionPickerProps } from "./AiConnectionPicker";
import type { AiConnectionSummary } from "./model";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function ConnectionLabel({
  connection,
  pluginProvider,
  label,
  wrap = false,
}: {
  connection: AiConnectionSummary;
  pluginProvider?: AiProviderPluginSummary;
  label?: string;
  wrap?: boolean;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AppLogo
        name={pluginProvider?.name ?? connection.name}
        brandKey={aiConnectionCatalogSlug(connection.provider, connection.routing)}
        logoUrl={pluginProvider?.logoUrl}
        darkLogoUrl={pluginProvider?.darkLogoUrl}
        size={20}
        compact
      />
      <span className={cn(wrap ? "min-w-0 break-words whitespace-normal" : "truncate", ANALYTICS_MASK_CLASS)}>{label ?? aiConnectionDisplayLabel(connection)}</span>
    </span>
  );
}

/** The same connection control on Create agent and Harness / Runtime. */
export function AiConnectionSelect({
  requirement,
  connections,
  pluginProviders,
  value,
  currentUserId,
  readOnly,
  loading,
  error,
  onRetry,
  onConnect,
  onReconnect,
  onChange,
  adapterType,
  model,
  allowYouCom = true,
  onUseHarnessAuth,
}: AiConnectionPickerProps & {
  adapterType: string;
  model?: string;
  pluginProviders?: AiProviderPluginSummary[];
  allowYouCom?: boolean;
  onUseHarnessAuth?: () => void;
}) {
  const selectId = useId();
  const pluginProviderFor = (connection: AiConnectionSummary) =>
    connection.routing?.kind === "plugin" && connection.routing.pluginKey
      ? pluginProviders?.find((p) => p.pluginKey === connection.routing?.pluginKey)
      : undefined;
  const personal = personalAiDefault(connections, requirement, currentUserId);
  const selected =
    value?.mode === "responsible_user"
      ? personal
      : connections.find(
          (c) => c.companyId === requirement.companyId && c.id === value?.connectionId && c.grantId === value?.grantId,
        );
  const compatible = connections
    .filter(
      (c) =>
        (allowYouCom || c.routing?.kind !== "youcom-inference") &&
        c.companyId === requirement.companyId &&
        (!isHiddenManagedPluginConnection(c, pluginProviders) || c.id === selected?.id) &&
        isAiConnectionCompatibleForSelection(
          c,
          adapterType,
          model,
        ),
    )
    .sort(
      (a, b) =>
        Number(b.id === selected?.id) - Number(a.id === selected?.id) ||
        Number(Boolean(a.routing)) - Number(Boolean(b.routing)) ||
        a.name.localeCompare(b.name),
    );
  const unavailable = Boolean(
    value &&
      value.mode !== "responsible_user" &&
      !selected &&
      !loading &&
      !error,
  );
  const canUseDefault = (allowYouCom || personal?.routing?.kind !== "youcom-inference") && isAiConnectionCompatibleForSelection(
    personal ?? {
      provider: requirement.provider,
      method: "api_key",
      mode: "responsible_user",
    },
    adapterType,
    model,
  );
  const incompatible =
    selected && !compatible.some((c) => c.id === selected.id);
  const change = (id: string) => {
    if (id === "connect") return onConnect();
    if (id === "harness_auth") return onUseHarnessAuth?.();
    if (id === "responsible_user" && canUseDefault)
      return onChange({
        provider: requirement.provider,
        method: personal?.method ?? "api_key",
        mode: "responsible_user",
      });
    const connection = compatible.find((c) => c.id === id);
    if (!connection || aiConnectionProblem(connection)) return;
    onChange({
      provider: connection.provider,
      method: connection.method,
      mode: connection.ownership === "shared" ? "shared" : "delegated",
      connectionId: connection.id,
      grantId: connection.grantId,
    } satisfies AiConnectionBinding);
  };
  return (
    <div className="space-y-2">
      <label className="text-xs text-muted-foreground" htmlFor={selectId}>
        {t("loc.g06.select.connection")}
      </label>
      <Select
        value={
          value?.mode === "responsible_user"
            ? "responsible_user"
            : (value?.connectionId ?? (onUseHarnessAuth ? "harness_auth" : ""))
        }
        onValueChange={change}
        disabled={readOnly || loading || Boolean(error)}
      >
        <SelectTrigger id={selectId} aria-label={t("loc.g06.select.connection")} title={selected ? aiConnectionDisplayLabel(selected) : undefined} className={cn("w-full", ANALYTICS_MASK_CLASS)}>
          <SelectValue
            placeholder={
              loading ? t("loc.g06.pool.loadingConnections") : t("loc.g06.select.chooseConnection")
            }
          >
            {selected
              ? <ConnectionLabel connection={selected} pluginProvider={pluginProviderFor(selected)} label={value?.mode === "responsible_user" ? t("loc.g06.select.responsibleUserDefault") : undefined} />
              : value?.mode === "responsible_user"
                ? t("loc.g06.select.responsibleUserDefault")
                : value ? t("loc.g06.select.unavailableConnection") : onUseHarnessAuth ? t("loc.g06.select.useHarnessSignIn") : undefined}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className={ANALYTICS_MASK_CLASS}>
          {onUseHarnessAuth && <SelectItem value="harness_auth">{t("loc.g06.select.useHarnessSignIn")}</SelectItem>}
          {incompatible && selected && (
            <SelectItem value={selected.id} disabled>
              <ConnectionLabel connection={selected} pluginProvider={pluginProviderFor(selected)} label={t("loc.g06.select.incompatibleLabel", { label: aiConnectionDisplayLabel(selected) })} wrap />
            </SelectItem>
          )}
          {compatible.map((c) => (
            <SelectItem
              key={c.id}
              value={c.id}
              disabled={Boolean(aiConnectionProblem(c))}
            >
              <ConnectionLabel connection={c} pluginProvider={pluginProviderFor(c)} label={t("loc.g06.select.reconnectLabel", { label: aiConnectionDisplayLabel(c) })} wrap />
            </SelectItem>
          ))}
          {(canUseDefault || value?.mode === "responsible_user") && (
            <SelectItem value="responsible_user" disabled={!canUseDefault}>
              <span className="flex size-5 shrink-0 items-center justify-center"><UserRound className="size-4" /></span>
              {t("loc.g06.select.responsibleUserDefault")}
              {!canUseDefault && ` · ${t("loc.g06.select.incompatibleShort")}`}
            </SelectItem>
          )}
          <SelectItem value="connect">
            <span className="flex size-5 shrink-0 items-center justify-center"><Plus className="size-4" /></span>
            {t("loc.g06.select.connectAccountEllipsis")}
          </SelectItem>
        </SelectContent>
      </Select>
      {!readOnly && onReconnect && !loading && !error && (
        <Button type="button" variant="outline" onClick={onReconnect}>{t("loc.g06.picker.reconnectAccount")}</Button>
      )}
      {error && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button type="button" variant="outline" onClick={onRetry}>
            {t("loc.g06.picker.retryConnections")}
          </Button>
        </div>
      )}
      {value?.mode === "responsible_user" && !personal && !loading && !error ? (
        <p role="alert" className="text-sm text-destructive">
          {t("loc.g06.select.noDefaultAccount")}{" "}
          {!readOnly && <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={onConnect}>{t("loc.g06.select.connectAccount")}</Button>}
          {!readOnly && " "}
          {readOnly ? t("loc.g06.select.connectOrChoose") : t("loc.g06.select.orChooseAnother")}
        </p>
      ) : unavailable ? (
        <p role="alert" className="text-sm text-destructive">
          {t("loc.g06.select.unavailableChooseAnother")}
        </p>
      ) : incompatible ? (
        <p role="alert" className="text-sm text-destructive">
          {t("loc.g06.select.incompatibleHarness")}
        </p>
      ) : selected && aiConnectionProblem(selected) ? (
        <p role="alert" className="text-sm text-destructive">
          {aiConnectionProblem(selected)}
        </p>
      ) : null}
    </div>
  );
}
