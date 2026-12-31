import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Network, Monitor, Sparkles } from "lucide-react";
import {
  aiConnectionCatalogSlug,
  aiProviderRoutingSchema,
  createAiConnectionSchema,
  type AiProvider,
  type AiProviderRouting,
  type AiConnectionBinding,
  type AiManagedConnectionSummary,
} from "@paperclipai/shared";
import { aiConnectionsApi } from "@/api/ai-connections";
import { aiConnectionsQueryOptions } from "@/lib/ai-connections-query";
import { queryKeys } from "@/lib/queryKeys";
import { agentsApi } from "@/api/agents";
import { describeError, errorCodes, errorDetail } from "@/api/errors";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { ConnectionChoiceList } from "@/features/connections/ConnectionChoiceList";
import { ConnectionAccessDefaults, connectionDefaultSummarySentence } from "@/features/connections/ConnectionSetupFlow";
import { AccountProviderTiles } from "../onboarding/ModelSourceTiles";
import { PluginTile } from "@/pages/apps/PluginMarketplace";
import { AppLogo } from "@/pages/apps/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AiConnectionCredentialStep } from "./AiConnectionCredentialStep";
import {
  buildMicrosoftFoundryConfig,
  initialMicrosoftFoundryFormState,
  MicrosoftFoundryFields,
  type MicrosoftFoundryFormState,
} from "./MicrosoftFoundryFields";
import { isHiddenFromProviderPicker } from "./managed-harness";
import { useAzureFoundryEnabled } from "@/hooks/useAzureFoundryEnabled";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const BOUNDLESS_API_KEYS_URL = "https://inference.boundless.network/settings/api-keys";
const BOUNDLESS_BILLING_URL = "https://inference.boundless.network/billing";

const BOUNDLESS_BILLING_HEADINGS: Record<string, string> = {
  boundless_key_budget_exhausted: "loc.g06.providerSetup.boundlessKeyBudgetExhausted",
  boundless_credits_exhausted: "loc.g06.providerSetup.boundlessCreditsExhausted",
  boundless_team_credits_empty: "loc.g06.providerSetup.boundlessTeamCreditsEmpty",
};

function BoundlessGuidanceLinks() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      <a
        href={BOUNDLESS_API_KEYS_URL}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
      >
        {t("loc.g06.providerSetup.openBoundlessApiKeys")}
      </a>
      <a
        href={BOUNDLESS_BILLING_URL}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
      >
        {t("loc.g06.providerSetup.openBoundlessBilling")}
      </a>
    </div>
  );
}

function AiProviderSaveFeedback({
  error,
  provider,
}: {
  error: unknown;
  provider: ProviderChoice | undefined;
}) {
  if (error instanceof Error && error.name === "ZodError") {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("loc.g06.providerSetup.checkUrlFields")}
      </p>
    );
  }

  const codes = errorCodes(error);
  const reason = errorDetail(error, "reason");
  const isBoundless = provider === "boundless";
  const body = describeError(error).body;

  if (codes.includes("ai_connection_billing_required")) {
    if (isBoundless) {
      const heading = t(
        (reason && BOUNDLESS_BILLING_HEADINGS[reason]) ??
          BOUNDLESS_BILLING_HEADINGS.boundless_team_credits_empty,
      );
      return (
        <div role="alert" className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
          <p className="text-sm font-medium text-foreground">{heading}</p>
          <p className="text-xs text-muted-foreground">{body}</p>
          <BoundlessGuidanceLinks />
        </div>
      );
    }

    return (
      <div role="alert" className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5">
        <p className="text-sm font-medium text-foreground">{t("loc.g06.providerSetup.noAvailableCredit")}</p>
        <p className="text-xs text-muted-foreground">{body}</p>
      </div>
    );
  }

  if (isBoundless && codes.includes("ai_connection_api_key_rejected")) {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">
          {body}
        </p>
        <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
          <p className="text-xs font-medium text-foreground">{t("loc.g06.providerSetup.boundlessTeamKeyTitle")}</p>
          <p className="text-xs text-muted-foreground">
            {t("loc.g06.providerSetup.boundlessTeamKeyBody")}
          </p>
          <BoundlessGuidanceLinks />
        </div>
      </div>
    );
  }

  return (
    <p role="alert" className="text-sm text-destructive">
      {body}
    </p>
  );
}

