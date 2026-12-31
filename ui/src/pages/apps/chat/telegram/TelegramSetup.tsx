import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Copy,
  ExternalLink,
  Loader2,
} from "lucide-react";
import {
  isAgentStatusInvokable,
  resolveAgentAppearance,
} from "@paperclipai/shared";
import { agentsApi } from "@/api/agents";
import { authApi } from "@/api/auth";
import { healthApi } from "@/api/health";
import {
  chatEndpointsApi,
  type ChatEndpoint,
  type ChatEndpointSetupAction,
} from "@/api/chatEndpoints";
import { describeError } from "@/api/errors";
import { t } from "@/i18n";
import { AgentSelect } from "@/components/AgentMultiSelect";
import { ChatSetupNavigation } from "@/components/chat/ChatSetupNavigation";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { SetupWizardFooter } from "@/components/SetupWizard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { useToast } from "@/context/ToastContext";
import { agentAvatarUrl } from "@/lib/agent-avatar-url";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { copyTextToClipboard } from "@/lib/clipboard";
import { cn } from "@/lib/utils";
import { queryKeys } from "@/lib/queryKeys";
import { useNavigate, useSearchParams } from "@/lib/router";
import { sanitizedSetupErrorMessage } from "../chat-setup-error";
import { isChatEndpointRepairing } from "../ChatEndpointSetup";
import { TelegramAvatarContent } from "./TelegramAvatarStep";
import { TelegramIdentityStep } from "./TelegramIdentityStep";
import {
  markTelegramAvatarDone,
  readTelegramAvatarDone,
  telegramBotLink,
  telegramSetupState,
  telegramWebhookUrlSupport,
  validateTelegramBotToken,
} from "./setup-state";

