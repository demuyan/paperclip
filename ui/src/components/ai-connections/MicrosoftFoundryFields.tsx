import { useMutation } from "@tanstack/react-query";
import {
  microsoftFoundryConnectionConfigSchema,
  type MicrosoftFoundryAuthMode,
  type MicrosoftFoundryConnectionConfig,
  type MicrosoftFoundryDiscoveredModel,
  type MicrosoftFoundryPreflightResult,
} from "@paperclipai/shared";
import { describeError } from "@/api/errors";
import { microsoftFoundryApi } from "@/api/microsoft-foundry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

export interface MicrosoftFoundryFormState {
  projectEndpoint: string;
  authMode: MicrosoftFoundryAuthMode;
  tenantId: string;
  clientId: string;
  acrLoginServer: string;
  blobAccountUrl: string;
  blobContainer: string;
  aksResourceId: string;
  defaultModel: string;
}

export function initialMicrosoftFoundryFormState(
  existing?: MicrosoftFoundryConnectionConfig,
): MicrosoftFoundryFormState {
  return {
    projectEndpoint: existing?.projectEndpoint ?? "",
    authMode: existing?.authMode ?? "entra_service_principal",
    tenantId: existing?.tenantId ?? "",
    clientId: existing?.clientId ?? "",
    acrLoginServer: existing?.acrLoginServer ?? "",
    blobAccountUrl: existing?.blobAccountUrl ?? "",
    blobContainer: existing?.blobContainer ?? "",
    aksResourceId: existing?.aksResourceId ?? "",
    defaultModel: existing?.defaultModel ?? "",
  };
}

export function buildMicrosoftFoundryConfig(
  state: MicrosoftFoundryFormState,
): MicrosoftFoundryConnectionConfig {
  const opt = (value: string) => {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  };
  return microsoftFoundryConnectionConfigSchema.parse({
    projectEndpoint: state.projectEndpoint.trim(),
    authMode: state.authMode,
    ...(state.authMode === "entra_service_principal"
      ? {
          tenantId: opt(state.tenantId),
          clientId: opt(state.clientId),
        }
      : {}),
    ...(opt(state.acrLoginServer) ? { acrLoginServer: opt(state.acrLoginServer) } : {}),
    ...(opt(state.blobAccountUrl) ? { blobAccountUrl: opt(state.blobAccountUrl) } : {}),
    ...(opt(state.blobContainer) ? { blobContainer: opt(state.blobContainer) } : {}),
    ...(opt(state.aksResourceId) ? { aksResourceId: opt(state.aksResourceId) } : {}),
    ...(opt(state.defaultModel) ? { defaultModel: opt(state.defaultModel) } : {}),
  });
}

