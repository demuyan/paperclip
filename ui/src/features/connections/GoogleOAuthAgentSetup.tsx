import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import {
  GOOGLE_WORKSPACE_CLOSED_BETA_SLUG,
  GOOGLE_WORKSPACE_SERVICE_GROUPS,
  googleWorkspaceApisForSelection,
  googleWorkspaceSelectedScopes,
  type AgentSetupOAuthClientResult,
  type AgentSetupProgressHandoff,
  type AppDefinition,
  type ConnectionMethodDef,
  type GoogleWorkspaceServiceSelection,
} from "@paperclipai/shared";
import { agentSetupProgressApi } from "@/api/agentSetupProgress";
import { AgentSetupPrompt } from "@/components/AgentSetupPrompt";
import {
  AgentSetupProgressPanel,
  agentSetupProgressInstructions,
  useAgentSetupProgress,
  type AgentSetupProgressClient,
  type AgentSetupStep,
} from "@/components/AgentSetupProgress";
import { InlineBanner } from "@/components/InlineBanner";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { GoogleWorkspaceServiceFields } from "./GoogleWorkspaceServices";
import { t } from "@/i18n";

/** Suggested checklist steps for the external setup agent; it may adjust them as it works. */
export const GOOGLE_OAUTH_AGENT_SETUP_STEPS: AgentSetupStep[] = [
  { key: "check-project", get title() { return t("loc.g55.googleStepCheckProject"); } },
  { key: "enable-apis", get title() { return t("loc.g55.googleStepEnableApis"); } },
  { key: "consent-screen", get title() { return t("loc.g55.googleStepConsentScreen"); } },
  { key: "create-client", get title() { return t("loc.g55.googleStepCreateClient"); } },
  { key: "send-credentials", get title() { return t("loc.g55.googleStepSendCredentials"); } },
];

export interface GoogleOAuthAgentSetupPromptInput {
  entry: Pick<AppDefinition, "name" | "docsUrl" | "setupPrerequisite"> & { slug?: AppDefinition["slug"] };
  method: Pick<ConnectionMethodDef, "capabilityProfile" | "guidanceMd" | "consoleLinks" | "defaults">;
  callbackUrl: string | null;
  /** Optional Google Workspace service toggles; narrows APIs and scopes to selected services. */
  workspaceServices?: GoogleWorkspaceServiceSelection;
  /** Live setup checklist handoff; when present, embeds progress reporting and direct credential delivery. */
  handoff?: AgentSetupProgressHandoff | null;
}

/**
 * Builds the copy-and-paste prompt handed to a user's external coding agent
 * (Claude Code, Codex, ChatGPT, etc.) when setting up a customer-owned Google
 * OAuth 2.0 client for a Google Workspace connector.
 */