export function TelegramSetup() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { selectedCompanyId } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();

  const preselectedAgent = params.get("agentId") ?? "";
  const resumeEndpointId = params.get("resume") ?? "";
  const reconnectRequested = params.get("reconnect") === "1";

  const [agentId, setAgentId] = useState(preselectedAgent);
  const [endpoint, setEndpoint] = useState<ChatEndpoint | null>(null);
  const [botToken, setBotToken] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);
  const [viewedStep, setViewedStep] = useState<number | null>(null);
  const [avatarDone, setAvatarDone] = useState(false);
  const [identityReady, setIdentityReady] = useState(false);
  const [starterCopied, setStarterCopied] = useState(false);
  const [starterCopyError, setStarterCopyError] = useState(false);

  useEffect(() => {
    setBreadcrumbs([
      { label: "プラグイン", href: "/apps" },
      { label: "Telegram を接続" },
    ]);
    return () => setBreadcrumbs([]);
  }, [setBreadcrumbs]);

  const agentsQuery = useQuery({
    queryKey: ["chat-endpoint-setup-agents", selectedCompanyId],
    queryFn: () => agentsApi.list(selectedCompanyId!),
    enabled: Boolean(selectedCompanyId),
  });
  const resumeQuery = useQuery({
    queryKey: ["chat-endpoint-setup-resume", resumeEndpointId],
    queryFn: () => chatEndpointsApi.get(resumeEndpointId),
    enabled: Boolean(resumeEndpointId),
  });
  const resumeView = useQueryView(resumeQuery);

  const previousResumeEndpointIdRef = useRef(resumeEndpointId);
  useEffect(() => {
    if (previousResumeEndpointIdRef.current === resumeEndpointId) return;
    previousResumeEndpointIdRef.current = resumeEndpointId;
    setViewedStep(null);
    setIdentityReady(false);
    setBotToken("");
    setSetupError(null);
    if (!resumeEndpointId) {
      setEndpoint(null);
      setAgentId(preselectedAgent);
      setAvatarDone(false);
    }
  }, [resumeEndpointId, preselectedAgent]);

  useEffect(() => {
    if (!resumeQuery.data) return;
    setEndpoint(resumeQuery.data);
    setAgentId(resumeQuery.data.assignedAgentId);
    setAvatarDone(
      readTelegramAvatarDone(resumeQuery.data.companyId, resumeQuery.data.id),
    );
  }, [resumeQuery.data]);

  const healthQuery = useQuery({
    queryKey: queryKeys.health,
    queryFn: healthApi.get,
  });
  const sessionQuery = useQuery({
    queryKey: queryKeys.auth.session,
    queryFn: authApi.getSession,
  });
  const local = healthQuery.data?.deploymentMode === "local_trusted";
  const currentUserId = local ? "local-board" : sessionQuery.data?.user.id;

  const principalsQuery = useQuery({
    queryKey: queryKeys.chatEndpoints.principals(endpoint?.id ?? ""),
    queryFn: () => chatEndpointsApi.listPrincipals(endpoint!.id),
    enabled: Boolean(
      endpoint?.id &&
        (endpoint.setup?.step === "test" ||
          endpoint.setup?.step === "complete"),
    ),
  });
  useEffect(() => {
    if (!principalsQuery.data || !currentUserId) return;
    const linked = principalsQuery.data.some(
      (identity) =>
        identity.status === "linked" &&
        identity.paperclipUserId === currentUserId,
    );
    setIdentityReady(linked);
  }, [principalsQuery.data, currentUserId]);

  const activeAgents = useMemo(
    () =>
      (agentsQuery.data ?? []).filter((agent) =>
        isAgentStatusInvokable(agent.status),
      ),
    [agentsQuery.data],
  );
  const selectedAgent = (agentsQuery.data ?? []).find(
    (agent) => agent.id === agentId,
  );
  const agentName = selectedAgent?.name ?? endpoint?.assignedAgentName ?? "エージェント";
  const avatarUrl = selectedAgent
    ? agentAvatarUrl(
        resolveAgentAppearance(selectedAgent.appearance, selectedAgent.id),
        512,
        1,
        "rest",
      )
    : endpoint?.assignedAgentId
      ? agentAvatarUrl(
          resolveAgentAppearance(null, endpoint.assignedAgentId),
          512,
          1,
          "rest",
        )
      : null;

  const syncEndpointSnapshot = (next: ChatEndpoint) => {
    setEndpoint(next);
    queryClient.setQueryData(["chat-endpoint-setup-resume", next.id], next);
    queryClient.setQueryData(queryKeys.chatEndpoints.detail(next.id), next);
  };

  const createEndpoint = useMutation({
    mutationFn: ({ exit: _exit }: { exit?: boolean }) =>
      chatEndpointsApi.create(selectedCompanyId!, {
        provider: "telegram",
        assignedAgentId: agentId,
      }),
    onSuccess: (next, { exit }) => {
      syncEndpointSnapshot(next);
      setViewedStep(exit ? 0 : 1);
      const resumed = new URLSearchParams(params);
      resumed.set("resume", next.id);
      setParams(resumed, { replace: true });
      if (exit) navigate("/apps");
    },
    onError: (error) =>
      pushToast({
        title: "セットアップを開始できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });

  const setupAction = useMutation({
    mutationFn: ({
      action,
      credentials,
    }: {
      action: ChatEndpointSetupAction;
      credentials?: Record<string, string>;
    }) =>
      chatEndpointsApi.setup(endpoint!.id, {
        action,
        credentials,
      }),
    onMutate: () => setSetupError(null),
    onSuccess: (next) => {
      setSetupError(null);
      setBotToken("");
      syncEndpointSnapshot(next);
      setViewedStep(null);
    },
    onError: (error, variables) =>
      setSetupError(sanitizedSetupErrorMessage(error, variables.credentials)),
  });

  const finishSetupMutation = useMutation({
    mutationFn: () => chatEndpointsApi.finishSlackSetup(endpoint!.id),
    onSuccess: (next) => {
      syncEndpointSnapshot(next);
      if (next.status === "active") {
        navigate(`/apps/chat/${next.id}/settings`);
      }
    },
    onError: (error) =>
      pushToast({
        title: "セットアップを完了できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });

  const repairing = isChatEndpointRepairing(
    endpoint,
    resumeEndpointId,
    reconnectRequested,
  );

  const navState = telegramSetupState({
    endpoint,
    repairing,
    avatarDone,
    identityReady,
  });

  const step =
    viewedStep !== null && viewedStep <= navState.availableStep
      ? viewedStep
      : navState.defaultStep;

  const setupAlreadyComplete =
    endpoint?.setup?.step === "complete" && endpoint.status === "active";

  const testStatusQuery = useQuery({
    queryKey: ["chat-endpoint-setup-test-status", endpoint?.id],
    queryFn: () => chatEndpointsApi.setupTestStatus(endpoint!.id),
    enabled: Boolean(
      endpoint?.id && step === 4 && identityReady && !setupAlreadyComplete,
    ),
    refetchInterval: 2_000,
  });

  const tokenValidation = validateTelegramBotToken(botToken);
  const webhookSupport = telegramWebhookUrlSupport(endpoint?.setup?.webhookUrl);
  const cleanBotUsername = endpoint?.botUsername?.replace(/^@/, "").trim();
  const starterMessage = `${agentName} さん、こちらを受信できたか確認してもらえますか？`;

  const handleSaveExitFromAgent = () => {
    if (!endpoint && agentId && selectedCompanyId) {
      createEndpoint.mutate({ exit: true });
      return;
    }
    navigate("/apps");
  };

  const handleContinueFromAgent = () => {
    if (endpoint) {
      setViewedStep(1);
      return;
    }
    if (!agentId || !selectedCompanyId) return;
    createEndpoint.mutate({ exit: false });
  };

  const handleCompleteAvatarStep = () => {
    if (endpoint) {
      markTelegramAvatarDone(endpoint.companyId, endpoint.id);
    }
    setAvatarDone(true);
    setViewedStep(3);
  };

  const handleFinish = () => {
    if (!endpoint) return;
    if (endpoint.setup?.step === "complete" && endpoint.status === "active") {
      navigate(`/apps/chat/${endpoint.id}/settings`);
      return;
    }
    finishSetupMutation.mutate();
  };

  if (resumeEndpointId && resumeQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Telegram セットアップを読み込み中…
      </div>
    );
  }

  if (resumeEndpointId && resumeView.kind === "error") {
    return (
      <QueryErrorState
        size="page"
        error={resumeQuery.error}
        action="この Telegram 接続の読み込み"
        onRetry={resumeView.retry}
        retrying={resumeView.isFetching}
      />
    );
  }

  const hasPersistedCredentials = Boolean(
    endpoint?.providerAccountId &&
      (endpoint.status !== "attention" ||
        endpoint.setup?.webhookVerifiedAt ||
        endpoint.botUsername),
  );
  const credentialsSaved = hasPersistedCredentials;
  const canContinueWithSavedCredentials =
    !repairing && credentialsSaved && !botToken.trim();

  return (
    <div className="max-w-2xl space-y-6 pb-12">
      <ChatSetupNavigation
        labels={navState.labels}
        step={step}
        availableStep={navState.availableStep}
        onSelect={(targetStep) => {
          if (targetStep <= navState.availableStep) setViewedStep(targetStep);
        }}
      />

      {step === 0 && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold">
              Telegram 用のエージェントを選択
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              このエージェントはこの Telegram ボット接続に固定されます。別のエージェントを使用する場合は、新しい Telegram 接続を作成してください。
            </p>
          </div>
          {endpoint ? (
            <Input
              aria-label="割り当てられたエージェント"
              value={endpoint.assignedAgentName ?? selectedAgent?.name ?? agentId}
              readOnly
            />
          ) : (
            <AgentSelect
              agents={activeAgents}
              value={agentId}
              onChange={setAgentId}
              placeholder="アクティブなエージェントを選択"
              emptyMessage="利用可能なアクティブなエージェントがありません。"
            />
          )}
          <SetupWizardFooter
            disabled={createEndpoint.isPending}
            onSaveExit={handleSaveExitFromAgent}
          >
            <Button
              disabled={!agentId || createEndpoint.isPending}
              onClick={handleContinueFromAgent}
            >
              {createEndpoint.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              続行
            </Button>
          </SetupWizardFooter>
        </div>
      )}

      {step === 1 && endpoint && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold">
              {repairing
                ? `Telegram で ${agentName} を再接続`
                : `${agentName} 用の Telegram ボットを作成`}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {repairing
                ? "この同じ BotFather ボットを確認し、Paperclip トランスポートとコマンドメニューを更新します。保存済みのトークンを再利用する場合は空欄のままにしてください。"
                : "BotFather で専用ボットを作成し、HTTP API トークンを下に貼り付けてください。"}
            </p>
          </div>

          {webhookSupport === "unsupported" && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div className="space-y-1">
                <p className="font-medium text-destructive">
                  サポートされていない公開 Webhook URL
                </p>
                <p className="text-muted-foreground">
                  Telegram の Webhook では{" "}
                  <code className="font-mono">
                    PAPERCLIP_CHAT_WEBHOOK_PUBLIC_URL
                  </code>{" "}
                  にポート 443、80、88、または 8443 の HTTPS を使用する必要があります。URL を更新するか、設定を解除してローカルのロングポーリングを使用してください。
                </p>
              </div>
            </div>
          )}

          {webhookSupport === "unconfigured" && (
            <div
              role="status"
              className="rounded-lg border border-border bg-muted/40 p-3.5 text-sm text-muted-foreground"
            >
              このサーバーには公開 HTTPS Webhook URL が設定されていません。Paperclip は{" "}
              <strong className="text-foreground">
                Telegram ロングポーリング
              </strong>{" "}
              で接続します（ローカルまたはセルフホスト環境ではトンネル不要です）。
            </div>
          )}

          {setupError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
            >
              <p className="font-medium">接続に失敗しました</p>
              <p className="mt-1">{setupError}</p>
            </div>
          )}

          <ol className="list-decimal space-y-2.5 pl-5 text-sm">
            <li>
              Telegram で{" "}
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                @BotFather を開く <ExternalLink className="inline size-3" />
              </a>{" "}
              から <code className="font-mono">/newbot</code> を送信します。
            </li>
            <li>
              ボットの表示名として <strong>{agentName}</strong> を入力し、末尾が{" "}
              <code className="font-mono">bot</code> の利用可能なユーザー名を選択します。
            </li>
            <li>
              BotFather から返信された <strong>{t("loc.g66.httpApiToken")}</strong> をコピーして下に貼り付けます。
            </li>
          </ol>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="telegram-bot-token"
                className="text-sm font-medium"
              >
                ボットトークン
              </label>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="BotFather API トークンの手順"
                    className="inline-flex text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                  >
                    <CircleHelp className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className={cn("max-w-xs text-xs", ANALYTICS_MASK_CLASS)}>
                  @BotFather で /newbot（または /mybots → API Token）を実行し、123456789:ABCdef... 形式のトークンをコピーしてください。
                </TooltipContent>
              </Tooltip>
            </div>
            <Input
              id="telegram-bot-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={
                credentialsSaved
                  ? "保存済み — そのままにする場合は空欄"
                  : "123456789:ABCdef..."
              }
              value={botToken}
              aria-invalid={Boolean(tokenValidation.error) || undefined}
              aria-describedby={
                tokenValidation.error ? "telegram-bot-token-error" : undefined
              }
              onChange={(event) => setBotToken(event.target.value)}
            />
            {tokenValidation.error && (
              <p
                id="telegram-bot-token-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {tokenValidation.error}
              </p>
            )}
          </div>

          <SetupWizardFooter
            disabled={setupAction.isPending}
            onSaveExit={() => navigate("/apps")}
          >
            <Button
              disabled={
                setupAction.isPending ||
                webhookSupport === "unsupported" ||
                Boolean(tokenValidation.error) ||
                (!credentialsSaved && !tokenValidation.valid)
              }
              onClick={() => {
                if (canContinueWithSavedCredentials) {
                  setViewedStep(avatarDone ? 3 : 2);
                  return;
                }
                const trimmed = botToken.trim();
                setupAction.mutate({
                  action: repairing || credentialsSaved ? "reconnect" : "configure",
                  ...(trimmed ? { credentials: { botToken: trimmed } } : {}),
                });
              }}
            >
              {setupAction.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {canContinueWithSavedCredentials
                ? "続行"
                : repairing || credentialsSaved
                  ? "ボットを再接続"
                  : "ボットを接続"}
            </Button>
          </SetupWizardFooter>
        </div>
      )}

      {step === 2 && endpoint && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold">ボットのアバターを設定</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              任意です。Telegram で見分けやすいよう、{" "}
              {cleanBotUsername ? `@${cleanBotUsername}` : agentName} に Paperclip と同じアバターを設定できます。
            </p>
          </div>
          {avatarUrl ? (
            <TelegramAvatarContent
              agentName={agentName}
              botUsername={endpoint.botUsername}
              avatarUrl={avatarUrl}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              このエージェントのアバタープレビューは利用できません。アカウント連携へ進むことができます。
            </p>
          )}
          <SetupWizardFooter onSaveExit={() => navigate("/apps")}>
            <Button variant="outline" onClick={handleCompleteAvatarStep}>
              今はスキップ
            </Button>
            <Button onClick={handleCompleteAvatarStep}>続行</Button>
          </SetupWizardFooter>
        </div>
      )}

      {step === 3 && endpoint && (
        <TelegramIdentityStep
          endpointId={endpoint.id}
          botUsername={endpoint.botUsername}
          testStartedAt={endpoint.setup?.testStartedAt}
          onLinkedChange={setIdentityReady}
          onConnected={() => {
            setIdentityReady(true);
            setViewedStep(4);
          }}
          onSaveExit={() => navigate("/apps")}
        />
      )}

      {step === 4 && endpoint && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold">
              Telegram で {agentName} を試す
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              任意です。簡単なメッセージを送ってエージェントの返信を確認するか、このままセットアップを完了できます。
            </p>
          </div>

          <ol className="list-decimal space-y-3 pl-5 text-sm">
            <li>
              Telegram で{" "}
              <a
                href={telegramBotLink(endpoint.botUsername)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {cleanBotUsername ? `@${cleanBotUsername}` : "ボット"} を開く <ExternalLink className="inline size-3" />
              </a>
              。
            </li>
            <li>
              ダイレクトメッセージを送信:
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                <code className="text-sm">{starterMessage}</code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void copyTextToClipboard(starterMessage).then(
                      () => {
                        setStarterCopied(true);
                        setStarterCopyError(false);
                      },
                      () => setStarterCopyError(true),
                    );
                  }}
                >
                  <Copy className="size-4" />
                  {starterCopied ? "コピーしました" : "メッセージをコピー"}
                </Button>
              </div>
              {starterCopyError && (
                <p role="alert" className="mt-1 text-sm text-destructive">
                  メッセージをコピーできませんでした。上のテキストを選択してコピーしてください。
                </p>
              )}
            </li>
            <li>
              後でグループやフォーラムで会話するには、チャットに{" "}
              <strong>
                {cleanBotUsername ? `@${cleanBotUsername}` : "ボット"}
              </strong>{" "}
              を追加し、「許可されたチャットとグループ」で有効にしてから、{" "}
              <code className="font-mono">
                /task@{cleanBotUsername ?? "bot_username"} &lt;request&gt;
              </code>{" "}
              で作業を開始するか、ボットのメッセージに直接返信してください。
            </li>
          </ol>

          {setupAlreadyComplete || testStatusQuery.data?.messageReceivedAt ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-(--status-task-done)/30 bg-(--status-task-done)/10 p-3 text-sm"
            >
              <CheckCircle2 className="size-4 shrink-0 text-(--status-task-done)" />
              <span>
                {setupAlreadyComplete
                  ? "この Telegram 接続はアクティブで使用可能です。"
                  : "Telegram アカウントからのメッセージを受信しました。接続は正常に動作しています。"}
              </span>
            </div>
          ) : (
            <p
              role="status"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" />
              最初の Telegram メッセージを待機中…（いつでもセットアップを完了できます）
            </p>
          )}

          <SetupWizardFooter
            disabled={finishSetupMutation.isPending}
            onSaveExit={() => navigate("/apps")}
          >
            <Button
              disabled={finishSetupMutation.isPending}
              onClick={handleFinish}
            >
              {finishSetupMutation.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              セットアップを完了
            </Button>
          </SetupWizardFooter>
        </div>
      )}
    </div>
  );
}
