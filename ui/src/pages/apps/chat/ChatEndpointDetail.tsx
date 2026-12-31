import { t, useTranslation } from "@/i18n";
import { SpekoPhoneLine } from "@/components/voice/SpekoPhoneLine";
import { SpekoIncomingCalls } from "@/components/voice/SpekoIncomingCalls";
import { PhotonPendingSenders } from "./PhotonPendingSenders";
import { SpekoCallActivityItem, SpekoUnapprovedCallActivityItem, useSpekoCallHistory } from "@/components/voice/SpekoCallHistory";
import { SpekoPhoneCallback } from "@/components/voice/SpekoPhoneCallback";
import { deriveInitials } from "@/components/Identity";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { agentAvatarUrl } from "@/lib/agent-avatar-url";
import { resolveAgentAppearance } from "@paperclipai/shared";
import { SlackTestMessageButton } from "./SlackTestMessageButton";
import { slackConversationUrl } from "./slack/conversation-url";
import { useAccountIdentity } from "@/api/companies-query";
import { AgentAvatar } from "@/components/AgentAvatar";
import { SlackSetupAdvanced } from "./SlackAppDetails";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SlackToolsSettings, SlackSearchAccess } from "./SlackToolSettings";
import { TelegramAvatarSettings } from "./telegram/TelegramAvatarStep";
import { TelegramInviteDialog, TelegramSettingsSection } from "./telegram/TelegramEndpointSections";
import { telegramBotLink } from "./telegram/setup-state";
import { ChatCommunicationInstructions } from "./ChatCommunicationInstructions";
import { ChatExecutionDefaults } from "./ChatExecutionDefaults";
import { agentsApi } from "@/api/agents";
import { ChatConversationList } from "./ChatConversationList";
import { GitHubConnectionRecoveryNotice } from "./GitHubConnectionRecovery";
import { GitHubBotManagement, GitHubReviews } from "./GitHubBotManagement";
import { GitHubBotMention, GitHubAppIdentityActions } from "./GitHubAppIdentity";
import { GitHubConnectionComplete, type GitHubConnectionCompleteLocationState } from "./GitHubConnectionComplete";
import { EmailEndpointSettings } from "./EmailEndpointSetup";
import { EmailConnectionAccess } from "@/components/EmailConnectionAccess";
import { emailApi } from "@/api/email";
import { toolsApi } from "@/api/tools";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Check,
  Activity as ActivityIcon,
  Copy,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Unlink,
} from "lucide-react";
import {
  chatEndpointsApi,
  type ChatActivityItem,
  type ChatEndpoint,
  type ChatEndpointResource,
  type ChatProvider,
} from "@/api/chatEndpoints";
import { Button } from "@/components/ui/button";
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
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { AppLogo } from "../AppLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useToast } from "@/context/ToastContext";
import { formatDateTime } from "@/lib/utils";
import { queryKeys } from "@/lib/queryKeys";
import { copyTextToClipboard } from "@/lib/clipboard";
import { Link, Navigate, useLocation, useNavigate, useParams } from "@/lib/router";
import { describeError } from "@/api/errors";
import { ANALYTICS_MASK_CLASS, ANALYTICS_NO_CAPTURE_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { appGalleryPluginKey, appPluginHref } from "../app-plugin-routes";
import { chatPluginDefinition } from "./chat-plugin";

const tabs = ["settings", "access", "reviews", "conversations", "activity"] as const;
type ChatTab = (typeof tabs)[number];
const providerNames: Record<ChatProvider, string> = {
  speko: "Speko",
  agentmail: "AgentMail",
  slack: "Slack",
  github: "GitHub",
  discord: "Discord",
  "microsoft-teams": "Microsoft Teams",
  telegram: "Telegram",
  "imessage-photon": "iMessage Photon",
};

const providerLifecycleGuidance: Record<
  ChatProvider,
  { reconnect: string; remove: string }
> = {
  speko: {
    reconnect: "この音声ペルソナを再確認し、署名済みセッションツールを更新します。既存のタスク割り当ては履歴に紐付いたまま残ります。",
    remove: "この接続での音声リクエストの受け付けを停止します。承認済みの作業やタスク履歴は Paperclip に残ります。",
  },
  agentmail: { reconnect: "同じメール受信トレイを再接続します。", remove: "メールの接続を解除し、タスク履歴は保持します。" },
  slack: {
    reconnect:
      "再接続では、同じ Slack アプリの認証情報を確認または置き換えます。アプリの再インストールや、ワークスペース・チャンネルへの参加状況は変更されません。",
    remove:
      "Paperclip はエンドポイントをアーカイブし、新しい受信を停止して、保存されている Slack 認証情報を破棄します。Slack アプリ自体はアンインストールされません。Slack 側で削除するまで、アプリはインストールされたままとなり、ボットもチャンネルに残ります。",
  },
  github: {
    reconnect:
      "再接続では、同じアプリとインストールを確認し、Webhook URL、シークレット、安全な配信設定を更新します。アプリの再インストールやリポジトリのアクセス権は変更されません。",
    remove:
      "Paperclip はエンドポイントをアーカイブし、新しい受信を停止して、保存されているアプリキーと Webhook シークレットを破棄します。GitHub App 自体はアンインストールされません。GitHub 側で削除または更新するまで、アプリ・インストール・Webhook 設定は残ります。",
  },
  discord: {
    reconnect:
      "再接続では、同じ Discord アプリケーションとサーバーインストールを確認します。サーバーへのボットの追加や削除は行いません。",
    remove:
      "Paperclip はエンドポイントをアーカイブし、Paperclip ゲートウェイ接続を停止して、保存されているボットトークンを破棄します。ボット自体はアンインストールされません。Discord 側で削除するまで、ボットは Discord サーバーに残り、アプリケーションも Developer Portal に残ります。",
  },
  "microsoft-teams": {
    reconnect:
      "再接続では、同じ Microsoft アプリ、テナント、ボット ID を確認します。Teams アプリのアップロードや再インストールは行いません。",
    remove:
      "Paperclip はエンドポイントをアーカイブし、新しい受信を停止して、保存されているクライアントシークレットを破棄します。Teams アプリ自体はアンインストールされません。Microsoft 側で削除するまで、Entra アプリ登録、Azure Bot、カスタム Teams アプリ、Teams インストールは残ります。",
  },
  "imessage-photon": {
    reconnect: "再接続では、同じ Photon プロジェクトと回線割り当てを確認し、対象となる未受信メッセージを回復します。",
    remove: "接続解除によりこのチャンネルをアーカイブし、保存されているシークレットを削除します。Photon プロジェクト、番号、サブスクリプション、メッセージ履歴は Photon に残ります。",
  },
  telegram: {
    reconnect:
      "再接続では、同じ BotFather ボットを確認し、Paperclip の Webhook とコマンドメニューを自動的に更新します。",
    remove:
      "Paperclip はエンドポイントをアーカイブし、Telegram の Webhook とコマンドメニューの削除をキューに登録します。Telegram がクリーンアップを確認した後、Paperclip は保存されているトークンを破棄します。Telegram 側で削除するまで、BotFather ボットとチャットへの参加状況は残ります。",
  },
};

const activityKindLabels: Record<ChatActivityItem["kind"], string> = {
  delivery: "受信配信",
  publication: "送信公開",
  action: "プロバイダーアクション",
  health: "接続ヘルス",
  repair: "接続修復",
};

const replayableFailureStates = new Set(["failed"]);
// Provider callbacks do not necessarily emit a Board activity event. Refresh
// only mounted operational views, and stop polling when the browser is hidden.
const liveChatQueryOptions = {
  staleTime: 0,
  refetchInterval: 5_000,
  refetchIntervalInBackground: false,
} as const;

export function isReplayEligible(item: ChatActivityItem): boolean {
  if (
    item.fileTransfer ||
    !item.replayable ||
    !replayableFailureStates.has(item.status)
  ) {
    return false;
  }
  if (item.kind === "delivery") return item.status === "failed";
  return item.kind === "publication";
}

export function activityResolutionActions(item: ChatActivityItem) {
  const offered = item.resolutionActions ?? [];
  if (!item.fileTransfer) return offered;
  if (
    item.kind !== "publication" ||
    !Number.isSafeInteger(item.fileTransfer.version) ||
    item.fileTransfer.version < 1
  )
    return [];
  if (
    ![
      "consent_unknown",
      "upload_unknown",
      "file_info_unknown",
      "conflict",
    ].includes(item.fileTransfer.phase)
  )
    return [];
  // Only the file-info stage can use ordinary visible-delivery resolution.
  // Earlier consent/upload evidence must not be fabricated by these buttons.
  return item.fileTransfer.phase === "file_info_unknown"
    ? offered
    : offered.filter((action) => action === "cancel");
}

export function activityResolutionDescription(item: ChatActivityItem): string {
  const phase = item.fileTransfer?.phase;
  if (phase === "file_info_unknown")
    return "ファイルのアップロードは確認されましたが、Teams 通知が確認されませんでした。まず Teams を確認してください。再試行するとファイル本体ではなく通知のみが送信され、重複カードが作成される場合があります。";
  if (phase === "consent_unknown")
    return "同意カードが Teams に届いている可能性があります。ファイル配信は確認されていません。ここでキャンセルしても、すでに送信されたカードは削除されません。";
  if (phase)
    return "ファイルはすでに OneDrive に存在する可能性があります。キャンセルすると Paperclip の転送は停止しますが、リモート上のファイルは削除されません。この不確定な状態からアップロードを配信済みとしてマークしたり再試行したりすることはできません。";
  return "Paperclip は送信後の確認を受信できませんでした。まずプロバイダーの会話を確認してください。再試行すると重複メッセージが作成される場合があります。";
}

export function isResolutionEligible(item: ChatActivityItem): boolean {
  return (
    (item.kind === "publication" || item.kind === "action") &&
    item.status === "delivery_unknown" &&
    activityResolutionActions(item).length > 0
  );
}

export function isIndividuallyToggleableResource(
  provider: ChatProvider,
  resourceType: string,
): boolean {
  return !(
    provider === "microsoft-teams" &&
    (resourceType === "direct_message" || resourceType === "group_chat")
  );
}

function activityDetailLabel(item: ChatActivityItem): string {
  return replayableFailureStates.has(item.status) ? "理由" : "詳細";
}

export function connectionHealthPresentation(
  endpoint: Pick<ChatEndpoint, "status" | "healthMessage" | "lastError">,
) {
  // Health events outlive pause/removal. They are history, not lifecycle state.
  const lifecycleMessages = {
    draft: "接続のセットアップが完了していません。",
    verifying: "接続を確認中です。",
    paused: "接続は一時停止中です。新しいメッセージを受信するには再開してください。",
    attention: "接続に確認が必要です。",
    revoked: "接続のアクセス権が取り消されました。アクセスを確認するには再接続してください。",
    archived: "接続は Paperclip から削除されました。",
  };
  const lifecycleMessage =
    endpoint.status === "active" ? null : lifecycleMessages[endpoint.status];
  return {
    message: lifecycleMessage ?? endpoint.healthMessage ?? null,
    previousHealth: lifecycleMessage ? (endpoint.healthMessage ?? null) : null,
    error: endpoint.lastError ?? null,
    errorLabel: ["active", "attention", "revoked"].includes(endpoint.status)
      ? "理由"
      : "最後に報告されたエラー",
  };
}

export function ChatEndpointDetail() {
  const { i18n } = useTranslation();
  const { userId, settled: identitySettled } = useAccountIdentity();
  const { endpointId = "", tab: routeTab, reviewId } = useParams<{
    endpointId: string;
    tab?: string;
    reviewId?: string;
  }>();
  const tab = reviewId ? "reviews" : (routeTab ?? "settings");
  const activeTab = tabs.includes(tab as ChatTab) ? (tab as ChatTab) : null;
  const navigate = useNavigate();
  const location = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  const completion = (location.state as GitHubConnectionCompleteLocationState | null)?.githubConnectionComplete;
  const { setBreadcrumbs } = useBreadcrumbs();
  const endpointQuery = useQuery({
    queryKey: queryKeys.chatEndpoints.detail(endpointId),
    queryFn: () => chatEndpointsApi.get(endpointId),
    enabled: Boolean(endpointId && activeTab),
    ...liveChatQueryOptions,
    refetchInterval:
      activeTab === "activity" || activeTab === "conversations"
        ? liveChatQueryOptions.refetchInterval
        : false,
  });
  const endpoint = endpointQuery.data;
  const endpointName = endpoint?.provider === "github"
    ? endpoint.botLabel ?? endpoint.assignedAgentName
    : endpoint?.assignedAgentName;
  const endpointView = useQueryView(endpointQuery);
  const avatarAgent = useQuery({
    queryKey: queryKeys.agents.detail(endpoint?.assignedAgentId ?? ""),
    queryFn: () => agentsApi.get(endpoint!.assignedAgentId),
    enabled: endpoint?.provider === "github",
  });
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const agentQuery = useQuery({
    queryKey: queryKeys.agents.detail(endpoint?.assignedAgentId ?? ""),
    queryFn: () => agentsApi.get(endpoint!.assignedAgentId, endpoint!.companyId),
    enabled: Boolean(endpoint?.assignedAgentId),
  });

  useEffect(() => {
    if (!endpoint || !activeTab) return;
    const definition = chatPluginDefinition(endpoint.provider);
    const slug = definition?.slug ?? endpoint.provider;
    const pluginName = definition?.name ?? providerNames[endpoint.provider] ?? slug;
    const label = t("miscScreens.apps.breadcrumbWithTab", { name: endpointName, tab: t(`miscScreens.apps.chatTab.${activeTab}`) });
    setBreadcrumbs([
      { label: "プラグイン", href: "/apps" },
      { label: pluginName, href: appPluginHref(appGalleryPluginKey(slug)) },
      ...(reviewId
        ? [{ label, href: `/apps/chat/${endpoint.id}/reviews` }, { label: "レビュー" }]
        : [{ label }]),
    ]);
    return () => setBreadcrumbs([]);
  }, [activeTab, endpoint, endpointName, reviewId, setBreadcrumbs, i18n.language]);

  if (!activeTab)
    return <Navigate replace to={`/apps/chat/${endpointId}/settings`} />;
  if (endpointQuery.isLoading || endpointView.kind === "reconnecting")
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        接続を読み込み中…
      </div>
    );
  if (endpointView.kind === "error" || !endpoint)
    return (
      <QueryErrorState
        size="page"
        error={endpointQuery.error}
        action="接続の読み込み"
        onRetry={endpointView.retry}
        retrying={endpointView.isFetching}
      />
    );
  if (endpoint.provider === "agentmail" && activeTab === "settings")
    return <div className="space-y-7"><EmailEndpointSettings key={endpoint.id} endpointId={endpoint.id} companyId={endpoint.companyId} assignedAgentName={endpoint.assignedAgentName} /><EndpointExecutionDefaults endpoint={endpoint} /></div>;
  const setupIncomplete =
    endpoint.setup?.step !== "complete" &&
    !(endpoint.provider === "slack" && endpoint.setup?.step === "test") &&
    ["draft", "verifying", "attention", "revoked"].includes(endpoint.status);
  const slackAppId = endpoint.setup?.slackRegistration?.appId;
  const slackUrl = endpoint.provider === "slack"
    ? slackAppId ? `https://api.slack.com/apps/${encodeURIComponent(slackAppId)}/oauth` : "https://api.slack.com/apps"
    : null;

  return (
    <div className="max-w-5xl space-y-6 pb-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <AgentAvatar agent={agentQuery.data ?? { id: endpoint.assignedAgentId, name: endpoint.assignedAgentName }} size={endpoint.provider === "github" ? 64 : 48} />
          <div className="min-w-0">
          <h1 ref={heading} tabIndex={-1} className={endpoint.provider === "speko" || endpoint.provider === "imessage-photon" ? "flex items-center gap-3 text-xl font-bold" : "text-xl font-bold"}>
            {endpoint.provider === "speko" && <AppLogo name="Speko" brandKey="speko" size={36} />}
            {endpoint.provider === "imessage-photon" && <AppLogo name="iMessage Photon" brandKey="imessage-photon" size={36} />}
            {endpointName}{endpoint.provider === "speko" ? "（Speko）" : endpoint.provider === "imessage-photon" ? "（iMessage）" : ""}
          </h1>
          <p className={cn("mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground", ANALYTICS_MASK_CLASS)}>
            {endpoint.provider === "github" ? <><AppLogo name="GitHub" brandKey="github" compact className="size-4! rounded-sm bg-transparent" /><Link to={`/agents/${endpoint.assignedAgentId}`} className="hover:underline">{endpoint.assignedAgentName}</Link>{endpoint.providerAccountLabel && <span>· {endpoint.providerAccountLabel}</span>}</> : endpoint.providerAccountLabel ?? (endpoint.provider === "agentmail" ? endpoint.botExternalId ?? "メール接続" : "チャット接続")}
          </p>
          {endpoint.provider === "github" && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <GitHubBotMention endpoint={endpoint} />
            <GitHubAppIdentityActions endpoint={endpoint} avatarUrl={avatarAgent.data ? agentAvatarUrl(resolveAgentAppearance(avatarAgent.data.appearance, endpoint.assignedAgentId), 512, 1, "rest") : undefined} />
          </div>}
          {endpoint.provider === "imessage-photon" && endpoint.botExternalId && endpoint.photonAllocation !== "shared" && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span>{endpoint.botExternalId}</span>
              <Button variant="ghost" size="sm" aria-label="専用番号をコピー" onClick={async () => {
                try { await copyTextToClipboard(endpoint.botExternalId!); setCopyStatus("番号をコピーしました"); }
                catch { setCopyStatus("番号をコピーできませんでした。手動で選択してコピーしてください。"); }
              }}><Copy className="size-4" />番号をコピー</Button>
              <span role="status" className="text-muted-foreground">{copyStatus}</span>
            </div>
          )}
          {endpoint.provider === "imessage-photon" && endpoint.photonAllocation === "shared" && (
            <p className="mt-1 text-xs text-muted-foreground">
              共有 DM · Photon で送信者を登録し、割り当てられた番号を確認してください
            </p>
          )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {endpoint.provider === "speko" && <a href="https://platform.speko.ai/agents" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline">Speko を開く<ExternalLink className="size-3.5" aria-hidden="true" /></a>}
          {endpoint.provider === "imessage-photon" && <a href="https://app.photon.codes/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline">Photon を開く<ExternalLink className="size-3.5" aria-hidden="true" /></a>}
          {endpoint.provider === "slack" && !setupIncomplete && <Button asChild variant="outline"><a href={slackConversationUrl(endpoint, identitySettled ? userId : null)} target="_blank" rel="noopener noreferrer">Slack を開く <ExternalLink className="size-4" /></a></Button>}
          {endpoint.provider === "telegram" && !setupIncomplete && endpoint.botUsername && (
            <Button asChild variant="outline">
              <a href={telegramBotLink(endpoint.botUsername)} target="_blank" rel="noopener noreferrer">
                Telegram を開く <ExternalLink className="size-4" />
              </a>
            </Button>
          )}
          {slackUrl && <Button asChild variant="outline"><a href={slackUrl} target="_blank" rel="noopener noreferrer">Slack 設定を開く <ExternalLink className="size-4" /></a></Button>}
          {setupIncomplete ? (
            <Button
              variant="outline"
              onClick={() =>
                navigate(
                  `/apps/chat/connect?provider=${endpoint.provider}&purpose=chat&resume=${endpoint.id}`,
                )
              }
            >
              セットアップを続行
            </Button>
          ) : null}
          {endpoint.status !== "active" && <StatusBadge status={endpoint.status} className={endpoint.provider === "speko" ? "text-foreground" : undefined} />}
        </div>
      </header>
      <div className={cn("space-y-6", ANALYTICS_MASK_CLASS)}>
      {endpoint.provider === "github" && <GitHubConnectionRecoveryNotice endpoint={endpoint} />}
      {endpoint.provider === "speko" && endpoint.status === "active" && <SpekoIncomingCalls companyId={endpoint.companyId} endpointId={endpoint.id} agentId={endpoint.assignedAgentId} />}
      {endpoint.provider === "imessage-photon" && endpoint.status !== "archived" && <PhotonPendingSenders endpointId={endpoint.id} agentName={endpoint.assignedAgentName} />}
      {activeTab === "settings" && endpoint.provider === "speko" && endpoint.status === "active" && <div className="space-y-6"><SpekoPhoneCallback companyId={endpoint.companyId} endpointId={endpoint.id} /><SpekoPhoneLine companyId={endpoint.companyId} endpointId={endpoint.id} /></div>}
      {endpoint.provider === "slack" && <SlackTestMessageButton key={endpoint.id} endpointId={endpoint.id} />}
      {endpoint.provider === "github" && <div hidden={activeTab !== "settings" && activeTab !== "access"}>
        <GitHubBotManagement key={endpoint.id} endpoint={endpoint} view={activeTab === "access" ? "access" : "settings"} />
      </div>}
      {activeTab === "settings" && endpoint.provider !== "github" && (
        <Settings
          endpointId={endpoint.id}
          endpoint={endpoint}
          avatarUrl={
            endpoint.provider === "telegram" && agentQuery.data
              ? agentAvatarUrl(
                  resolveAgentAppearance(agentQuery.data.appearance, endpoint.assignedAgentId),
                  512,
                  1,
                  "rest",
                )
              : undefined
          }
        />
      )}
      {activeTab === "settings" && <EndpointExecutionDefaults endpoint={endpoint} />}
      {activeTab === "reviews" && endpoint.provider === "github" && <GitHubReviews endpointId={endpoint.id} reviewId={reviewId} />}
      {activeTab === "access" && endpoint.provider === "speko" && (
        <section className="max-w-3xl space-y-3">
          <h2 className="text-lg font-semibold">プライベート音声アクセス</h2>
          <p className="text-sm text-muted-foreground">ブラウザ通話は、サインイン中の Paperclip ユーザーの現在の組織アクセス権を使用します。各通話は選択されたエージェントとタスクに紐付いたままになります。</p>
          <p className="text-sm text-muted-foreground">発信通話は保存されたコールバック番号とオプトインを使用します。プライベート着信通話の場合は、サインインした Paperclip で電話口で読み上げられたコードを入力し、タスクを選択してそのライブ通話を承認してください。着信通話はサインインなしでも、タスク単位の低信頼ポリシーの下で新しい会話タスクを開始できます。プライベートモードは任意であり、既存のタスクにアクセスする前に承認が必要です。</p>
        </section>
      )}
{activeTab === "access" && endpoint.provider === "agentmail" && <EmailAccess endpoint={endpoint} />}
{activeTab === "access" && endpoint.provider !== "speko" && endpoint.provider !== "github" && endpoint.provider !== "agentmail" && (
        <Access
          endpointId={endpoint.id}
          allowUnlinked={endpoint.allowUnlinkedPeople}
          endpoint={endpoint}
        />
      )}
      {activeTab === "conversations" && (
        <Conversations endpointId={endpoint.id} provider={endpoint.provider} />
      )}
      {activeTab === "activity" && (
        <Activity endpointId={endpoint.id} endpoint={endpoint} />
      )}
      {endpoint.provider === "github" && activeTab === "settings" && endpoint.status === "active" &&
        endpoint.setup?.step === "complete" && completion?.endpointId === endpoint.id && (
        <GitHubConnectionComplete
          endpoint={endpoint}
          agent={avatarAgent.data}
          runtimeChecks={completion.runtimeChecks}
          onClose={() => {
            const { githubConnectionComplete: _complete, ...rest } = location.state as GitHubConnectionCompleteLocationState;
            navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: rest });
          }}
          onCloseAutoFocus={() => heading.current?.focus()}
        />
      )}
      </div>
    </div>
  );
}