export function buildGoogleOAuthAgentSetupPrompt({
  entry,
  method,
  callbackUrl,
  workspaceServices,
  handoff = null,
}: GoogleOAuthAgentSetupPromptInput): string {
  const isClosedBeta = entry.slug === GOOGLE_WORKSPACE_CLOSED_BETA_SLUG;
  const defaultAppName = isClosedBeta ? "Paperclip Beta" : "Paperclip";
  const capabilityLabel = method.capabilityProfile?.label;
  const registerUrl = method.consoleLinks?.register ?? "https://console.cloud.google.com/auth/clients";
  const docsUrl = method.consoleLinks?.docs ?? entry.docsUrl ?? null;
  const hasWorkspaceSelection = workspaceServices !== undefined;
  const scopes = hasWorkspaceSelection
    ? googleWorkspaceSelectedScopes(workspaceServices)
    : (method.defaults?.scopesHint ?? []);
  const selectedApis = hasWorkspaceSelection
    ? googleWorkspaceApisForSelection(workspaceServices)
    : [];
  const selectedServiceSummary = hasWorkspaceSelection
    ? GOOGLE_WORKSPACE_SERVICE_GROUPS.flatMap((group) => {
        const level = workspaceServices[group.id];
        if (!level) return [];
        return [`${group.name} (${level === "write" ? "Read & write" : "Read only"})`];
      })
    : [];
  const redirectDisplay = callbackUrl ?? "<Paperclip callback URL from Advanced>";
  const progressInstructions = handoff
    ? agentSetupProgressInstructions(handoff, GOOGLE_OAUTH_AGENT_SETUP_STEPS)
    : null;

  const lines: string[] = [
    `Set up a Google Cloud OAuth 2.0 Web application client so my Paperclip server can connect to ${entry.name}${!hasWorkspaceSelection && capabilityLabel ? ` (${capabilityLabel})` : ""}.`,
    "",
    "How to work with me:",
    "- Assume I am a non-technical user — I do not know about OAuth, credentials, or Google Cloud. Guide me gently in plain, jargon-free language.",
    "- It is very important that you USE YOUR BROWSER (your built-in browser, Playwright, Chrome/CDP, etc.) to do the entire setup in Google Cloud Console for me. Do not install `gcloud` CLI or other command-line tools — just use your browser directly. (If `gcloud` is already installed and signed in, you may optionally use it for API enablement, but never ask to install it.)",
    "- I should not have to touch my keyboard, paste scopes, or drive Google Cloud Console myself. It is your responsibility as the agent to drive this entire process yourself — aim to have me only sign in to Google (or approve 2FA) in your browser if needed, and nothing else.",
    `- Pick all good defaults and settings yourself (project, app name, OAuth client name, scopes, consent screen settings, etc.) so I do not have to think about or decide on anything optional. Name the project, app, and OAuth client "${defaultAppName}".`,
    "- Always end every turn by telling me the exact one next step I need to do to help you (for example, signing in to Google in the browser window you opened). Never dump raw technical status or a long checklist of manual Google Cloud Console instructions for me to follow.",
    "- Only ask me to click through Google Cloud Console myself if you genuinely have no browser tool available — and even then, explain it carefully and plainly, one small step at a time.",
    ...(isClosedBeta
      ? ["- When setup is finished, remind me that this manual setup is just for the Paperclip Beta and that the live version will be much easier."]
      : []),
    ...(progressInstructions ? ["", progressInstructions] : []),
    "",
    "Details:",
    `- App: ${entry.name}`,
    ...(selectedServiceSummary.length > 0
      ? [`- Selected services: ${selectedServiceSummary.join(", ")}`]
      : capabilityLabel
        ? [`- Access level: ${capabilityLabel}`]
        : []),
    ...(selectedApis.length > 0 ? [`- Google Cloud APIs to enable: ${selectedApis.join(", ")}`] : []),
    `- Authorized redirect URI (Paperclip callback URL): ${redirectDisplay}`,
    `- Google Cloud OAuth clients page: ${registerUrl}`,
    ...(docsUrl ? [`- Reference docs: ${docsUrl}`] : []),
    ...(!hasWorkspaceSelection && method.guidanceMd ? [`- Connector requirements: ${method.guidanceMd}`] : []),
    ...(entry.setupPrerequisite
      ? [`- Prerequisite: ${entry.setupPrerequisite.title} — ${entry.setupPrerequisite.description}`]
      : []),
  ];

  if (scopes.length > 0) {
    lines.push("", "Required OAuth scopes:");
    for (const scope of scopes) {
      lines.push(`- ${scope}`);
    }
  }

  const enableApisInstruction = selectedApis.length > 0
    ? ` (${selectedApis.join(", ")})`
    : method.guidanceMd
      ? ` (${method.guidanceMd})`
      : ` for ${entry.name}`;

  const deliveryStep = handoff?.urls.oauthClient
    ? [
        "5. Send the Web OAuth 2.0 Client ID and Client secret directly to Paperclip (never put the Client secret in the finish summary):",
        `   curl -sS -X POST ${handoff.urls.oauthClient} -H "Authorization: Bearer ${handoff.token}" -H "Content-Type: application/json" -d '{"clientId":"<CLIENT_ID>","clientSecret":"<CLIENT_SECRET>"}'`,
        "   Then mark send-credentials done and call finish with a short non-secret summary so I can click Continue to sign in.",
      ].join("\n")
    : "5. Give me the Client ID and Client secret so I can paste them into Paperclip under Advanced and click Continue to sign in.";

  lines.push(
    "",
    "Steps:",
    `1. Open Google Cloud Console (https://console.cloud.google.com/) in your browser. If I need to sign in to Google, ask me gently to sign in there and wait for me. Once signed in, create a dedicated Google Cloud project named "${defaultAppName}" (or reuse an existing Paperclip project) — never modify an unrelated existing project without my explicit confirmation first.`,
    `2. In your browser in Google Cloud Console, enable the required Google APIs in that project${enableApisInstruction}.`,
    `3. In your browser in Google Cloud Console, configure the Google Auth Platform / OAuth consent screen for that project (named "${defaultAppName}"), add all OAuth scopes listed above, and add my Google account as a test user if the app is in Testing mode. Do not ask me to paste scopes myself.`,
    `4. In your browser, open ${registerUrl} and create (or reuse) a Web application OAuth 2.0 client named "${defaultAppName}" with this exact Authorized redirect URI: ${redirectDisplay} (enable "Use this client for an AI-powered agent" if shown). Retrieve the Client ID and Client secret yourself.`,
    deliveryStep,
  );

  return lines.join("\n");
}