const providers = [
  {
    id: "openai",
    name: "OpenAI",
    get description() { return t("loc.g06.providerSetup.providerOpenaiDescription"); },
  },
  {
    id: "anthropic",
    name: "Anthropic",
    get description() { return t("loc.g06.providerSetup.providerAnthropicDescription"); },
  },
  { id: "google", name: "Antigravity", get description() { return t("loc.g06.providerSetup.providerGoogleDescription"); } },
  { id: "xai", name: "xAI", get description() { return t("loc.g06.providerSetup.providerXaiDescription"); } },
  {
    id: "openrouter",
    name: "OpenRouter",
    get description() { return t("loc.g06.providerSetup.providerOpenrouterDescription"); },
    advanced: true,
  },
  {
    id: "youcom-inference",
    name: "You.com Inference Router",
    get description() { return t("loc.g06.providerSetup.providerYoucomDescription"); },
    advanced: true,
  },
  {
    id: "boundless",
    name: "Boundless",
    get description() { return t("loc.g06.providerSetup.providerBoundlessDescription"); },
    advanced: true,
  },
  {
    id: "bedrock",
    name: "Amazon Bedrock",
    get description() { return t("loc.g06.providerSetup.providerBedrockDescription"); },
    advanced: true,
  },
  {
    id: "microsoft-foundry",
    name: "Microsoft Foundry",
    get description() { return t("loc.g06.providerSetup.providerMicrosoftFoundryDescription"); },
    advanced: true,
  },
  {
    id: "gateway",
    get name() { return t("loc.g06.providerSetup.providerCustomGatewayName"); },
    description: t("loc.g06.providerSetup.providerGatewayDescription"),
    advanced: true,
  },
  {
    id: "local",
    get name() { return t("loc.g06.providerSetup.providerLocalEndpointName"); },
    description: t("loc.g06.providerSetup.providerLocalDescription"),
    advanced: true,
  },
] as const;
type ProviderChoice = (typeof providers)[number]["id"] | "github";