function EndpointExecutionDefaults({ endpoint }: { endpoint: ChatEndpoint }) {
  const queryClient = useQueryClient();
  return <section className="max-w-3xl py-5"><ChatExecutionDefaults
    key={endpoint.id}
    companyId={endpoint.companyId}
    value={endpoint.executionDefaults}
    allowWorkspace={endpoint.provider !== "github"}
    onSave={async (executionDefaults) => {
      const next = await chatEndpointsApi.update(endpoint.id, { executionDefaults });
      queryClient.setQueryData(queryKeys.chatEndpoints.detail(endpoint.id), next);
    }}
  /></section>;
}

function EmailAccess({ endpoint }: { endpoint: ChatEndpoint }) {
  const connection = useQuery({
    queryKey: queryKeys.tools.connection(endpoint.connectionId ?? ""),
    queryFn: () => toolsApi.getConnection(endpoint.connectionId!),
    enabled: Boolean(endpoint.connectionId),
  });
  const agents = useQuery({
    queryKey: queryKeys.agents.list(endpoint.companyId),
    queryFn: () => agentsApi.list(endpoint.companyId),
  });
  const agentsView = useQueryView(agents);
  const connectionView = useQueryView(connection);
  if (!endpoint.connectionId) return <p role="alert" className="text-sm text-destructive">接続アクセスを読み込めませんでした。</p>;
  if (agentsView.kind === "error" || connectionView.kind === "error") return (
    <QueryErrorState
      error={agentsView.kind === "error" ? agents.error : connection.error}
      action="接続アクセスの読み込み"
      onRetry={() => { agentsView.retry(); connectionView.retry(); }}
      retrying={agents.isFetching || connection.isFetching}
    />
  );
  if (agents.isPending || connection.isPending || agentsView.kind === "reconnecting" || connectionView.kind === "reconnecting") {
    return <p role="status" className="text-sm text-muted-foreground">アクセスを読み込み中…</p>;
  }
  const sourceId = connection.data?.config?.credentialConnectionId;
  const credentialId = typeof sourceId === "string" ? sourceId : endpoint.connectionId;
  return <section className="max-w-3xl space-y-4">
    <h2 className="text-lg font-semibold">アクセス</h2>
    {credentialId !== endpoint.connectionId && <p className="text-sm text-muted-foreground">これらの設定は、保存された AgentMail アカウントとそれを使用するすべての受信トレイに適用されます。</p>}
    <EmailConnectionAccess key={credentialId} companyId={endpoint.companyId} connectionId={credentialId} agents={agents.data ?? []} />
  </section>;
}