export interface GoogleOAuthAgentSetupProps {
  entry: AppDefinition;
  method: ConnectionMethodDef;
  callbackUrl: string | null;
  /** Company ID used to create the live setup checklist; omit to disable live progress. */
  companyId?: string | null;
  progressClient?: AgentSetupProgressClient;
  /** Signed-in account for checklist isolation; stories and tests pass it, the app reads the session. */
  progressAccountId?: string;
  /** Called once the external agent submits OAuth client credentials directly to Paperclip. */
  onAgentOAuthClientReceived?: (client: AgentSetupOAuthClientResult) => void;
  /** Optional alpha/beta notice shown at the top of the setup card. */
  alphaNotice?: string | null;
  /** Optional inline Google Workspace service toggles that scope the agent prompt. */
  workspaceServices?: GoogleWorkspaceServiceSelection;
  onWorkspaceServicesChange?: (next: GoogleWorkspaceServiceSelection) => void;
  /** Opens Advanced automatically when credentials are already filled (e.g. reconnect/resume). */
  hasCredentials?: boolean;
  /** Reopens Advanced whenever a connection or OAuth error needs attention. */
  error?: string | null;
  /** Manual OAuth client form rendered inside the Advanced disclosure. */
  manualFields: ReactNode;
}

/**
 * Agent-first setup for customer-owned Google OAuth connectors.
 * Shows optional alpha notice and inline service toggles, then the copy-paste
 * agent prompt and live progress checklist, tucking the manual OAuth client
 * form under Advanced.
 */