export function AiProviderSetup({
  companyId,
  agentId,
  initialAgentIds,
  environmentId,
  initialProvider,
  initialProtocol,
  initialPluginKey,
  providerLabel,
  allowYouCom = true,
  advancedOnly = false,
  providerGrid = false,
  hideCancel = false,
  hideProviderHeading = false,
  submitLabel,
  reconnect,
  onCancel,
  onComplete,
}: {
  companyId: string;
  agentId?: string;
  initialAgentIds?: string[];
  environmentId?: string;
  initialProvider?: ProviderChoice;
  initialProtocol?: AiProviderRouting["protocol"];
  initialPluginKey?: string;
  providerLabel?: string;
  allowYouCom?: boolean;
  advancedOnly?: boolean;
  providerGrid?: boolean;
  hideCancel?: boolean;
  hideProviderHeading?: boolean;
  submitLabel?: string;
  reconnect?: AiManagedConnectionSummary;
  onCancel: () => void;
  onComplete: (
    binding: Exclude<AiConnectionBinding, { mode: "responsible_user" }>,
  ) => void;
}) {
  const [pluginKey, setPluginKey] = useState<string | undefined>(
    reconnect?.routing?.kind === "plugin" ? reconnect.routing.pluginKey : initialPluginKey,
  );
  const [provider, setProvider] = useState<ProviderChoice | undefined>(
    reconnect
      ? reconnect.routing?.kind === "gateway" ||
        reconnect.routing?.kind === "local" ||
        reconnect.routing?.kind === "bedrock" ||
        reconnect.routing?.kind === "youcom-inference" ||
        reconnect.routing?.kind === "boundless" ||
        reconnect.routing?.kind === "microsoft-foundry"
        ? reconnect.routing.kind
        : reconnect.routing?.kind === "plugin"
          ? undefined
          : reconnect.provider
      : initialProvider,
  );
  const [step, setStep] = useState(
    reconnect || initialProvider || initialPluginKey ? "connect" : "provider",
  );
  const [ownershipChoice, setOwnership] = useState<"personal" | "shared">();
  const [allAgentsChoice, setAllAgents] = useState<boolean>();
  const [agentIds, setAgentIds] = useState(
    new Set(initialAgentIds?.length ? initialAgentIds : agentId ? [agentId] : []),
  );
  const [protocol, setProtocol] = useState<AiProviderRouting["protocol"]>(
    reconnect?.routing?.protocol ?? initialProtocol ?? "responses",
  );
  const [auth, setAuth] = useState<AiProviderRouting["auth"]>(
    reconnect?.routing?.auth ?? "bearer",
  );
  const [baseUrl, setBaseUrl] = useState(reconnect?.routing?.baseUrl ?? "");
  const [region, setRegion] = useState(
    reconnect?.routing?.region ?? (initialProvider === "boundless" ? "us" : "us-east-1"),
  );
  const [models, setModels] = useState(
    reconnect?.routing?.models.map((m) => m.id).join(", ") ?? "",
  );
  const [foundryState, setFoundryState] = useState<MicrosoftFoundryFormState>(() =>
    initialMicrosoftFoundryFormState(reconnect?.routing?.foundry),
  );
  const [apiKey, setApiKey] = useState("");
  const client = useQueryClient();
  const azureFoundry = useAzureFoundryEnabled();
  const accounts = useQuery(aiConnectionsQueryOptions(companyId, { agentId }));
  const accountsView = useQueryView(accounts);
  const canManageConnections = accounts.data?.canManageConnections ?? false;
  const hasPreselectedAgents = Boolean(agentId || initialAgentIds?.length);
  const ownership = reconnect?.ownership ?? ownershipChoice ?? (!agentId && canManageConnections ? "shared" : "personal");
  const allAgents = allAgentsChoice ?? (!hasPreselectedAgents && canManageConnections);
  const agents = useQuery({
    queryKey: ["agents", companyId, "provider-access"],
    queryFn: () => agentsApi.list(companyId),
  });
  const agentsView = useQueryView(agents);
  const pluginProviders = accounts.data?.pluginProviders ?? [];
  const selectedPlugin = pluginKey ? pluginProviders.find((p) => p.pluginKey === pluginKey) : undefined;
  const isPluginProvider = Boolean(pluginKey);
  const label = providerLabel ?? selectedPlugin?.name ?? providers.find((p) => p.id === provider)?.name ?? (provider === "github" ? "GitHub Copilot" : t("loc.g06.providerSetup.providerFallback"));
  const youCom = provider === "youcom-inference";
  const isMicrosoftFoundry = provider === "microsoft-foundry";
  const advanced = reconnect
    ? Boolean(reconnect.routing)
    : isPluginProvider ||
      youCom ||
      isMicrosoftFoundry ||
      ["openrouter", "boundless", "bedrock", "gateway", "local"].includes(
        provider ?? "",
      );
  const effectiveProtocol = selectedPlugin?.protocol ?? (reconnect?.routing?.kind === "plugin" ? reconnect.routing.protocol : protocol);
  const nativeProvider: AiProvider =
    isPluginProvider
      ? effectiveProtocol === "messages"
        ? "anthropic"
        : "openai"
      : provider === "bedrock"
        ? "anthropic"
        : youCom || provider === "boundless" || isMicrosoftFoundry
          ? "openai"
          : provider === "gateway" || provider === "local"
            ? protocol === "messages"
              ? "anthropic"
              : "openai"
            : (provider ?? "openai");
  const name =
    reconnect?.name ??
    `${ownership === "personal" ? t("loc.g06.providerSetup.connectionNameMy") : t("loc.g06.providerSetup.connectionNameCompany")} ${
      provider === "gateway" && baseUrl
        ? (() => {
            try {
              return new URL(baseUrl).hostname;
            } catch {
              return label;
            }
          })()
        : label
    }`;
  const complete = (result: {
    connectionId: string;
    grantId: string;
    method?: "api_key" | "subscription";
  }) => {
    void client.invalidateQueries({ queryKey: queryKeys.aiConnections.all(companyId) });
    void client.invalidateQueries({ queryKey: ["tools"] });
    onComplete({
      provider: nativeProvider,
      method: result.method ?? "api_key",
      mode: ownership === "shared" ? "shared" : "delegated",
      ...result,
    });
  };
  const save = useMutation({
    mutationFn: () => {
      const explicitModels = models
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .map((id) => ({ id }));
      const parsedModels =
        isMicrosoftFoundry && explicitModels.length === 0 && foundryState.defaultModel.trim()
          ? [{ id: foundryState.defaultModel.trim() }]
          : explicitModels;
      const routing = isPluginProvider
        ? aiProviderRoutingSchema.parse({
            kind: "plugin",
            pluginKey,
            protocol: effectiveProtocol,
            auth: "bearer",
            ...(selectedPlugin?.harnesses ? { harnesses: selectedPlugin.harnesses } : reconnect?.routing?.harnesses ? { harnesses: reconnect.routing.harnesses } : {}),
            models: (selectedPlugin?.models ?? reconnect?.routing?.models ?? []).map((m) => ({
              id: m.id,
              ...(m.label ? { label: m.label } : {}),
            })),
          })
        : isMicrosoftFoundry
          ? aiProviderRoutingSchema.parse({
              kind: "microsoft-foundry",
              protocol: "responses",
              auth: "bearer",
              foundry: buildMicrosoftFoundryConfig(foundryState),
              models: parsedModels,
            })
          : reconnect?.routing ??
            aiProviderRoutingSchema.parse({
              kind: provider,
              protocol: provider === "bedrock" ? "bedrock" : youCom || provider === "boundless" ? "chat" : protocol,
              auth: provider === "openrouter" || youCom || provider === "boundless" ? "bearer" : auth,
              ...(provider === "bedrock"
                ? { region }
                : provider === "boundless"
                  ? { region: region === "eu" ? "eu" : "us" }
                  : provider === "gateway" || provider === "local"
                    ? { baseUrl }
                    : {}),
              models: parsedModels,
            });
      return aiConnectionsApi.create(
        companyId,
        createAiConnectionSchema.parse({
          provider: nativeProvider,
          method: "api_key",
          name,
          ownership,
          allAgents,
          agentIds: [...agentIds],
          connectionId: reconnect?.id,
          routing,
          ...(!isPluginProvider && auth !== "none" ? { apiKey } : {}),
        }),
      );
    },
    onSuccess: complete,
    onSettled: () => {
      setApiKey("");
    },
  });
  function selectProvider(id: string) {
    if (id.startsWith("plugin:")) {
      const nextPluginKey = id.slice("plugin:".length);
      const nextPlugin = pluginProviders.find((p) => p.pluginKey === nextPluginKey);
      setPluginKey(nextPluginKey);
      setProvider(undefined);
      if (nextPlugin) setProtocol(nextPlugin.protocol);
    } else {
      setPluginKey(undefined);
      setProvider(id as ProviderChoice);
      if (id === "boundless") setRegion("us");
      else if (id === "bedrock") setRegion("us-east-1");
      else if (id === "microsoft-foundry") setFoundryState(initialMicrosoftFoundryFormState());
    }
    setStep("connect");
    setApiKey("");
    setAuth("bearer");
    save.reset();
  }
  function choices(advancedFilter?: boolean) {
    const pluginOptions = advancedFilter === true
      ? []
      : pluginProviders
          .filter((p) => p.available && !isHiddenFromProviderPicker(p))
          .map((p) => ({
            id: `plugin:${p.pluginKey}`,
            name: p.name,
            description: p.description,
            icon: p.logoUrl ? (
              <AppLogo
                name={p.name}
                brandKey={p.slug}
                logoUrl={p.logoUrl}
                darkLogoUrl={p.darkLogoUrl}
              />
            ) : (
              <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
                <Sparkles className="size-5" />
              </span>
            ),
          }));
    const options = [
      ...pluginOptions,
      ...providers
        .filter(p => (allowYouCom || p.id !== "youcom-inference") && (azureFoundry.enabled || p.id !== "microsoft-foundry"))
        .filter(p => advancedFilter === undefined || ("advanced" in p) === advancedFilter)
        .map(p => ({
          ...p,
          icon: p.id === "gateway" || p.id === "local" ? (
            <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
              {p.id === "gateway" ? <Network className="size-5" /> : <Monitor className="size-5" />}
            </span>
          ) : <AppLogo name={p.name} brandKey={aiConnectionCatalogSlug(p.id)} />,
        })),
    ];
    if (providerGrid) return (
      <div role="list" aria-label={t("loc.g06.providerSetup.modelProviders")} className="grid gap-2 sm:grid-cols-2">
        {options.map(p => <PluginTile key={p.id} slug={p.id} name={p.name}
          description={p.description} brandKey={p.id} icon={p.icon}
          state="available" statusLabel="" action={null} onOpen={() => selectProvider(p.id)} />)}
      </div>
    );
    return <ConnectionChoiceList choices={options} onSelect={selectProvider} />;
  }
  const modelSettings = (
    <label className="block space-y-2 text-xs text-muted-foreground">
      {t("loc.g06.providerSetup.modelIdsCommaSeparated")}
      <Input
        aria-label={t("loc.g06.providerSetup.modelIds")}
        value={models}
        onChange={(e) => setModels(e.target.value)}
        disabled={Boolean(reconnect)}
      />
      <span className="block">
        {t("loc.g06.providerSetup.modelIdsHelp")}
      </span>
    </label>
  );
  const accessDefaults = !reconnect ? (
    <ConnectionAccessDefaults
      flat={providerGrid}
      companyId={companyId}
      extra={advanced && !isPluginProvider && !youCom ? modelSettings : undefined}
      agents={agents.data ?? []}
      sentence={connectionDefaultSummarySentence({ grantKind: ownership === "shared" ? "organization" : "user", authKind: isPluginProvider || auth === "none" ? "none" : "api_key", installChoice: allAgents ? "all" : "specific", installCount: agentIds.size })}
      capabilities={{ canCreateOrganizationGrant: canManageConnections, canSetCompanyInstall: canManageConnections }}
      authKind={isPluginProvider || auth === "none" ? "none" : "api_key"}
      grantKind={ownership === "shared" ? "organization" : "user"}
      grantKinds={["user", "organization"]}
      setGrantKind={kind => setOwnership(kind === "organization" ? "shared" : "personal")}
      installChoice={allAgents ? "all" : "specific"}
      setInstallChoice={choice => setAllAgents(choice === "all")}
      installAgentIds={agentIds}
      setInstallAgentIds={setAgentIds}
      disabled={save.isPending}
      notice={!canManageConnections ? [t("loc.g06.providerSetup.managerOnlyShareNotice")] : undefined}
    />
  ) : undefined;
  const cancel = () => reconnect || initialProvider || initialPluginKey ? onCancel() : setStep("provider");
  if (!reconnect && (accounts.isPending || accountsView.kind === "reconnecting")) return <p role="status">{t("loc.g06.providerSetup.loadingPermissions")}</p>;
  if (!reconnect && accountsView.kind === "error") return <QueryErrorState error={accounts.error} action={t("loc.g06.providerSetup.loadPermissionsAction")} onRetry={accountsView.retry} retrying={accountsView.isFetching} />;
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6" onSubmit={(event) => event.stopPropagation()}>
      {!(hideProviderHeading && (providerGrid || step === "provider")) && (
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">
            {step === "provider"
              ? t("loc.g06.providerSetup.connectProvider")
              : reconnect
                ? t("loc.g06.providerSetup.reconnectProvider", { provider: label })
                : t("loc.g06.providerSetup.connectProviderNamed", { provider: label })}
          </h2>
        </div>
      )}
      {agentsView.kind === "error" && <QueryErrorState size="inline" error={agents.error} action={t("loc.g06.pool.loadAgents")} onRetry={agentsView.retry} retrying={agentsView.isFetching} />}
      {step === "provider" ? (
        <>
          {providerGrid ? choices(advancedOnly || undefined) : advancedOnly ? choices(true) : <>
          {choices(false)}
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground">
              {t("loc.g06.providerSetup.advancedProviders")}
            </summary>
            <div className="pt-4">{choices(true)}</div>
          </details>
          </>}
          {!hideCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t("loc.g06.pool.cancel")}
            </Button>
          )}
        </>
      ) : isMicrosoftFoundry && !reconnect && !azureFoundry.enabled ? (
        <div className="space-y-3">
          <p role="status" className="text-sm text-muted-foreground">
            {!azureFoundry.loaded
              ? t("loc.g06.providerSetup.loadingConnectionSettings")
              : t("loc.g06.providerSetup.foundryUnavailable")}
          </p>
          {!hideCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t("loc.g06.pool.cancel")}
            </Button>
          )}
        </div>
      ) : !advanced ? (
        <AiConnectionCredentialStep
          providerDialog={providerGrid}
          onOtherModels={providerGrid ? cancel : undefined}
          companyId={companyId}
          provider={nativeProvider}
          connectionId={reconnect?.id}
          initialMethod={reconnect?.method}
          fixedMethod={Boolean(reconnect)}
          name={name}
          hideName
          ownership={ownership}
          allAgents={allAgents}
          agentIds={[...agentIds]}
          environmentId={environmentId}
          onCancel={cancel}
          defaults={accessDefaults}
          disabled={!reconnect && ownership === "shared" && !allAgents && agentIds.size === 0}
          onComplete={complete}
        />
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          {providerGrid && (provider || isPluginProvider) && (
            <AccountProviderTiles
              source={{
                id: isPluginProvider ? `plugin:${pluginKey}` : provider!,
                label,
                icon: isPluginProvider ? (
                  selectedPlugin?.logoUrl ? (
                    <AppLogo
                      name={selectedPlugin.name}
                      brandKey={selectedPlugin.slug}
                      logoUrl={selectedPlugin.logoUrl}
                      darkLogoUrl={selectedPlugin.darkLogoUrl}
                    />
                  ) : (
                    <Sparkles />
                  )
                ) : provider === "gateway" ? (
                  <Network />
                ) : provider === "local" ? (
                  <Monitor />
                ) : (
                  <AppLogo name={label} brandKey={aiConnectionCatalogSlug(provider!)} />
                ),
              }}
              mode={isPluginProvider || provider === "gateway" || provider === "local" ? "advanced" : "api"}
              onOtherModels={cancel}
            />
          )}
          {isPluginProvider && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/30 p-4 text-sm">
              <p className="text-muted-foreground">
                {selectedPlugin?.description || t("loc.g06.providerSetup.pluginCredentialsFallback")}
              </p>
              {selectedPlugin && !selectedPlugin.available && (
                <p role="alert" className="text-destructive">
                  {selectedPlugin.reason || t("loc.g06.providerSetup.providerUnavailable")}
                </p>
              )}
              {(selectedPlugin?.models ?? reconnect?.routing?.models ?? []).length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">{t("loc.g06.providerSetup.availableModels")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedPlugin?.models ?? reconnect?.routing?.models ?? []).map((model) => (
                      <span key={model.id} className="rounded-md border border-border bg-background px-2 py-0.5 text-xs">
                        {model.label || model.id}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {(provider === "gateway" || provider === "local") && (
            <>
              <label className="block space-y-2 text-xs text-muted-foreground">
                {t("loc.g06.providerSetup.providerUrl")}
                <Input
                  aria-label={t("loc.g06.providerSetup.providerUrl")}
                  placeholder={
                    provider === "local"
                      ? "http://localhost:11434/v1"
                      : "https://gateway.example.com/v1"
                  }
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  disabled={Boolean(reconnect)}
                />
              </label>
              <label className="block space-y-2 text-xs text-muted-foreground">
                {t("loc.g06.providerSetup.apiFormat")}
                <Select
                  value={protocol}
                  onValueChange={(v) => {
                    setProtocol(v as typeof protocol);
                    if (v !== "messages" && auth === "api_key")
                      setAuth("bearer");
                  }}
                  disabled={Boolean(reconnect) || Boolean(initialProtocol)}
                >
                  <SelectTrigger aria-label={t("loc.g06.providerSetup.apiFormat")} className={cn("w-full", ANALYTICS_MASK_CLASS)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={ANALYTICS_MASK_CLASS}>
                    <SelectItem value="responses">
                      OpenAI Responses · Codex
                    </SelectItem>
                    <SelectItem value="messages">
                      Anthropic Messages · Claude
                    </SelectItem>
                    <SelectItem value="chat">
                      Chat Completions · OpenCode, Hermes
                    </SelectItem>
                  </SelectContent>
                </Select>
              </label>
            </>
          )}
          {provider === "bedrock" && (
            <label className="block space-y-2 text-xs text-muted-foreground">
              {t("loc.g06.providerSetup.awsRegion")}
              <Input
                aria-label={t("loc.g06.providerSetup.awsRegion")}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                disabled={Boolean(reconnect)}
              />
            </label>
          )}
          {youCom && (
            <p className="text-xs text-muted-foreground">
              {t("loc.g06.providerSetup.getApiKeyAt")} <a className="underline" href="https://you.com/platform" target="_blank" rel="noreferrer">you.com/platform</a>.
              {" "}{t("loc.g06.providerSetup.reconnectToRefresh")}
            </p>
          )}
          {provider === "boundless" && (
            <label className="block space-y-2 text-xs text-muted-foreground">
              {t("loc.g06.providerSetup.region")}
              <Select
                value={region === "eu" ? "eu" : "us"}
                onValueChange={(v) => setRegion(v)}
                disabled={Boolean(reconnect)}
              >
                <SelectTrigger aria-label={t("loc.g06.providerSetup.region")} className={cn("w-full", ANALYTICS_MASK_CLASS)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={ANALYTICS_MASK_CLASS}>
                  <SelectItem value="us">
                    {t("loc.g06.providerSetup.regionUs")}
                  </SelectItem>
                  <SelectItem value="eu">
                    {t("loc.g06.providerSetup.regionEu")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>
          )}
          {isMicrosoftFoundry && (
            <MicrosoftFoundryFields
              companyId={companyId}
              state={foundryState}
              credential={apiKey}
              reconnect={Boolean(reconnect)}
              disabled={save.isPending}
              onChange={setFoundryState}
              onCredentialChange={setApiKey}
              onPreflightModels={(discovered) => {
                if (discovered.length > 0) {
                  setModels(discovered.map((m) => m.id).join(", "));
                }
              }}
            />
          )}
          {!isPluginProvider && !isMicrosoftFoundry && provider !== "openrouter" && provider !== "boundless" && !youCom && (
            <label className="block space-y-2 text-xs text-muted-foreground">
              {t("loc.g06.providerSetup.authentication")}
              <Select
                value={auth}
                onValueChange={(v) => setAuth(v as typeof auth)}
                disabled={Boolean(reconnect)}
              >
                <SelectTrigger aria-label={t("loc.g06.providerSetup.authentication")} className={cn("w-full", ANALYTICS_MASK_CLASS)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={ANALYTICS_MASK_CLASS}>
                  <SelectItem value="bearer">
                    {provider === "bedrock"
                      ? t("loc.g06.providerSetup.bedrockApiKey")
                      : t("loc.g06.providerSetup.bearerToken")}
                  </SelectItem>
                  {provider !== "bedrock" && (
                    <>
                      {protocol === "messages" && (
                        <SelectItem value="api_key">
                          {t("loc.g06.providerSetup.apiKeyXApiKey")}
                        </SelectItem>
                      )}
                      <SelectItem value="none">{t("loc.g06.providerSetup.noAuthentication")}</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </label>
          )}
          {
            !isPluginProvider && !isMicrosoftFoundry && auth !== "none" && (
              <label className="block space-y-2 text-xs text-muted-foreground">
                {t("loc.g06.providerSetup.apiKey")}
                <Input
                  aria-label={t("loc.g06.providerSetup.apiKey")}
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </label>
            )
          }
          {reconnect && !isPluginProvider && !youCom && <details><summary className="cursor-pointer text-sm text-muted-foreground">{t("loc.g06.providerSetup.modelSettings")}</summary>{modelSettings}</details>}
          <p className="text-xs text-muted-foreground">
            {t("loc.g06.providerSetup.testAfterConnect")}
          </p>
          {save.error && (
            <AiProviderSaveFeedback error={save.error} provider={provider} />
          )}
          {accessDefaults}
          <div className={cn("flex items-center gap-3", providerGrid ? "justify-end" : "justify-between")}>
            {!providerGrid && <Button
              type="button"
              variant="ghost"
              onClick={cancel}
              disabled={save.isPending}
            >
              {t("loc.g06.pool.back")}
            </Button>}
            <Button
              type="submit"
              disabled={
                save.isPending || accounts.isPending || accountsView.kind === "reconnecting" || accountsView.kind === "error" ||
                (!reconnect && ownership === "shared" && !allAgents && agentIds.size === 0) ||
                (isPluginProvider
                  ? Boolean(selectedPlugin && !selectedPlugin.available)
                  : isMicrosoftFoundry
                    ? !foundryState.projectEndpoint.trim() ||
                      !apiKey.trim() ||
                      (foundryState.authMode === "entra_service_principal" &&
                        (!foundryState.tenantId.trim() ||
                          !foundryState.clientId.trim()))
                    : auth !== "none" && !apiKey.trim())
              }
            >
              {save.isPending
                ? submitLabel ? t("loc.g06.pool.saving") : t("loc.g06.providerSetup.connecting")
                : reconnect
                  ? t("loc.g06.providerSetup.reconnect")
                  : submitLabel ?? t("loc.g06.providerSetup.connect")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