function Settings({
  endpointId,
  endpoint,
  avatarUrl,
}: {
  endpointId: string;
  endpoint: Awaited<ReturnType<typeof chatEndpointsApi.get>>;
  avatarUrl?: string;
}) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const resourcesQuery = useQuery({
    queryKey: queryKeys.chatEndpoints.resources(endpointId),
    queryFn: () => chatEndpointsApi.listResources(endpointId),
    enabled: endpoint.provider !== "speko",
    ...(endpoint.provider === "slack" || endpoint.provider === "telegram" ? liveChatQueryOptions : {}),
  });
  const resourcesView = useQueryView(resourcesQuery);
  const saveResources = useMutation({
    mutationFn: (resource: Pick<ChatEndpointResource, "id" | "enabled">) =>
      chatEndpointsApi.updateResources(endpointId, [resource]),
    onSuccess: (resources) =>
      queryClient.setQueryData(
        queryKeys.chatEndpoints.resources(endpointId),
        resources,
      ),
    onError: (error) =>
      pushToast({
        title: "送信先を更新できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });
  const updateEndpoint = useMutation({
    mutationFn: chatEndpointsApi.update.bind(null, endpointId),
    onSuccess: (next) =>
      queryClient.setQueryData(
        queryKeys.chatEndpoints.detail(endpointId),
        next,
      ),
    onError: (error) =>
      pushToast({
        title: "設定を更新できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });
  if (endpoint.provider === "speko") return null;
  const resources = resourcesQuery.data ?? [];
  const destinationResources = resources.filter((resource) =>
    isIndividuallyToggleableResource(endpoint.provider, resource.type),
  );
  const toggleResource = (resource: ChatEndpointResource, enabled: boolean) =>
    // A cached inventory must not overwrite another operator's unrelated edits.
    saveResources.mutate({ id: resource.id, enabled });
  return (
    <section className="max-w-3xl space-y-7">
      {endpoint.provider === "imessage-photon" && <p className="text-sm text-muted-foreground">{endpoint.photonAllocation === "shared" ? "共有 Photon プロジェクト · ダイレクトメッセージのみ。Photon で送信者を登録し、「アクセス」で Messages ID をリンクしてください。グループは有効化できません。" : "各グループを個別に有効化してください。エージェントの返信はそのグループ内の全員に表示されますが、作業を開始できるのは認可された送信者のみです。"}</p>}
      {endpoint.provider === "telegram" && (
        <TelegramSettingsSection
          botUsername={endpoint.botUsername}
          telegramTransport={endpoint.setup?.telegramTransport}
        />
      )}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">
          {endpoint.provider === "slack"
            ? "許可されたチャンネル"
            : endpoint.provider === "telegram"
              ? "許可されたチャットとグループ"
              : "送信先"}
        </h3>
        {resourcesView.kind === "error" ? <QueryErrorState size="inline" error={resourcesQuery.error} action={endpoint.provider === "slack" ? "チャンネルの読み込み" : endpoint.provider === "telegram" ? "チャットとグループの読み込み" : "送信先の読み込み"} onRetry={resourcesView.retry} retrying={resourcesView.isFetching} /> : resourcesQuery.isLoading || resourcesView.kind === "reconnecting" ? (
          <p className="text-sm text-muted-foreground">
            {endpoint.provider === "telegram" ? "チャットとグループを読み込み中…" : "送信先を読み込み中…"}
          </p>
        ) : destinationResources.length === 0 && endpoint.provider !== "slack" ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            {endpoint.provider === "telegram"
              ? `ここで有効にするには、Telegram のグループまたはフォーラムに @${endpoint.botUsername?.replace(/^@/, "") ?? "your_bot"} を追加してください。`
              : endpoint.provider === "imessage-photon"
                ? endpoint.photonAllocation === "shared"
                  ? "ダイレクトメッセージは自動的に有効になります。グループには専用の Photon 回線が必要です。"
                  : `ここで検出するには、Apple Messages グループに ${endpoint.botExternalId ?? "この番号"} を追加してメッセージを送信してください。`
                : "送信先はまだありません。"}
          </p>
        ) : (
          <div className={endpoint.provider === "slack" ? "space-y-1" : "divide-y divide-border border-y border-border"}>
            {destinationResources.map((resource) => (
              <div key={resource.id} className="py-3 space-y-3">
              <div className="flex items-center gap-3">
                <div className={cn("min-w-0 flex-1", ANALYTICS_MASK_CLASS)}>
                  <p className="truncate text-sm font-medium">
                    {resource.label}
                  </p>
                  {(resource.availability !== "available" || resource.detail) && <p className="text-xs text-muted-foreground">
                    {resource.availability === "available"
                      ? resource.detail
                      : "プロバイダー側で利用不可"}
                  </p>}
                  {resource.participants?.length ? <p className="mt-1 break-words text-xs text-muted-foreground">参加者: {resource.participants.join(", ")}</p> : null}
                </div>
                <ToggleSwitch
                  aria-label={`${resource.label} を有効化`}
                  checked={resource.enabled}
                  disabled={
                    endpoint.photonAllocation === "shared" ||
                    resource.availability !== "available" ||
                    saveResources.isPending
                  }
                  onCheckedChange={(enabled) =>
                    toggleResource(resource, enabled)
                  }
                />
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground">タスクのデフォルト設定</summary>
                <div className="pt-3"><ChatExecutionDefaults
                  companyId={endpoint.companyId}
                  value={resource.executionDefaults}
                  resource
                  onSave={async (executionDefaults) => {
                    const next = await chatEndpointsApi.updateResources(endpointId, [{ id: resource.id, executionDefaults }]);
                    queryClient.setQueryData(queryKeys.chatEndpoints.resources(endpointId), next);
                  }}
                /></div>
              </details>
              </div>
            ))}
            {endpoint.provider === "slack" && (
              <p className="py-3 text-sm text-muted-foreground">
                追加するには {endpoint.assignedAgentName} をチャンネルに招待してください
              </p>
            )}
          </div>
        )}
      </div>
      {endpoint.provider !== "github" && (
        <div className="space-y-3">
          <SettingToggle
            label="ダイレクトメッセージを許可"
            detail={
              endpoint.provider === "discord"
                ? "共有 Discord サーバーのプライバシー設定でもダイレクトメッセージを有効にする必要があります。"
                : undefined
            }
            checked={endpoint.allowDirectMessages ?? false}
            pending={updateEndpoint.isPending}
            onChange={(allowDirectMessages) =>
              updateEndpoint.mutate({ allowDirectMessages })
            }
          />
          {endpoint.provider === "slack" && (
            <SettingToggle
              label="チャンネルで @メンションを必須にする"
              detail="チャンネル内でこのボットとの会話を開始するには @メンションを必須にします。既存のスレッド内の返信やダイレクトメッセージでは @メンションは不要です。上の「ダイレクトメッセージを許可」が有効である必要があります。"
              checked={endpoint.requireAtMention ?? false}
              pending={updateEndpoint.isPending}
              onChange={(requireAtMention) =>
                updateEndpoint.mutate({ requireAtMention })
              }
            />
          )}
          {endpoint.provider === "microsoft-teams" && (
            <SettingToggle
              label="グループチャットを許可"
              detail="インストールされているグループチャットにボットが参加できるようになります。"
              checked={endpoint.allowGroupChats ?? false}
              pending={updateEndpoint.isPending}
              onChange={(allowGroupChats) =>
                updateEndpoint.mutate({ allowGroupChats })
              }
            />
          )}
        </div>
      )}
      {(endpoint.provider === "slack" || endpoint.provider === "telegram") && <ChatCommunicationInstructions
        key={endpoint.id}
        value={endpoint.communicationInstructions ?? ""}
        onSave={async (communicationInstructions) => {
          const next = await chatEndpointsApi.update(endpointId, { communicationInstructions });
          queryClient.setQueryData(queryKeys.chatEndpoints.detail(endpointId), next);
        }}
      />}
      {endpoint.provider === "telegram" && avatarUrl && (
        <TelegramAvatarSettings
          agentName={endpoint.assignedAgentName}
          botUsername={endpoint.botUsername}
          avatarUrl={avatarUrl}
        />
      )}
      {endpoint.provider === "slack" && <SlackSetupAdvanced label="Slack ツール"><SlackToolsSettings companyId={endpoint.companyId} endpointId={endpointId} /></SlackSetupAdvanced>}
    </section>
  );
}

function SettingToggle({
  label,
  detail,
  checked,
  pending,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  pending: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
      </div>
      <ToggleSwitch
        aria-label={label}
        checked={checked}
        disabled={pending}
        onCheckedChange={onChange}
      />
    </div>
  );
}

function Access({
  endpointId,
  allowUnlinked,
  endpoint,
}: {
  endpointId: string;
  allowUnlinked: boolean;
  endpoint: ChatEndpoint;
}) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [confirmationUrl, setConfirmationUrl] = useState<string | null>(null);
  const [joinCommandCopied, setJoinCommandCopied] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [confirmationFor, setConfirmationFor] = useState<string | null>(null);
  const joinCommand = `${endpoint.setup?.slackApp?.command ?? endpoint.setup?.command ?? "/paperclip"} connect`;
  const linksQuery = useQuery({
    queryKey: queryKeys.chatEndpoints.principals(endpointId),
    queryFn: () => chatEndpointsApi.listPrincipals(endpointId),
    refetchInterval: 5000,
  });
  const linksView = useQueryView(linksQuery);
  const updatePolicy = useMutation({
    mutationFn: (value: boolean) =>
      chatEndpointsApi.update(endpointId, { allowUnlinkedPeople: value }),
    onSuccess: (next) =>
      queryClient.setQueryData(
        queryKeys.chatEndpoints.detail(endpointId),
        next,
      ),
    onError: (error) => pushToast({ title: "アクセスを更新できませんでした", body: describeError(error).body, tone: "error" }),
  });
  const createIntent = useMutation({
    mutationFn: (principalId: string) =>
      chatEndpointsApi.createLinkIntent(endpointId, principalId),
    onSuccess: ({ confirmationUrl }) => {
      setConfirmationUrl(
        new URL(confirmationUrl, window.location.origin).toString(),
      );

    },
    onError: (error) =>
      pushToast({
        title: "ID リンクを作成できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });
  const revoke = useMutation({
    mutationFn: (principalId: string) =>
      chatEndpointsApi.revokeLink(endpointId, principalId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.chatEndpoints.principals(endpointId) }),
    onError: (error) => pushToast({ title: "アカウントの接続を解除できませんでした", body: describeError(error).body, tone: "error" }),
  });
  const links = linksQuery.data ?? [];
  return (
    <section className="max-w-3xl space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">メンバー</h2>
        {endpoint.provider === "telegram" && (
          <TelegramInviteDialog
            assignedAgentName={endpoint.assignedAgentName}
            botUsername={endpoint.botUsername}
          />
        )}
        {endpoint.provider === "imessage-photon" && (
          <Dialog>
            <DialogTrigger asChild><Button>メンバーを招待</Button></DialogTrigger>
            <DialogContent className={ANALYTICS_MASK_CLASS}>
              <DialogHeader>
                <DialogTitle>{endpoint.assignedAgentName} にテキスト送信するメンバーを招待</DialogTitle>
                <DialogDescription>
                  {endpoint.photonAllocation === "shared"
                    ? "まず Photon で各メンバーを登録してから、Paperclip で Messages ID をリンクしてください。"
                    : `会社のメンバーに ${endpoint.botExternalId ?? "この番号"} を共有して、${endpoint.assignedAgentName} にテキスト送信できるようにします。`}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <ol className="list-decimal space-y-3 pl-5">
                  {endpoint.photonAllocation === "shared" ? (
                    <>
                      <li>Photon プロジェクトの「Users」ページでメンバーを登録し、割り当てられた番号を取得します。</li>
                      <li>その割り当てられた番号宛に新しい iMessage を送信してもらいます。</li>
                      <li>ここ Paperclip でそのメンバー用の個人確認リンクを作成して共有し、サインインして確認してもらいます。</li>
                    </>
                  ) : (
                    <>
                      <li><span className="font-mono">{endpoint.botExternalId ?? "この Photon 番号"}</span> 宛に新しい iMessage を送信してもらいます。</li>
                      <li>ここ Paperclip でそのメンバー用の個人確認リンクを作成して共有し、サインインして確認してもらいます。</li>
                      <li>確認されると、送信されたテキストはすべて {endpoint.assignedAgentName} とのタスクを開始または継続します。</li>
                    </>
                  )}
                </ol>
                <div className="flex justify-end">
                  <Button
                    onClick={() => {
                      const instructions = endpoint.photonAllocation === "shared"
                        ? `iMessage で ${endpoint.assignedAgentName} にメッセージを送信: Photon への登録が完了したら、割り当てられた Photon 番号宛に新しい iMessage を送信し、共有された個人用の Paperclip 確認リンクを開いてアカウントを確認してください。`
                        : `iMessage で ${endpoint.botExternalId ?? "Photon 番号"} 宛に ${endpoint.assignedAgentName} へメッセージを送信してください。新しいメッセージを送信した後、共有された個人用の Paperclip 確認リンクを開いてアカウントを確認してください。`;
                      void copyTextToClipboard(instructions).then(
                        () => setInviteCopied(true),
                        () => pushToast({ title: "招待をコピーできませんでした", tone: "error" }),
                      );
                    }}
                  >
                    {inviteCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {inviteCopied ? "招待をコピーしました" : "招待をコピー"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
        {endpoint.provider === "slack" && <Dialog>
          <DialogTrigger asChild><Button>メンバーを招待</Button></DialogTrigger>
          <DialogContent className={ANALYTICS_MASK_CLASS}>
            <DialogHeader>
              <DialogTitle>{endpoint.assignedAgentName} と会話するメンバーを招待</DialogTitle>
              <DialogDescription>Slack ワークスペースのメンバーに以下の手順を共有してください。</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 text-sm">
              <ol className="list-decimal space-y-3 pl-5">
                <li>Slack で <code className="font-mono">{joinCommand}</code> を送信します。</li>
                <li>ボットのプライベートリンクを開き、Paperclip にサインインして Slack アカウントを確認します。</li>
                <li>この組織に初めて参加する場合は、アクセスをリクエストして管理者の承認を待ちます。</li>
              </ol>
              <p className="text-muted-foreground">確認リンクは個人専用で、15 分後に期限切れになります。</p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant="ghost" onClick={() => {
                  void copyTextToClipboard(joinCommand).then(() => setJoinCommandCopied(true), () => pushToast({ title: "コマンドをコピーできませんでした", tone: "error" }));
                }}>{joinCommandCopied ? <Check className="size-4" /> : <Copy className="size-4" />}{joinCommandCopied ? "コピーしました" : "コマンドをコピー"}</Button>
                <Button onClick={() => {
                  const workspace = endpoint.providerAccountId ? `https://app.slack.com/client/${encodeURIComponent(endpoint.providerAccountId)}` : "https://app.slack.com/";
                  void copyTextToClipboard(`Slack で ${endpoint.assignedAgentName} と話す: ${workspace}\n${joinCommand} を送信し、ボットのプライベートリンクを開いて Paperclip にサインインしてアカウントを確認してください。組織に初めて参加する場合は、管理者にアクセス承認をリクエストしてください。`).then(() => setInviteCopied(true), () => pushToast({ title: "招待をコピーできませんでした", tone: "error" }));
                }}>{inviteCopied ? <Check className="size-4" /> : <Copy className="size-4" />}{inviteCopied ? "招待をコピーしました" : "招待をコピー"}</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>}
      </div>
      <p className="text-sm text-muted-foreground">リンクされたアカウントを持つメンバーは、自身の Paperclip 権限を使用します。 <Link className="underline underline-offset-4" to="/company/settings/members">メンバーを管理</Link></p>
      {confirmationUrl && (
        <div className="space-y-2 border-y border-border py-3">
          <p className={cn("text-sm font-medium", ANALYTICS_MASK_CLASS)}>{confirmationFor ?? "このアカウント"} を確認</p>
          <p className="text-xs text-muted-foreground">本人のみに共有してください。本人がサインインして自分のアカウントを確認する必要があります。</p>
          <p className={cn("break-all text-xs text-muted-foreground", ANALYTICS_NO_CAPTURE_CLASS)}>
            {confirmationUrl}
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void copyTextToClipboard(confirmationUrl).then(
                () =>
                  pushToast({
                    title: "確認リンクをコピーしました",
                    tone: "success",
                  }),
                () =>
                  pushToast({
                    title: "リンクをコピーできませんでした",
                    body: "手動で選択してコピーしてください。",
                    tone: "error",
                  }),
              );
            }}
          >
            <Copy />
            リンクをコピー
          </Button>
        </div>
      )}
      <div className="space-y-2">
        {linksQuery.isPending || linksView.kind === "reconnecting" ? <p role="status" className="text-sm text-muted-foreground">メンバーを読み込み中…</p> : linksView.kind === "error" ? <QueryErrorState size="inline" error={linksQuery.error} action="メンバーの読み込み" onRetry={linksView.retry} retrying={linksView.isFetching} /> : links.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            リンクされたアカウントはまだありません。接続するメンバーを招待してください。
          </p>
        ) : (
          <div role="list" aria-label="メンバー" className="divide-y divide-border border-y border-border">
            {links.map((link) => (
              <div
                key={link.id}
                role="listitem"
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Avatar aria-hidden="true">
                    {link.paperclipUserImage && <AvatarImage src={link.paperclipUserImage} alt="" />}
                    <AvatarFallback>{deriveInitials(link.paperclipUserLabel ?? link.externalLabel)}</AvatarFallback>
                  </Avatar>
                  <div className={cn("min-w-0", ANALYTICS_MASK_CLASS)}>
                    <p className="truncate text-sm" title={link.paperclipUserLabel ?? link.externalLabel}>{link.paperclipUserLabel ?? link.externalLabel}</p>
                    {(link.status !== "linked" || link.externalLabel !== link.paperclipUserLabel) && <p className="text-xs text-muted-foreground">
                      {link.status === "revoked" ? "接続解除済み" : link.status === "linked"
                        ? link.externalLabel
                        : "アカウント確認待ち"}
                    </p>}
                  </div>
                </div>
                {link.status === "linked" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={revoke.isPending}
                    onClick={() => revoke.mutate(link.principalId)}
                  >
                    <Unlink />
                    接続解除
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={createIntent.isPending}
                    onClick={() => { setConfirmationUrl(null); setConfirmationFor(link.externalLabel); createIntent.mutate(link.principalId); }}
                  >
                    確認リンクを作成
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <SlackSetupAdvanced label="ゲストアクセス">
        <SettingToggle label="未リンクのユーザーを許可"
          detail="アカウントがリンクされていないユーザーも分離されたタスクを開始できます。アクションの承認、支出、アクセス管理はできません。分離環境が利用できない場合、リクエストは拒否されます。"
          checked={allowUnlinked} pending={updatePolicy.isPending} onChange={value => updatePolicy.mutate(value)} />
      </SlackSetupAdvanced>
      {endpoint.provider === "slack" && <SlackSetupAdvanced label="個人用 Slack 検索"><SlackSearchAccess companyId={endpoint.companyId} endpointId={endpointId} /></SlackSetupAdvanced>}
    </section>
  );
}

function Conversations({
  endpointId,
  provider,
}: {
  endpointId: string;
  provider: ChatProvider;
}) {
  const query = useQuery({
    queryKey: queryKeys.chatEndpoints.conversations(endpointId),
    queryFn: () => chatEndpointsApi.listConversations(endpointId),
    ...liveChatQueryOptions,
  });
  const view = useQueryView(query);
  return (
    <section className="space-y-4">
      {query.isPending || view.kind === "reconnecting" ? <p role="status" className="text-sm text-muted-foreground">会話を読み込み中…</p> : view.kind === "error" ? (
        <QueryErrorState error={query.error} action="会話の読み込み" onRetry={view.retry} retrying={view.isFetching} />
      ) : <ChatConversationList rows={query.data ?? []} provider={provider} />}
    </section>
  );
}

function Activity({
  endpointId,
  endpoint,
}: {
  endpointId: string;
  endpoint: Awaited<ReturnType<typeof chatEndpointsApi.get>>;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [removeOpen, setRemoveOpen] = useState(false);
  const [resolutionItem, setResolutionItem] = useState<ChatActivityItem | null>(
    null,
  );
  const [cursors, setCursors] = useState<Array<string | undefined>>([undefined]);
  const cursor = cursors[cursors.length - 1];
  useEffect(() => setCursors([undefined]), [endpointId]);
  const query = useQuery({
    queryKey: [...queryKeys.chatEndpoints.activity(endpointId), cursor ?? null],
    queryFn: () => chatEndpointsApi.listActivityPage(endpointId, cursor),
    ...liveChatQueryOptions,
    refetchInterval: cursor ? false : liveChatQueryOptions.refetchInterval,
  });
  const view = useQueryView(query);
  const activityLoaded = view.kind === "ready" || view.kind === "stale";
  const calls = useSpekoCallHistory(endpoint.companyId, endpointId, endpoint.provider === "speko" && !cursor);
  const replay = useMutation({
    mutationFn: (item: ChatActivityItem) =>
      item.kind === "publication"
        ? chatEndpointsApi.replayPublication(endpointId, item.id)
        : chatEndpointsApi.replayDelivery(endpointId, item.id),
    onSuccess: async (_result, item) => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.chatEndpoints.activity(endpointId),
      });
      pushToast({
        title: `${item.kind === "publication" ? "送信" : "配信"}をリプレイキューに追加しました`,
        tone: "success",
      });
    },
    onError: (error) =>
      pushToast({
        title: "アクティビティをリプレイできませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });
  const resolveActivity = useMutation({
    mutationFn: (input: {
      item: ChatActivityItem;
      action: "mark_delivered" | "retry_anyway" | "cancel";
    }) => {
      if (input.item.kind === "publication") {
        return chatEndpointsApi.resolvePublication(
          endpointId,
          input.item.id,
          input.action,
          input.item.fileTransfer
            ? {
                phase: input.item.fileTransfer.phase,
                version: input.item.fileTransfer.version,
              }
            : undefined,
        );
      }
      return chatEndpointsApi.resolveAction(
        endpointId,
        input.item.id,
        input.action,
      );
    },
    onSuccess: async (_result, input) => {
      setResolutionItem(null);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.chatEndpoints.activity(endpointId),
      });
      pushToast({
        title:
          input.item.actionType === "slash_task_start" &&
          input.action === "retry_anyway"
            ? "タスク開始を再試行しました"
            : input.item.actionType === "slash_task_start"
              ? "タスク開始をキャンセルしました"
              : input.item.actionType === "provider_effect" &&
                  input.action === "mark_delivered"
                ? "プロバイダー返信を配信済みとしてマークしました"
                : input.item.actionType === "provider_effect" &&
                    input.action === "retry_anyway"
                  ? "プロバイダー返信を再試行しました"
                  : input.item.actionType === "provider_effect"
                    ? "プロバイダー返信をキャンセルしました"
                    : input.action === "mark_delivered"
                      ? "送信を配信済みとしてマークしました"
                      : input.action === "retry_anyway"
                        ? "送信を再試行キューに追加しました"
                        : "送信をキャンセルしました",
        tone: "success",
      });
    },
    onError: (error) =>
      pushToast({
        title: "アクティビティを解決できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });
  const lifecycle = useMutation({
    mutationFn: async (action: "pause" | "resume" | "remove") =>
      endpoint.provider === "agentmail"
        ? emailApi.control(endpointId, action)
        : chatEndpointsApi.setup(endpointId, { action }),
    onSuccess: async (next, action) => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.chatEndpoints.list(next.companyId),
      });
      if (endpoint.provider === "agentmail") {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["email-inboxes", next.companyId] }),
          queryClient.invalidateQueries({ queryKey: queryKeys.chatEndpoints.detail(endpointId) }),
        ]);
      }
      if (action === "remove") {
        navigate("/apps");
        return;
      }
      if (endpoint.provider !== "agentmail") queryClient.setQueryData(queryKeys.chatEndpoints.detail(endpointId), next);
      pushToast({
        title: action === "pause" ? "接続を一時停止しました" : "接続を再開しました",
        tone: "success",
      });
    },
    onError: (error) =>
      pushToast({
        title: "接続を更新できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });
  const rows = query.data?.items ?? [];
  // Calls use their own caller-authorized API and appear once in recent activity.
  // Older connection-event pages retain the existing cursor contract.
  const activityEntries = [
    ...(view.kind !== "error" ? rows.map(item => ({ kind: "connection" as const, id: `connection:${item.id}`, createdAt: item.createdAt, item })) : []),
    ...(!cursor && !calls.error ? calls.entries.map(entry => ({ kind: "call" as const, id: `call:${entry.session.id}`, createdAt: entry.session.createdAt, entry })) : []),
    ...(!cursor && !calls.incomingError ? calls.unapprovedCalls.map(call => ({ kind: "unapproved_call" as const, id: `unapproved:${call.id}`, createdAt: call.createdAt, call })) : []),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));

  const { status } = endpoint;
  const health = connectionHealthPresentation(endpoint);
  const lifecycleAction = lifecycle.variables;
  const callbackSurfaceRows = endpoint.setup?.callbackSurfaces
    ? ([
        ["Events API", endpoint.setup.callbackSurfaces.events],
        ["Interactivity", endpoint.setup.callbackSurfaces.interactivity],
        ["Slash command", endpoint.setup.callbackSurfaces.slashCommands],
      ] as const)
    : [];
  return (
    <section className="space-y-5" aria-label="接続アクティビティ">
      <h2 className="text-lg font-semibold">接続アクティビティ</h2>
      {((status !== "active" && health.message) || health.error) && (
        <div
          className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${status === "attention" || status === "revoked" ? "border-destructive/40 bg-destructive/5 text-destructive" : "border-border bg-muted/30 text-foreground"}`}
        >
          {(status === "attention" || status === "revoked") && (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div>
            {health.message && <p>{health.message}</p>}
            {health.previousHealth && (
              <p className="mt-1 text-xs opacity-80">
                <span className="font-medium">前回報告されたヘルス:</span>{" "}
                {health.previousHealth}
              </p>
            )}
            {health.error && (
              <p className="mt-1 text-xs opacity-80">
                <span className="font-medium">{health.errorLabel}:</span>{" "}
                {health.error}
              </p>
            )}
          </div>
        </div>
      )}
      <details className="group rounded-lg border border-border">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-medium chat-connection-health-summary">
          <span>接続ヘルスと操作</span>
          <span className="flex items-center gap-2">
            {endpoint.setup?.callbacksNeedUpdate && <span className="text-xs text-(--status-task-blocked)">コールバック URL に確認が必要です</span>}
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <div className="space-y-5 border-t border-border p-4">
      {endpoint.provider === "slack" && callbackSurfaceRows.length > 0 && (
        <div
          className="space-y-3 text-sm"
        >
          <p className="font-medium">Slack コールバックヘルス</p>
          <p className="text-xs text-muted-foreground">
            {endpoint.setup?.callbacksNeedUpdate
              ? "Slack コールバック URL の更新が必要です。現在の App Manifest を保存してから、Events、Interactivity、登録済みコマンドを再度実行してください。"
              : "Slack が正常に呼び出した後、Paperclip は各コールバックサーフェスを個別に記録します。"}
          </p>
          <div className="divide-y divide-border border-y border-border">
            {callbackSurfaceRows.map(([label, surface]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <p className="text-xs font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">
                  {surface.status === "current"
                    ? "最新"
                    : surface.status === "stale"
                      ? "古い URL"
                      : "未観測"}
                </p>
                {surface.observedAt && (
                  <p className="text-xs text-muted-foreground">
                    最終観測{" "}
                    <time
                      dateTime={surface.observedAt}
                      title={surface.observedAt}
                      className="font-mono"
                    >
                      {formatDateTime(surface.observedAt, {
                        includeSeconds: true,
                      })}
                    </time>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {status !== "archived" && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            {status === "active" && (
              <Button
                variant="outline"
                disabled={lifecycle.isPending}
                onClick={() => lifecycle.mutate("pause")}
              >
                {lifecycle.isPending && lifecycleAction === "pause" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Pause />
                )}
                一時停止
              </Button>
            )}
            {status === "paused" && (
              <Button
                variant="outline"
                disabled={lifecycle.isPending}
                onClick={() => lifecycle.mutate("resume")}
              >
                {lifecycle.isPending && lifecycleAction === "resume" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Play />
                )}
                再開
              </Button>
            )}
            {[
              "active",
              "paused",
              "attention",
              "revoked",
              "draft",
              "verifying",
            ].includes(status) && (
              <Button
                variant="outline"
                disabled={lifecycle.isPending}
                onClick={() =>
                  navigate(
                    endpoint.provider === "agentmail" && status !== "draft" && status !== "verifying"
                      ? `/apps/chat/${endpoint.id}/settings`
                      : `/apps/chat/connect?provider=${endpoint.provider}&purpose=chat&resume=${endpoint.id}${status === "draft" || status === "verifying" ? "" : "&reconnect=1"}`,
                  )
                }
              >
                <RefreshCw />
                {status === "draft" || status === "verifying"
                  ? "セットアップを完了"
                  : "再接続"}
              </Button>
            )}
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={lifecycle.isPending}
              onClick={() => setRemoveOpen(true)}
            >
              <Trash2 />
              接続を削除
            </Button>
          </div>
          {status !== "draft" && status !== "verifying" && (
            <p className="text-xs text-muted-foreground">
              {providerLifecycleGuidance[endpoint.provider].reconnect}
            </p>
          )}
        </div>
      )}
        </div>
      </details>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">最近のアクティビティ</h3>
          {endpoint.provider === "speko" && !cursor && <Button size="sm" variant="ghost" onClick={() => { void query.refetch(); calls.onRetry(); }} disabled={query.isFetching || calls.loading}>更新</Button>}
        </div>
        {endpoint.provider === "agentmail" && rows.some((item) => item.kind === "publication" && item.status === "delivery_unknown") && (
          <p className="text-sm text-muted-foreground">
            未確認のメール配信を{" "}
            <Link to={`/apps/chat/${endpointId}/conversations`} className="underline underline-offset-4">会話のタスク</Link>で確認してください。
          </p>
        )}
        <div className="divide-y divide-border border-y border-border">
          {(query.isLoading || view.kind === "reconnecting" || calls.loading) && (
            <div className="flex items-center gap-2 py-5 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              アクティビティを読み込み中…
            </div>
          )}
          {view.kind === "error" && (
            <div className="py-4">
              <QueryErrorState
                error={query.error}
                action="接続アクティビティの読み込み"
                onRetry={view.retry}
                retrying={view.isFetching}
              />
            </div>
          )}
          {endpoint.provider === "speko" && !cursor && [
            calls.error && `通話アクティビティを読み込めませんでした。 ${calls.error}`,
            calls.incomingError && `未承認の通話を読み込めませんでした。 ${calls.incomingError}`,
            calls.endError && `通話を終了できませんでした。 ${calls.endError}`,
          ].filter(Boolean).map((message) => <div key={String(message)} className="flex flex-wrap items-center justify-between gap-3 py-4"><p role="alert" className="text-sm text-destructive">{message}</p><Button size="sm" variant="outline" onClick={calls.onRetry}>通話を再試行</Button></div>)}
          {activityEntries.map(entry => {
            if (entry.kind === "call") return <SpekoCallActivityItem key={entry.id} entry={entry.entry} presentation="activity" onEnd={calls.onEnd} ending={calls.endingSessionId === entry.entry.session.id} />;
            if (entry.kind === "unapproved_call") return <SpekoUnapprovedCallActivityItem key={entry.id} call={entry.call} presentation="activity" />;
            const item = entry.item;
            return (
              <div
                key={entry.id}
                data-activity-kind="connection"
                className="flex items-start gap-3 px-2 py-3 transition-colors hover:bg-accent/50"
              >
                <span className="mt-0.5 text-muted-foreground" aria-hidden="true">
                  {item.kind === "delivery" ? <ArrowDownLeft className="size-4" /> : item.kind === "publication" ? <ArrowUpRight className="size-4" /> : <ActivityIcon className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="min-w-0 flex-1 text-sm font-medium">{item.summary}</p>
                    <StatusBadge status={item.status} />
                    <time dateTime={item.createdAt} title={item.createdAt} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {formatDateTime(item.createdAt, { includeSeconds: true })}
                    </time>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{activityKindLabels[item.kind]}</p>
                  {item.fileTransfer && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.fileTransfer.filename} —{" "}
                      {item.fileTransfer.phase.replaceAll("_", " ")}
                    </p>
                  )}
                  {item.detail && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {activityDetailLabel(item)}:
                      </span>{" "}
                      {item.detail}
                    </p>
                  )}
                </div>
                {endpoint.provider !== "agentmail" && isReplayEligible(item) && (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`失敗した${activityKindLabels[item.kind]}をリプレイ`}
                    disabled={replay.isPending}
                    onClick={() => replay.mutate(item)}
                  >
                    {replay.isPending && replay.variables?.id === item.id ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <RefreshCw />
                    )}
                    リプレイ
                  </Button>
                )}
                {endpoint.provider !== "agentmail" && isResolutionEligible(item) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setResolutionItem(item)}
                  >
                    解決
                  </Button>
                )}
              </div>
            );
          })}
          {activityLoaded && !calls.loading && !calls.error && !calls.incomingError && activityEntries.length === 0 && (
            <p className="py-5 text-sm text-muted-foreground">
              接続アクティビティはまだありません。
            </p>
          )}
        </div>
      </div>
      <nav aria-label="アクティビティのページネーション" className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">{cursors.length} ページ</span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={cursors.length === 1 || query.isFetching} onClick={() => setCursors((pages) => pages.slice(0, -1))}>前へ</Button>
          <Button size="sm" variant="outline" disabled={!query.data?.nextCursor || query.isFetching || view.kind === "error"} onClick={() => { if (query.data?.nextCursor) setCursors((pages) => [...pages, query.data.nextCursor!]); }}>次へ</Button>
        </div>
      </nav>
      <AlertDialog
        open={resolutionItem !== null}
        onOpenChange={(open) => !open && setResolutionItem(null)}
      >
        <AlertDialogContent className={ANALYTICS_MASK_CLASS}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {resolutionItem?.actionType === "slash_task_start"
                ? "未確認のタスク開始を解決"
                : resolutionItem?.actionType === "provider_effect"
                  ? "未確認のプロバイダー返信を解決"
                  : "未確認の配信を解決"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {resolutionItem?.actionType === "slash_task_start"
                ? "Paperclip は Slack にタスク開始を要求した後の確認を受信できませんでした。まず Slack を確認してください。再試行すると重複した開始メッセージとタスクが作成される場合があります。"
                : resolutionItem?.actionType === "provider_effect"
                  ? "Paperclip はこのプロバイダー返信を送信した後の確認を受信できませんでした。まずプロバイダー側を確認してください。配信済みとしてマークすると保留中の Paperclip 状態変更が適用され、再試行すると重複メッセージが作成される場合があります。"
                  : resolutionItem
                    ? activityResolutionDescription(resolutionItem)
                    : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:flex-wrap">
            <AlertDialogCancel disabled={resolveActivity.isPending}>
              未解決のままにする
            </AlertDialogCancel>
            {resolutionItem &&
              activityResolutionActions(resolutionItem).includes("cancel") && (
                <Button
                  variant="outline"
                  disabled={resolveActivity.isPending}
                  onClick={() =>
                    resolutionItem &&
                    resolveActivity.mutate({
                      item: resolutionItem,
                      action: "cancel",
                    })
                  }
                >
                  {resolutionItem.actionType === "slash_task_start"
                    ? "タスク開始をキャンセル"
                    : resolutionItem.actionType === "provider_effect"
                      ? "プロバイダー返信をキャンセル"
                      : resolutionItem.fileTransfer
                        ? "ファイル転送をキャンセル"
                        : "送信をキャンセル"}
                </Button>
              )}
            {resolutionItem &&
              activityResolutionActions(resolutionItem).includes(
                "retry_anyway",
              ) && (
                <Button
                  variant="outline"
                  disabled={resolveActivity.isPending}
                  onClick={() =>
                    resolutionItem &&
                    resolveActivity.mutate({
                      item: resolutionItem,
                      action: "retry_anyway",
                    })
                  }
                >
                  {resolutionItem.fileTransfer
                    ? "ファイル通知を再試行"
                    : "強制的に再試行"}
                </Button>
              )}
            {resolutionItem &&
              activityResolutionActions(resolutionItem).includes(
                "mark_delivered",
              ) && (
                <AlertDialogAction
                  disabled={resolveActivity.isPending}
                  onClick={(event) => {
                    event.preventDefault();
                    if (resolutionItem) {
                      resolveActivity.mutate({
                        item: resolutionItem,
                        action: "mark_delivered",
                      });
                    }
                  }}
                >
                  配信済みとしてマーク
                </AlertDialogAction>
              )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent className={ANALYTICS_MASK_CLASS}>
          <AlertDialogHeader>
            <AlertDialogTitle>この接続を削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              {endpoint.assignedAgentName} は {providerNames[endpoint.provider]} から新しい作業を受信しなくなります。既存の Paperclip タスクは引き続き利用できます。{" "}
              {providerLifecycleGuidance[endpoint.provider].remove}
              {endpoint.provider === "slack" && (
                <> Slack アプリを管理または削除するには、<a
                  href={endpoint.setup?.slackRegistration?.managementUrl ?? "https://api.slack.com/apps"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >Slack アプリ設定を開いてください</a>。</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={lifecycle.isPending}
              onClick={() => lifecycle.mutate("remove")}
            >
              {lifecycle.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              接続を削除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