export function GoogleOAuthAgentSetup({
  entry,
  method,
  callbackUrl,
  companyId,
  progressClient,
  progressAccountId,
  onAgentOAuthClientReceived,
  alphaNotice = null,
  workspaceServices,
  onWorkspaceServicesChange,
  hasCredentials = false,
  error = null,
  manualFields,
}: GoogleOAuthAgentSetupProps) {
  const [advancedOpen, setAdvancedOpen] = useState(hasCredentials || Boolean(error));
  const [agentClientReady, setAgentClientReady] = useState(false);
  const [agentClientError, setAgentClientError] = useState<string | null>(null);
  const [agentClientRetryNonce, setAgentClientRetryNonce] = useState(0);
  const loadedClientRevision = useRef<string | null>(null);

  const agentProgress = useAgentSetupProgress({
    companyId,
    purpose: "google_oauth_connection",
    subjectId: entry.slug,
    enabled: Boolean(companyId),
    ...(progressClient ? { client: progressClient } : {}),
    ...(progressAccountId ? { accountId: progressAccountId } : {}),
  });

  const promptReady = !companyId || Boolean(agentProgress.handoff) || Boolean(agentProgress.error);

  useEffect(() => {
    if (hasCredentials) setAdvancedOpen(true);
  }, [hasCredentials]);

  useEffect(() => {
    if (error) setAdvancedOpen(true);
  }, [error]);

  const progressId = agentProgress.progress?.id ?? null;
  const progressHasOAuthClient = agentProgress.progress?.hasOAuthClient === true;
  const progressUpdatedAt = agentProgress.progress?.updatedAt ?? null;
  const fetchClient = progressClient?.getOAuthClient ?? agentSetupProgressApi.getOAuthClient;

  useEffect(() => {
    if (!progressId || !progressHasOAuthClient) {
      setAgentClientReady(false);
      return;
    }
    const revisionKey = `${progressId}:${progressUpdatedAt ?? ""}`;
    if (loadedClientRevision.current === revisionKey) return;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const MAX_AUTO_RETRIES = 2;
    setAgentClientError(null);

    const attemptLoad = (attempt: number) => {
      fetchClient(progressId).then(
        (result) => {
          if (cancelled) return;
          loadedClientRevision.current = revisionKey;
          setAgentClientError(null);
          setAgentClientReady(true);
          onAgentOAuthClientReceived?.(result);
        },
        () => {
          if (cancelled) return;
          if (attempt < MAX_AUTO_RETRIES) {
            retryTimer = setTimeout(() => attemptLoad(attempt + 1), 250 * (attempt + 1));
            return;
          }
          setAgentClientError(t("loc.g55.googleOAuthClientLoadFailed"));
          setAdvancedOpen(true);
        },
      );
    };

    attemptLoad(0);
    return () => {
      cancelled = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
    };
  }, [progressId, progressHasOAuthClient, progressUpdatedAt, fetchClient, onAgentOAuthClientReceived, agentClientRetryNonce]);

  const noWorkspaceServicesSelected =
    workspaceServices !== undefined && Object.keys(workspaceServices).length === 0;

  const prompt = useMemo(
    () => buildGoogleOAuthAgentSetupPrompt({
      entry,
      method,
      callbackUrl,
      workspaceServices,
      handoff: agentProgress.handoff,
    }),
    [entry, method, callbackUrl, workspaceServices, agentProgress.handoff],
  );

  return (
    <div className="space-y-5" data-testid="self-hosted-google-agent-setup">
      {alphaNotice ? (
        <InlineBanner tone="warning">{alphaNotice}</InlineBanner>
      ) : null}

      {workspaceServices && onWorkspaceServicesChange ? (
        <div className="space-y-2" data-testid="google-workspace-inline-services">
          <div className="text-sm font-medium text-foreground">{t("loc.g55.chooseGoogleServices")}</div>
          <div className="rounded-lg border border-border px-4">
            <GoogleWorkspaceServiceFields
              value={workspaceServices}
              onChange={onWorkspaceServicesChange}
            />
          </div>
          {noWorkspaceServicesSelected ? (
            <p role="status" className="text-xs text-muted-foreground">
              {t("loc.g55.selectAtLeastOneService")}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          <span className="text-foreground">{t("loc.g55.googleAgentSetupHeading", { name: entry.name })}</span>{" "}
          {t("loc.g55.googlePastePromptIntoAgent")}
          {" "}
          {agentProgress.handoff
            ? t("loc.g55.googleAgentHandoffIntro")
            : t("loc.g55.googleAgentManualIntro")}
        </p>

        {agentProgress.error ? (
          <InlineBanner tone="warning" title={t("loc.g55.liveProgressUnavailable")}>
            {agentProgress.error} {t("loc.g55.googlePromptStillWorks")}{" "}
            <Button type="button" variant="outline" size="sm" className="ml-1" onClick={agentProgress.renew}>
              {t("common.retry")}
            </Button>
          </InlineBanner>
        ) : null}

        {promptReady ? (
          <AgentSetupPrompt
            prompt={prompt}
            label={t("loc.g55.setItUpWithYourAgent")}
            title={t("loc.g55.setUpWithAgentTitle", { name: entry.name })}
            description={
              agentProgress.handoff
                ? t("loc.g55.googleSetupPromptDescriptionHandoff", { name: entry.name })
                : t("loc.g55.googleSetupPromptDescriptionManual", { name: entry.name })
            }
            side="bottom"
          />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {t("loc.g55.googlePreparingPrompt")}
          </p>
        )}

        {agentProgress.handoff ? (
          <AgentSetupProgressPanel
            progress={agentProgress.progress}
            subject={entry.name}
            expired={agentProgress.expired}
            onRenew={agentProgress.renew}
            refreshError={agentProgress.refreshError}
            onRetryRefresh={agentProgress.retryRefresh}
          />
        ) : null}

        {agentClientReady ? (
          <p role="status" className="text-sm text-foreground" data-testid="agent-oauth-client-ready">
            {t("loc.g55.googleClientReady")}
          </p>
        ) : null}

        {agentClientError ? (
          <InlineBanner
            tone="warning"
            actions={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAgentClientRetryNonce((count) => count + 1)}
              >
                {t("common.retry")}
              </Button>
            }
          >
            {agentClientError} {t("loc.g55.tryAgainOrPasteAdvanced")}
          </InlineBanner>
        ) : null}
      </div>

      <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
        <CollapsibleTrigger className="group flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ChevronRight className="h-4 w-4 transition-transform group-data-[state=open]:rotate-90" />
          {t("loc.g55.advanced")}
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3">
          {manualFields}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