export function MicrosoftFoundryFields({
  companyId,
  state,
  credential,
  reconnect,
  disabled,
  onChange,
  onCredentialChange,
  onPreflightModels,
}: {
  companyId: string;
  state: MicrosoftFoundryFormState;
  credential: string;
  reconnect: boolean;
  disabled?: boolean;
  onChange: (next: MicrosoftFoundryFormState) => void;
  onCredentialChange: (value: string) => void;
  onPreflightModels?: (models: MicrosoftFoundryDiscoveredModel[]) => void;
}) {
  const preflight = useMutation<MicrosoftFoundryPreflightResult, Error>({
    mutationFn: () => {
      const config = buildMicrosoftFoundryConfig(state);
      return microsoftFoundryApi.preflight(companyId, {
        config,
        credential: credential.trim(),
      });
    },
    onSuccess: (result) => {
      if (result.models.length > 0) {
        onPreflightModels?.(result.models);
      }
    },
  });

  const canTest =
    Boolean(state.projectEndpoint.trim()) &&
    Boolean(credential.trim()) &&
    (state.authMode === "api_key" ||
      (Boolean(state.tenantId.trim()) && Boolean(state.clientId.trim())));

  const update = <K extends keyof MicrosoftFoundryFormState>(
    key: K,
    value: MicrosoftFoundryFormState[K],
  ) => {
    preflight.reset();
    onChange({ ...state, [key]: value });
  };

  return (
    <div className="space-y-4">
      <label className="block space-y-2 text-xs text-muted-foreground">
        {t("loc.g07.projectEndpoint")}
        <Input
          aria-label={t("loc.g07.projectEndpoint")}
          placeholder="https://<account>.services.ai.azure.com/api/projects/<project>"
          value={state.projectEndpoint}
          onChange={(e) => update("projectEndpoint", e.target.value)}
          disabled={reconnect || disabled}
        />
        <span className="block">
          {t("loc.g07.foundryUnifiedDescription")}
        </span>
      </label>

      <label className="block space-y-2 text-xs text-muted-foreground">
        {t("loc.g07.authentication")}
        <Select
          value={state.authMode}
          onValueChange={(value) =>
            update("authMode", value as MicrosoftFoundryAuthMode)
          }
          disabled={reconnect || disabled}
        >
          <SelectTrigger
            aria-label={t("loc.g07.foundryAuthentication")}
            className={cn("w-full", ANALYTICS_MASK_CLASS)}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className={ANALYTICS_MASK_CLASS}>
            <SelectItem value="entra_service_principal">
              {t("loc.g07.entraServicePrincipalRecommended")}
            </SelectItem>
            <SelectItem value="api_key">{t("loc.g07.apiKeyOption")}</SelectItem>
          </SelectContent>
        </Select>
      </label>

      {state.authMode === "entra_service_principal" ? (
        <>
          <label className="block space-y-2 text-xs text-muted-foreground">
            {t("loc.g07.tenantId")}
            <Input
              aria-label={t("loc.g07.tenantId")}
              placeholder="00000000-0000-0000-0000-000000000000"
              value={state.tenantId}
              onChange={(e) => update("tenantId", e.target.value)}
              disabled={disabled}
            />
          </label>
          <label className="block space-y-2 text-xs text-muted-foreground">
            {t("loc.g07.clientId")}
            <Input
              aria-label={t("loc.g07.clientId")}
              placeholder="00000000-0000-0000-0000-000000000000"
              value={state.clientId}
              onChange={(e) => update("clientId", e.target.value)}
              disabled={disabled}
            />
          </label>
          <label className="block space-y-2 text-xs text-muted-foreground">
            {t("loc.g07.clientSecret")}
            <Input
              aria-label={t("loc.g07.clientSecret")}
              type="password"
              autoComplete="new-password"
              value={credential}
              onChange={(e) => {
                preflight.reset();
                onCredentialChange(e.target.value);
              }}
              disabled={disabled}
            />
          </label>
        </>
      ) : (
        <label className="block space-y-2 text-xs text-muted-foreground">
          {t("loc.g07.apiKey")}
          <Input
            aria-label={t("loc.g07.apiKey")}
            type="password"
            autoComplete="new-password"
            value={credential}
            onChange={(e) => {
              preflight.reset();
              onCredentialChange(e.target.value);
            }}
            disabled={disabled}
          />
        </label>
      )}

      <label className="block space-y-2 text-xs text-muted-foreground">
        {t("loc.g07.defaultModelDeploymentOptional")}
        <Input
          aria-label={t("loc.g07.defaultModelDeployment")}
          placeholder="gpt-4.1-mini"
          value={state.defaultModel}
          onChange={(e) => update("defaultModel", e.target.value)}
          disabled={disabled}
        />
        <span className="block">
          {t("loc.g07.defaultModelDeploymentDescription")}
        </span>
      </label>

      <details className="rounded-lg border border-border bg-muted/30 p-3">
        <summary className="cursor-pointer text-xs font-medium text-foreground">
          {t("loc.g07.computeStorageOptional")}
        </summary>
        <div className="mt-3 space-y-3">
          <label className="block space-y-1.5 text-xs text-muted-foreground">
            {t("loc.g07.acrLoginServer")}
            <Input
              aria-label={t("loc.g07.acrLoginServer")}
              placeholder="myregistry.azurecr.io"
              value={state.acrLoginServer}
              onChange={(e) => update("acrLoginServer", e.target.value)}
              disabled={disabled}
            />
          </label>
          <label className="block space-y-1.5 text-xs text-muted-foreground">
            {t("loc.g07.blobStorageAccountUrl")}
            <Input
              aria-label={t("loc.g07.blobStorageAccountUrl")}
              placeholder="https://mystorage.blob.core.windows.net"
              value={state.blobAccountUrl}
              onChange={(e) => update("blobAccountUrl", e.target.value)}
              disabled={disabled}
            />
          </label>
          <label className="block space-y-1.5 text-xs text-muted-foreground">
            {t("loc.g07.blobContainer")}
            <Input
              aria-label={t("loc.g07.blobContainer")}
              placeholder="paperclip-sandboxes"
              value={state.blobContainer}
              onChange={(e) => update("blobContainer", e.target.value)}
              disabled={disabled}
            />
          </label>
          <label className="block space-y-1.5 text-xs text-muted-foreground">
            {t("loc.g07.byoAksResourceId")}
            <Input
              aria-label={t("loc.g07.byoAksResourceId")}
              placeholder="/subscriptions/.../resourceGroups/.../providers/Microsoft.ContainerService/managedClusters/..."
              value={state.aksResourceId}
              onChange={(e) => update("aksResourceId", e.target.value)}
              disabled={disabled}
            />
          </label>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canTest || preflight.isPending || disabled}
          onClick={() => preflight.mutate()}
        >
          {preflight.isPending ? t("loc.g07.testingConnection") : t("loc.g07.testConnection")}
        </Button>
        {preflight.isSuccess && (
          <p role="status" className="text-xs text-foreground">
            {t("loc.g07.connectedTo", {
              projectName: preflight.data.projectName,
              modelCount: preflight.data.models.length,
              modelLabel: preflight.data.models.length === 1 ? t("loc.g07.modelSingular") : t("loc.g07.modelPlural"),
              agentCount: preflight.data.agents.length,
              agentLabel: preflight.data.agents.length === 1 ? t("loc.g07.agentSingular") : t("loc.g07.agentPlural"),
            })}
          </p>
        )}
      </div>

      {preflight.isSuccess && preflight.data.warnings.length > 0 && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {preflight.data.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {preflight.error && (
        <p role="alert" className="text-xs text-destructive">
          {preflight.error.name === "ZodError"
            ? t("loc.g07.foundryValidationError")
            : describeError(preflight.error).body}
        </p>
      )}
    </div>
  );
}
