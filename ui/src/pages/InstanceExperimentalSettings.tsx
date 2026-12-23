import { uiStyle } from "@/lib/ui-refresh";
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowUpRight, FlaskConical, Lock, Play } from "lucide-react";
import { Link } from "@/lib/router";
import type {
  InstanceExperimentalSettings,
  InstanceExperimentalSettingsWithManaged,
  InstanceFeatureKey,
  ManagedSettingMetadata,
  PatchInstanceExperimentalSettings,
} from "@paperclipai/shared";
import { experimentalSettingKey } from "@paperclipai/shared";
import { instanceSettingsApi } from "@/api/instanceSettings";
import { isQueryViewSettled, QueryErrorState, useQueryView } from "@/components/QueryView";
import { useHiddenSettings } from "@/hooks/useHiddenSettings";
import { usePageContentReady } from "@/hooks/usePageContentReady";
import { getWorktreeInstanceId, isWorktreeRuntime } from "../lib/worktree-branding";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { queryKeys } from "../lib/queryKeys";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExperimentalSettingCard } from "@/components/ExperimentalSettingCard";
import { LegacyUiSetting } from "@/components/LegacyUiSetting";
import { ClassicWorkspaceSetting } from "@/components/ClassicWorkspaceSetting";
import { describeError } from "@/api/errors";

type WorktreeRunExecutionDisplayState =
  | { kind: "off" }
  | { kind: "armed"; activatedAt: string }
  | { kind: "fail_closed"; reason: "missing_cutoff" | "missing_instance_id" | "instance_mismatch" };

/**
 * Mirror of the server's `resolveWorktreeRunExecutionActivation` fail-closed
 * ladder (server/src/services/instance-settings.ts) so the card never claims a
 * copied/legacy row is arming execution. The derived fields are display-only —
 * the PATCH the toggle sends still writes just the boolean.
 */
function resolveWorktreeRunExecutionDisplayState(
  settings:
    | Pick<
        InstanceExperimentalSettings,
        | "enableWorktreeRunExecution"
        | "worktreeRunExecutionActivatedAt"
        | "worktreeRunExecutionActivationInstanceId"
      >
    | undefined,
  currentInstanceId: string | null,
): WorktreeRunExecutionDisplayState {
  if (settings?.enableWorktreeRunExecution !== true) return { kind: "off" };
  if (!settings.worktreeRunExecutionActivatedAt) return { kind: "fail_closed", reason: "missing_cutoff" };
  if (!currentInstanceId) return { kind: "fail_closed", reason: "missing_instance_id" };
  if (settings.worktreeRunExecutionActivationInstanceId !== currentInstanceId) {
    return { kind: "fail_closed", reason: "instance_mismatch" };
  }
  return { kind: "armed", activatedAt: settings.worktreeRunExecutionActivatedAt };
}

function formatActivationTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

// PAP-11233: keep Conference Room code intact, but hide the user-facing opt-in for now.
const SHOW_CONFERENCE_ROOM_EXPERIMENTAL_SETTING = false;

function ManagedByCloudBadge() {
  return (
    <Badge variant="outline" className="max-w-full whitespace-normal text-muted-foreground">
      <Lock aria-hidden="true" />
      Paperclip Cloud により管理
    </Badge>
  );
}

function ExperimentalToggleCard({
  title,
  heading,
  description,
  footnote,
  action,
  checked,
  onCheckedChange,
  disabled,
  settingKey,
  managed,
  ariaLabel,
}: {
  title: string;
  heading?: "h2" | "h3";
  description: string;
  footnote?: ReactNode;
  action?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled: boolean;
  /** Flag key backing this card; operator-hidden keys render nothing. */
  settingKey: InstanceFeatureKey;
  managed?: ManagedSettingMetadata;
  ariaLabel: string;
}) {
  const { hidden: hiddenSettings } = useHiddenSettings();
  const isManaged = managed?.managed === true;
  if (hiddenSettings.has(experimentalSettingKey(settingKey))) return null;
  return (
    <ExperimentalSettingCard
      id={`experimental-${settingKey}`}
      title={title}
      heading={heading}
      badge={isManaged ? <ManagedByCloudBadge /> : null}
      toggle={
        <ToggleSwitch
          checked={checked}
          onCheckedChange={(next) => {
            if (isManaged) return;
            onCheckedChange(next);
          }}
          disabled={disabled || isManaged}
          aria-label={ariaLabel}
        />
      }
    >
      <p>{description}</p>
      {footnote ? <p className="text-xs">{footnote}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </ExperimentalSettingCard>
  );
}

export function InstanceExperimentalSettings() {
  const { setBreadcrumbs } = useBreadcrumbs();
  const queryClient = useQueryClient();
  const { hidden: hiddenSettings } = useHiddenSettings();
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumbs([
      { label: "設定", href: "/company/settings" },
      { label: "実験的機能" },
    ]);
  }, [setBreadcrumbs]);

  const experimentalQuery = useQuery({
    queryKey: queryKeys.instance.experimentalSettings,
    queryFn: () => instanceSettingsApi.getExperimental(),
  });
  const experimentalView = useQueryView(experimentalQuery);
  const isWaitingForExperimental =
    experimentalQuery.isLoading || !isQueryViewSettled(experimentalView.kind);
  usePageContentReady(!isWaitingForExperimental);

  const toggleMutation = useMutation<
    InstanceExperimentalSettingsWithManaged,
    Error,
    PatchInstanceExperimentalSettings,
    { previousSettings?: InstanceExperimentalSettingsWithManaged }
  >({
    mutationFn: async (patch: PatchInstanceExperimentalSettings) =>
      instanceSettingsApi.updateExperimental(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.instance.experimentalSettings });
      const previousSettings = queryClient.getQueryData<InstanceExperimentalSettingsWithManaged>(
        queryKeys.instance.experimentalSettings,
      );
      if (previousSettings) {
        queryClient.setQueryData<InstanceExperimentalSettingsWithManaged>(
          queryKeys.instance.experimentalSettings,
          { ...previousSettings, ...patch },
        );
      }
      return { previousSettings };
    },
    onSuccess: async (updatedSettings) => {
      setActionError(null);
      queryClient.setQueryData(queryKeys.instance.experimentalSettings, updatedSettings);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.instance.experimentalSettings }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adapters.all }),
        queryClient.invalidateQueries({ queryKey: ["built-in-agents"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.health }),
        queryClient.invalidateQueries({ queryKey: ["apps"] }),
      ]);
    },
    onError: (error, _patch, context) => {
      if (context?.previousSettings) {
        queryClient.setQueryData(queryKeys.instance.experimentalSettings, context.previousSettings);
      }
      setActionError(describeError(error).body);
    },
  });

  const header = (
    <header className="space-y-4">
      <div className="flex items-center gap-2">
        <FlaskConical aria-hidden="true" className="size-5 text-muted-foreground" />
        <h1 id="experimental-heading" className="text-section font-semibold tracking-title">実験的機能</h1>
      </div>
      <div
        role="alert"
        className={`rounded-2xl border ${uiStyle("border-amber-500/30 bg-amber-500/5", "border-warning/30 bg-warning-surface")} px-4 py-3`}
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className={uiStyle("mt-0.5 h-4 w-4 shrink-0 text-amber-700", "mt-0.5 h-4 w-4 shrink-0 text-warning")} />
          <div className="space-y-1 text-sm">
            <p className="text-balance font-semibold text-foreground">実験的機能は予告なく動作しなくなる場合があります。</p>
            <p className="text-pretty text-foreground/80">
              これらの機能はオプトインであり、互換性の保証はありません。予告なく変更、破損、または削除される可能性があります。重要なワークフローや本番ワークフローでの依存は避けてください。
            </p>
          </div>
        </div>
      </div>
    </header>
  );

  const personalSettings = (
    <>
      <LegacyUiSetting />
      <ClassicWorkspaceSetting />
    </>
  );

  if (isWaitingForExperimental || experimentalView.kind === "error") {
    return (
      <div className="max-w-6xl space-y-6">
        {header}
        <section className="space-y-3" aria-labelledby="experimental-heading">
          {personalSettings}
          {isWaitingForExperimental ? (
            <div className="text-sm text-muted-foreground">実験的設定を読み込み中...</div>
          ) : (
            <QueryErrorState
              size="page"
              error={experimentalQuery.error}
              action="実験的設定の読み込み"
              onRetry={experimentalView.retry}
              retrying={experimentalView.isFetching}
            />
          )}
        </section>
      </div>
    );
  }

  const inWorktree = isWorktreeRuntime();
  // Present only on cloud-managed instances: keys the managed overlay controls
  // render locked with the "Managed by Paperclip Cloud" badge. Self-hosted
  // responses carry no `managedKeys`, so every card stays editable.
  const managedKeys = experimentalQuery.data?.managedKeys ?? {};
  const enableWorktreeRunExecution = experimentalQuery.data?.enableWorktreeRunExecution === true;
  const worktreeRunExecutionManaged = managedKeys.enableWorktreeRunExecution?.managed === true;
  const worktreeRunExecutionState = resolveWorktreeRunExecutionDisplayState(
    experimentalQuery.data,
    getWorktreeInstanceId(),
  );
  const enableEnvironments = experimentalQuery.data?.enableEnvironments === true;
  const enableNativeRunner = experimentalQuery.data?.enableNativeRunner === true;
  const enableChatConnectors = experimentalQuery.data?.enableChatConnectors === true;
  const enableManagedSandboxOnly = experimentalQuery.data?.enableManagedSandboxOnly === true;
  const enableIsolatedWorkspaces = experimentalQuery.data?.enableIsolatedWorkspaces === true;
  const enableIsolatedWorkspacesByDefault =
    experimentalQuery.data?.enableIsolatedWorkspacesByDefault === true;
  // Streamlined left navigation is now the standard sidebar (PAP-12472); the
  // experimental opt-out was retired, so it no longer surfaces a toggle here.
  const enableStreamlinedUi = experimentalQuery.data?.enableStreamlinedUi !== false;
  const enableConferenceRoomChat = experimentalQuery.data?.enableConferenceRoomChat === true;
  const enableClassicTaskInterface = experimentalQuery.data?.enableClassicTaskInterface === true;
  const enableIssuePlanDecompositions =
    experimentalQuery.data?.enableIssuePlanDecompositions === true;
  const enableExperimentalFileViewer =
    experimentalQuery.data?.enableExperimentalFileViewer === true;
  const enableExternalObjects = experimentalQuery.data?.enableExternalObjects === true;
  const enableBuiltInAgents = experimentalQuery.data?.enableBuiltInAgents === true;
  const enableBetaSkills = experimentalQuery.data?.enableBetaSkills === true;
  const enableSummaries = experimentalQuery.data?.enableSummaries === true;
  const enableStatusCards = experimentalQuery.data?.enableStatusCards === true;
  const enableRecords = experimentalQuery.data?.enableRecords === true;
  const summariesManaged = managedKeys.enableSummaries?.managed === true;
  const statusCardsManaged = managedKeys.enableStatusCards?.managed === true;
  const statusCardsBlockedByManagedSummaries = summariesManaged && !enableSummaries;
  const summariesRequiredByManagedStatusCards = statusCardsManaged && enableStatusCards;
  const enableDecisions = experimentalQuery.data?.enableDecisions === true;
  const enableInteractiveDecisionViews =
    experimentalQuery.data?.enableInteractiveDecisionViews === true;
  const enableResponsibilities = experimentalQuery.data?.enableResponsibilities === true;
  const enableGoalsSidebarLink = experimentalQuery.data?.enableGoalsSidebarLink === true;
  const enableServerInfoDebugView = experimentalQuery.data?.enableServerInfoDebugView === true;
  const enablePaperclipDeveloperMode =
    experimentalQuery.data?.enablePaperclipDeveloperMode === true;
  const enableSimplifiedEnglishInteractions =
    experimentalQuery.data?.enableSimplifiedEnglishInteractions === true;
  const enableFirstTaskPlanProposal =
    experimentalQuery.data?.enableFirstTaskPlanProposal === true;
  const enableCloudTrialInference =
    experimentalQuery.data?.enableCloudTrialInference === true;
  const enableCodeMode = experimentalQuery.data?.enableCodeMode === true;
  const autoRestartDevServerWhenIdle = experimentalQuery.data?.autoRestartDevServerWhenIdle === true;
  const isVisible = (key: InstanceFeatureKey) => !hiddenSettings.has(experimentalSettingKey(key));
  const showWorktreeRunExecution = inWorktree && isVisible("enableWorktreeRunExecution");
  const showDeveloperSection = showWorktreeRunExecution || ([
    "autoRestartDevServerWhenIdle",
    "enableManagedSandboxOnly",
    "enablePaperclipDeveloperMode",
    "enableServerInfoDebugView",
    "enableIssuePlanDecompositions",
  ] satisfies InstanceFeatureKey[]).some(isVisible);
  const showLegacySection = isVisible("enableClassicTaskInterface") || isVisible("enableGoalsSidebarLink");
  return (
    <div className="max-w-6xl space-y-6">
      {header}
      <section className="space-y-3" aria-labelledby="experimental-heading">
        {personalSettings}
        {actionError && (
          <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {actionError}
          </div>
        )}

        <ExperimentalToggleCard
          title="エリアと責務ダッシュボード"
          description="従来のダッシュボードを、関心のあるエリアと各エリアで担当する責務を中心としたダッシュボードに置き換えます。エージェントがインタビューを通じて作成でき、変更はいつでも元に戻せます。"
          footnote="オフにすると従来のダッシュボードに戻ります。エリアと責務のデータは保持されます。"
          checked={enableResponsibilities}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableResponsibilities: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableResponsibilities"
          managed={managedKeys.enableResponsibilities}
          ariaLabel="エリアと責務ダッシュボードの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="ベータスキル"
          description="エージェントがPaperclipコアスキルのベータ版をピン留めできるようにします。無効にすると、保存されたピン留めを削除せずにすべてのエージェントをデフォルトのライブスキルに戻します。"
          checked={enableBetaSkills}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableBetaSkills: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableBetaSkills"
          managed={managedKeys.enableBetaSkills}
          ariaLabel="ベータスキルの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="組み込みエージェント"
          description="組み込みロスターバッジ、組み込みエージェントタブ、組み込みエージェント設定コントロールなど、Paperclip管理の組み込みエージェント画面を表示します。"
          checked={enableBuiltInAgents}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableBuiltInAgents: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableBuiltInAgents"
          managed={managedKeys.enableBuiltInAgents}
          ariaLabel="組み込みエージェントの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="チャットコネクター"
          description="エージェントをSlack、Discord、Microsoft Teams、Telegramの会話に接続します。"
          footnote="オフにすると実験的なチャット設定と接続タスクコントロールが非表示になります。既存のチャット接続は引き続き動作します。AgentMail、GitHubレビューボット、ツールコネクターには影響しません。"
          checked={enableChatConnectors}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableChatConnectors: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableChatConnectors"
          managed={managedKeys.enableChatConnectors}
          ariaLabel="チャットコネクターの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Cloud スターター推論"
          description="新しいCloudワークスペースで、ユーザーにモデルプロバイダーの接続を求める前に、最初のエージェントをすぐに開始できるようにします（サーバープロキシ経由の OpenCode / GPT-6 Luna）。"
          checked={enableCloudTrialInference}
          onCheckedChange={(checked) =>
            toggleMutation.mutate({ enableCloudTrialInference: checked })
          }
          disabled={toggleMutation.isPending}
          settingKey="enableCloudTrialInference"
          managed={managedKeys.enableCloudTrialInference}
          ariaLabel="Cloud スターター推論の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Code Mode"
          description="サンドボックス化された run_paperclip_script ツールを Paperclip Runner エージェントに公開し、複数の Paperclip やコネクターのツール呼び出し、ペイロードのフィルタリング、結果の集約を1つのJavaScriptステップで構成できるようにします。"
          footnote="オフにするとエージェントのツール定義から run_paperclip_script が非表示になり、新しいスクリプト実行が拒否されます。"
          checked={enableCodeMode}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableCodeMode: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableCodeMode"
          managed={managedKeys.enableCodeMode}
          ariaLabel="Code Modeの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="受信トレイ + タスクリスト統合"
          description="クラシックワークスペースで、受信トレイをタスクに統合します。1つのタスク行に未読バッジが表示され、ビューメニューからすべての個人および組織のタスクビューにアクセスできます。"
          footnote="Coordinatorでは常にタスクに個人ビューが含まれます。クラシックでオフにすると別の受信トレイが復元されます。データは変更されません。"
          checked={experimentalQuery.data?.enableCombinedInboxTasks ?? false}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableCombinedInboxTasks: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableCombinedInboxTasks"
          managed={managedKeys.enableCombinedInboxTasks}
          ariaLabel="受信トレイとタスクリスト統合の実験的設定を切り替え"
        />

        {SHOW_CONFERENCE_ROOM_EXPERIMENTAL_SETTING ? (
          <ExperimentalToggleCard
            title="会議室チャット"
            description="あなたとチーム全体が一緒に作業できる1つのチャット「会議室」に加え、ライブアクティビティフィードと刷新されたオンボーディングを追加します。また、タスクスレッドをチャットバブル形式で表示します。いつでもオフにしてクラシックUIに戻せます。"
            checked={enableConferenceRoomChat}
            onCheckedChange={(checked) => toggleMutation.mutate({ enableConferenceRoomChat: checked })}
            disabled={toggleMutation.isPending}
            settingKey="enableConferenceRoomChat"
            managed={managedKeys.enableConferenceRoomChat}
            ariaLabel="会議室チャットの実験的設定を切り替え"
          />
        ) : null}

        <ExperimentalToggleCard
          title="Command/Ctrl+Enter で送信"
          description="タスクの返信および新規タスク作成時の以前のキーボードショートカット（Command/Ctrl+Enter で送信、Enter で改行）を復元します。"
          footnote="デフォルトではオフ: Enter で送信、Shift+Enter で改行します。"
          checked={experimentalQuery.data?.enableLegacyComposerSubmit === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableLegacyComposerSubmit: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableLegacyComposerSubmit"
          managed={managedKeys.enableLegacyComposerSubmit}
          ariaLabel="Command/Ctrl+Enter で送信を切り替え"
        />

        <ExperimentalToggleCard
          title="判断（Decisions）"
          description="機能の検証中、メインサイドバーに「判断」項目（入力待ちのタスクを表示するアテンションホーム）を表示します。"
          checked={enableDecisions}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableDecisions: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableDecisions"
          managed={managedKeys.enableDecisions}
          ariaLabel="判断（Decisions）の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="永続的アプリアクション（MCP Tasks）"
          description="接続されたアプリがCI実行やデプロイなどの長時間アクションをPaperclipが追跡するタスクとして実行できるようにします。呼び出し・再起動・デプロイをまたいでもエージェントが後から結果を回収し、作業が二重に開始されることはありません。"
          footnote="MCP Tasks に対応したアプリに適用されます。オフにすると新規タスクの開始を停止し、アプリは従来どおり応答します。"
          checked={experimentalQuery.data?.enableMcpTasks === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableMcpTasks: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableMcpTasks"
          managed={managedKeys.enableMcpTasks}
          ariaLabel="永続的アプリアクションの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Google Antigravity スウォーム"
          description="Google Antigravity エージェントのタスクでコメントを /swarm から始めると、ネイティブスウォーム（タスクフォルダ内で連携して動作するコーディネーター、ヘルパー、チェッカー）を実行します。"
          footnote="Googleログイン済みのローカルコンピューターのみ対応。ヘルパーのアクションは自動承認されます。Paperclipはヘルパーをサンドボックス化しないため、シェルコマンドが一時ディレクトリなどタスクフォルダ外に書き込む可能性があります。"
          checked={experimentalQuery.data?.enableAntigravitySwarm === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableAntigravitySwarm: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableAntigravitySwarm"
          managed={managedKeys.enableAntigravitySwarm}
          ariaLabel="Google Antigravity スウォームの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="環境機能を有効化"
          description="組織設定に環境管理を表示し、プロジェクトとエージェントの環境割り当てコントロールを有効にします。"
          checked={enableEnvironments}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableEnvironments: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableEnvironments"
          managed={managedKeys.enableEnvironments}
          ariaLabel="環境機能の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="外部オブジェクトを有効化"
          description="イシュー内の外部URLを検出し、プルリクエスト、チケット、その他の参照ワークオブジェクトの解決済みステータスを表示します。"
          checked={enableExternalObjects}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableExternalObjects: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableExternalObjects"
          managed={managedKeys.enableExternalObjects}
          ariaLabel="外部オブジェクトの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="分離ワークスペースを有効化"
          description="プロジェクト設定に実行ワークスペースコントロールを表示し、新規および既存のタスク実行で分離ワークスペースの動作を有効にします。"
          checked={enableIsolatedWorkspaces}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableIsolatedWorkspaces: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableIsolatedWorkspaces"
          managed={managedKeys.enableIsolatedWorkspaces}
          ariaLabel="分離ワークスペースの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="実験的高速レスポンス"
          description="エージェントが作業を開始する際に短い確認応答を返せるようにします。「設定 → 接続」で構成します。"
          checked={experimentalQuery.data?.enableFastResponses ?? false}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableFastResponses: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableFastResponses"
          managed={managedKeys.enableFastResponses}
          ariaLabel="高速レスポンスの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="パーソナライズされた判断優先順位付け"
          description="日次で学習される嗜好プロファイルと組織の判断モデルを使用して、ユーザーごとに /decisions の優先順位付けを行います。「設定 → 接続」で判断モデルが構成されている必要があります。"
          checked={experimentalQuery.data?.enableDecisionPrioritization ?? false}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableDecisionPrioritization: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableDecisionPrioritization"
          managed={managedKeys.enableDecisionPrioritization}
          ariaLabel="パーソナライズされた判断優先順位付けの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="実験的ファイルビューアー"
          description="タスクを基準にワークスペース内のファイルを参照・プレビューするためのタスク詳細コントロールを表示します。"
          checked={enableExperimentalFileViewer}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableExperimentalFileViewer: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableExperimentalFileViewer"
          managed={managedKeys.enableExperimentalFileViewer}
          ariaLabel="実験的ファイルビューアー設定を切り替え"
        />

        <ExperimentalToggleCard
          title="最初のタスク: 計画ドキュメントで提案"
          description="ユーザーの最初のリクエストが単一タスクの場合、チーフ・オブ・スタッフが1枚のカード確認ではなく、短い計画ドキュメントとチェックボックスカードを作成します。トグルを切り替えた後に作成された組織に適用されます。"
          checked={enableFirstTaskPlanProposal}
          onCheckedChange={(checked) =>
            toggleMutation.mutate({ enableFirstTaskPlanProposal: checked })
          }
          disabled={toggleMutation.isPending}
          settingKey="enableFirstTaskPlanProposal"
          managed={managedKeys.enableFirstTaskPlanProposal}
          ariaLabel="最初のタスク計画提案の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Azure Foundry"
          description="モデル推論のために Azure Microsoft Foundry プロジェクトを接続し、カスタム Foundry エージェントを組織図に採用し、Azure Foundry Hosted Agents または BYO AKS 上でエージェントを実行します。"
          footnote="デフォルトではオフです。オフにするとオンボーディング、新規エージェント設定、コネクター、環境から Microsoft Foundry が非表示になります。"
          checked={experimentalQuery.data?.enableAzureFoundry === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableAzureFoundry: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableAzureFoundry"
          managed={managedKeys.enableAzureFoundry}
          ariaLabel="Azure Foundry の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Dreamdata コネクター"
          description="Dreamdata OAuth クライアントの許可リスト承認待ちの間、組み込みの Dreamdata MCP コネクターを表示します。"
          footnote="デフォルトではオフです。オフの間、Dreamdata はアプリから非表示になり、設定や実行はできません。"
          checked={experimentalQuery.data?.enableDreamdataConnector === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableDreamdataConnector: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableDreamdataConnector"
          managed={managedKeys.enableDreamdataConnector}
          ariaLabel="Dreamdata コネクターの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Google Workspace コネクター（Paperclip）"
          description="Google の審査待ちの間、Gmail、Drive、Calendar 用の組み込み Google Workspace コネクターを表示します。"
          footnote="デフォルトではオフです。オフの間、Google アプリは代わりに Composio と Arcade 経由で提供され、組み込みコネクターは設定や実行ができません。"
          checked={experimentalQuery.data?.enableGoogleWorkspaceConnector === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableGoogleWorkspaceConnector: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableGoogleWorkspaceConnector"
          managed={managedKeys.enableGoogleWorkspaceConnector}
          ariaLabel="Paperclip Google Workspace コネクターの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Google Workspace Paperclip クローズドベータ"
          description="独自の Google OAuth クライアントを使用するセルフマネージド Google Workspace クローズドベータコネクターを表示します。"
          footnote="Paperclip 公式の Google Workspace コネクターが審査中の間はデフォルトでオンになっています。公式マネージドコネクターのみを提供すべき環境ではオフにしてください。"
          checked={experimentalQuery.data?.enableGoogleWorkspaceSelfManagedConnector !== false}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableGoogleWorkspaceSelfManagedConnector: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableGoogleWorkspaceSelfManagedConnector"
          managed={managedKeys.enableGoogleWorkspaceSelfManagedConnector}
          ariaLabel="Google Workspace Paperclip クローズドベータコネクター設定を切り替え"
        />


        <ExperimentalToggleCard
          title="Grok Bot"
          description="既存の Grok Bot をエージェントとして接続します。作業を割り当てる前に、ルーチン配信と認証済み返信を確認してください。"
          footnote="Paperclip Runner と認証済みの公開 HTTPS が必要です。使用量は報告されません。オフにすると Grok 呼び出しと新規ディスパッチがブロックされます。"
          checked={experimentalQuery.data?.enableGrokBot === true}
          onCheckedChange={checked => toggleMutation.mutate({ enableGrokBot: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableGrokBot" managed={managedKeys.enableGrokBot}
          ariaLabel="Grok Bot の実験的設定を切り替え"
        />


        <ExperimentalToggleCard
          title="メモリコネクター"
          description="長期記憶とコンテキストのために Mem0、Zep、Supermemory、Cognee、Honcho を接続します。"
          footnote="オフにするとこれらのコネクターの設定が非表示になります。既存の接続は引き続き動作します。"
          checked={experimentalQuery.data?.enableMemoryConnectors === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableMemoryConnectors: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableMemoryConnectors"
          managed={managedKeys.enableMemoryConnectors}
          ariaLabel="メモリコネクターの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Muse — パーソナルエージェント"
          description="個人の Meta Muse を接続します。ペアリングしてレシーバーを検出し、タスクを割り当てる前に独立したバックグラウンド返信を確認してください。"
          footnote="Paperclip Runner と公開 HTTPS URL を持つ認証済みインスタンスが必要です。オフにすると新規作業はブロックされますが、クリーンアップと停止エビデンスは引き続き利用できます。プロバイダーの使用量とコストは取得できません。"
          checked={experimentalQuery.data?.enableMuse === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableMuse: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableMuse"
          managed={managedKeys.enableMuse}
          ariaLabel="Muse の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="OpenAI Dot"
          description="OpenAI Dot を独立したエージェント選択肢として追加します。作業を割り当てる前に Dot をペアリングし、イベント配信を確認してください。"
          footnote="公開 HTTPS URL を持つ認証済みインスタンスが必要です。オフにすると Dot の呼び出しと新規作業がブロックされます。保存済みの接続は保持されます。"
          checked={experimentalQuery.data?.enableOpenAiDot === true}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableOpenAiDot: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableOpenAiDot"
          managed={managedKeys.enableOpenAiDot}
          ariaLabel="OpenAI Dot の実験的設定を切り替え"
        />


        <ExperimentalToggleCard
          title="Paperclip Runner"
          description="サンドボックスで必要な場合の認証済みランナーインレスを含め、エージェントが Paperclip Runner を選択できるようにします。初回セットアップでは認定済みの GitHub Copilot が提供されます。オフにすると既存のネイティブ実行に影響を与えずに選択肢を非表示にします。"
          checked={enableNativeRunner}
          onCheckedChange={(checked) =>
            toggleMutation.mutate({ enableNativeRunner: checked })
          }
          disabled={toggleMutation.isPending}
          settingKey="enableNativeRunner"
          managed={managedKeys.enableNativeRunner}
          ariaLabel="Paperclip Runner の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="レコードデータベース"
          description="遅延スラッシュパスフォルダ、テーブル・ボードビュー、双方向リレーション、ファイルとメディア、リンクされたタスク、Markdownドキュメント本文を備えた型付きデータベースで、構造化された組織レコードを参照・編集します。"
          footnote="オフにするとデータベースのWeb UIルートが非表示になります。エージェントAPI、CLIコマンド、既存のデータベースとレコードデータは引き続き有効です。"
          action={
            enableRecords ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/records">
                  データベースを開く
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            ) : null
          }
          checked={enableRecords}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableRecords: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableRecords"
          managed={managedKeys.enableRecords}
          ariaLabel="レコードデータベースの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="Simplified English インタラクション"
          description="計画確認、質問、提案タスク、チェックボックスプロンプトなどのユーザーインタラクションを、決定に必要な情報と各選択肢の結果の簡単なコンテキストを添えて ASD-STE100 Simplified Technical English で記述するようエージェントに指示します。"
          checked={enableSimplifiedEnglishInteractions}
          onCheckedChange={(checked) =>
            toggleMutation.mutate({ enableSimplifiedEnglishInteractions: checked })
          }
          disabled={toggleMutation.isPending}
          settingKey="enableSimplifiedEnglishInteractions"
          managed={managedKeys.enableSimplifiedEnglishInteractions}
          ariaLabel="Simplified English インタラクションの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="インタラクティブ判断ビュー"
          description="エージェントがサンドボックス化されたインタラクティブ HTML/JS レビュー・判断画面（request_decision_view）をタスクの判断に添付できるようにします。有効な場合のみエージェントに判断ビューツールが渡されます。"
          footnote="オフにするとツールが非表示になり新しい判断ビューがブロックされますが、既存のカードは引き続き閲覧・解決できます。"
          checked={enableInteractiveDecisionViews}
          onCheckedChange={(checked) =>
            toggleMutation.mutate({ enableInteractiveDecisionViews: checked })
          }
          disabled={toggleMutation.isPending}
          settingKey="enableInteractiveDecisionViews"
          managed={managedKeys.enableInteractiveDecisionViews}
          ariaLabel="インタラクティブ判断ビューの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="ステータスカード"
          description="実験的な共有ステータスカードボードとそのゲート付きAPIを有効にします。無効にしても既存のカードデータは保持されます。"
          footnote="ステータスカードを有効にするとサマリーも有効になります。"
          checked={enableStatusCards}
          onCheckedChange={(checked) =>
            toggleMutation.mutate(
              checked
                ? { enableSummaries: true, enableStatusCards: true }
                : { enableStatusCards: false },
            )
          }
          disabled={toggleMutation.isPending || statusCardsBlockedByManagedSummaries}
          settingKey="enableStatusCards"
          managed={managedKeys.enableStatusCards}
          ariaLabel="ステータスカードの実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="スリム化 UI"
          description="簡素化されたメインサイドバー、共有のタスクと受信トレイ表示、集中型タスク詳細レイアウト、エージェント・ルーチン・スキル・設定間のコンテキストナビゲーションを使用します。"
          footnote="オフにすると従来のシェルとナビゲーションが復元されます。タスクとページのデータは変更されません。"
          checked={enableStreamlinedUi}
          onCheckedChange={(checked) => toggleMutation.mutate({ enableStreamlinedUi: checked })}
          disabled={toggleMutation.isPending}
          settingKey="enableStreamlinedUi"
          managed={managedKeys.enableStreamlinedUi}
          ariaLabel="スリム化 UI の実験的設定を切り替え"
        />

        <ExperimentalToggleCard
          title="サマリー"
          description="プロジェクトおよびワークスペースページに Summarizer が生成したステータススロットを、オンデマンド更新とリビジョン履歴とともに表示します。無効にしても既存のサマリーデータは保持されます。"
          footnote="ステータスカードにはサマリーが必要です。サマリーを無効にするとステータスカードも無効になります。"
          checked={enableSummaries}
          onCheckedChange={(checked) =>
            toggleMutation.mutate(
              checked || !enableStatusCards
                ? { enableSummaries: checked }
                : { enableSummaries: false, enableStatusCards: false },
            )
          }
          disabled={toggleMutation.isPending || summariesRequiredByManagedStatusCards}
          settingKey="enableSummaries"
          managed={managedKeys.enableSummaries}
          ariaLabel="サマリーの実験的設定を切り替え"
        />

        {enableIsolatedWorkspaces && (
          <ExperimentalToggleCard
            title="デフォルトで分離ワークスペースを使用"
            description="独自の実行ワークスペースポリシーを持たないプロジェクトを分離ワークスペース選択済みとして扱い、プロジェクトのチェックアウトを共有する代わりにタスクごとのワークツリーを作成します。独自のポリシーを持つプロジェクトはそれを維持します。"
            checked={enableIsolatedWorkspacesByDefault}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enableIsolatedWorkspacesByDefault: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enableIsolatedWorkspacesByDefault"
            managed={managedKeys.enableIsolatedWorkspacesByDefault}
            ariaLabel="デフォルトで分離ワークスペースを使用する実験的設定を切り替え"
          />
        )}
      </section>

      {showDeveloperSection ? (
        <section className="space-y-3" aria-labelledby="developer-mode-heading">
          <div className="space-y-1">
            <h2 id="developer-mode-heading" className="text-sm font-semibold">
              Paperclip 開発者モード
            </h2>
            <p className="text-sm text-muted-foreground">
              Paperclip の開発、テスト、デバッグ用の内部ツール。
            </p>
          </div>

          <ExperimentalToggleCard
            heading="h3"
            title="アイドル時に開発サーバーを自動再起動"
            description="`pnpm dev:once` において、バックエンドの変更やマイグレーションで現在の起動状態が古くなった際、キュー済みおよび実行中のすべてのローカルエージェント実行が完了するのを待ってからサーバーを自動的に再起動します。"
            checked={autoRestartDevServerWhenIdle}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ autoRestartDevServerWhenIdle: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="autoRestartDevServerWhenIdle"
            managed={managedKeys.autoRestartDevServerWhenIdle}
            ariaLabel="保護付き開発サーバー自動再起動を切り替え"
          />

          <ExperimentalToggleCard
            heading="h3"
            title="マネージド環境のみ"
            description="ローカル環境を非表示にし、すべてのエージェントをプラットフォーム管理環境で実行します。"
            checked={enableManagedSandboxOnly}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enableManagedSandboxOnly: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enableManagedSandboxOnly"
            managed={managedKeys.enableManagedSandboxOnly}
            ariaLabel="マネージド環境のみの実験的設定を切り替え"
          />

          <ExperimentalToggleCard
            heading="h3"
            title="Paperclip 開発者モード"
            description="実行ページの Honeycomb トレースクエリなど、Paperclip メンテナー向けの内部ツールと可観測性リンクを表示します。"
            checked={enablePaperclipDeveloperMode}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enablePaperclipDeveloperMode: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enablePaperclipDeveloperMode"
            managed={managedKeys.enablePaperclipDeveloperMode}
            ariaLabel="Paperclip 開発者モードの実験的設定を切り替え"
          />

          {showWorktreeRunExecution ? (
            <ExperimentalSettingCard
              title="このワークツリーでタスクを実行"
              heading="h3"
              badge={worktreeRunExecutionManaged ? <ManagedByCloudBadge /> : null}
              toggle={
                <ToggleSwitch
                  checked={enableWorktreeRunExecution}
                  onCheckedChange={(checked) => {
                    if (worktreeRunExecutionManaged) return;
                    toggleMutation.mutate({ enableWorktreeRunExecution: checked });
                  }}
                  disabled={toggleMutation.isPending || worktreeRunExecutionManaged}
                  aria-label="ワークツリー実行設定を切り替え"
                />
              }
            >
              <p>
                これは分離された git-worktree プレビューインスタンスです。スケジューラーにここで実行させるにはオンにしてください。有効化後に作成されたタスクのみが自動実行され、コピーされた／既存のタスクは停止したままになります。オフにしてからオンに戻すとカットオフがリセットされます。
              </p>

              {worktreeRunExecutionState.kind === "armed" ? (
                <div className={`flex items-center gap-2 rounded-md border ${uiStyle("border-emerald-500/30 bg-emerald-500/5", "border-success/30 bg-success-surface")} px-3 py-2 text-sm text-foreground`}>
                  <Play className={uiStyle("h-4 w-4 shrink-0 text-emerald-600", "h-4 w-4 shrink-0 text-success")} />
                  <span>
                    <span className="font-medium">
                      {formatActivationTimestamp(worktreeRunExecutionState.activatedAt)}
                    </span>{" "}
                    以降に作成されたタスクを実行中。
                  </span>
                </div>
              ) : null}

              {worktreeRunExecutionState.kind === "fail_closed" ? (
                <div className={`flex items-start gap-2 rounded-md border ${uiStyle("border-amber-500/30 bg-amber-500/5", "border-warning/30 bg-warning-surface")} px-3 py-2 text-sm`}>
                  <AlertTriangle className={uiStyle("mt-0.5 h-4 w-4 shrink-0 text-amber-700", "mt-0.5 h-4 w-4 shrink-0 text-warning")} />
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">実行は抑制されています（実質オフ）。</p>
                    <p className="text-muted-foreground">
                      {worktreeRunExecutionState.reason === "instance_mismatch"
                        ? "この設定は別のインスタンスで有効化されてここにコピーされたため、タスクは自動実行されません。"
                        : "この設定には有効化カットオフが設定されていないため、タスクは自動実行されません。"}{" "}
                      ここで作成されたタスクの実行を有効にするには、一度オフにしてからオンに戻してください。
                    </p>
                  </div>
                </div>
              ) : null}
            </ExperimentalSettingCard>
          ) : null}

          <ExperimentalToggleCard
            heading="h3"
            title="サーバー情報デバッグビュー"
            description="アカウントドロワーに現在のサーバー再起動時刻と実行中のコミットを含む「サーバー」セクションを表示します。"
            checked={enableServerInfoDebugView}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enableServerInfoDebugView: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enableServerInfoDebugView"
            managed={managedKeys.enableServerInfoDebugView}
            ariaLabel="サーバー情報デバッグビューの実験的設定を切り替え"
          />

          <ExperimentalToggleCard
            heading="h3"
            title="タスク計画の分解"
            description="タスク詳細ページに承認済み計画の分解履歴を表示します。表示形式の調整中にサブタスク作成動作をデバッグおよび検証するための機能です。"
            checked={enableIssuePlanDecompositions}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enableIssuePlanDecompositions: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enableIssuePlanDecompositions"
            managed={managedKeys.enableIssuePlanDecompositions}
            ariaLabel="タスク計画分解パネルの実験的設定を切り替え"
          />
        </section>
      ) : null}

      {showLegacySection ? (
        <section className="space-y-3" aria-labelledby="legacy-heading">
          <div className="space-y-1">
            <h2 id="legacy-heading" className="text-sm font-semibold">
              レガシー
            </h2>
            <p className="text-sm text-muted-foreground">これらの機能は今後削除される予定です。</p>
          </div>

          <ExperimentalToggleCard
            heading="h3"
            title="クラシックタスクインターフェース"
            description="以前のタスク詳細ページ（インライン説明編集付きページレベルヘッダー、プレーンなコメントスレッド、固定プロパティサイドバー）を復元します。ストリーミングアクティビティの折りたたみ、インライン計画・質問カード、3モードコンポーザーなどのチャット専用機能はクラシックビューでは利用できません。"
            footnote="切り替えは即座に反映されます。タスクデータには影響しません。"
            checked={enableClassicTaskInterface}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enableClassicTaskInterface: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enableClassicTaskInterface"
            managed={managedKeys.enableClassicTaskInterface}
            ariaLabel="クラシックタスクインターフェースの実験的設定を切り替え"
          />

          <ExperimentalToggleCard
            heading="h3"
            title="目標（Goals）サイドバーリンク"
            description="目標機能の検証中、メインサイドバーに「目標」項目を復元します。"
            checked={enableGoalsSidebarLink}
            onCheckedChange={(checked) =>
              toggleMutation.mutate({ enableGoalsSidebarLink: checked })
            }
            disabled={toggleMutation.isPending}
            settingKey="enableGoalsSidebarLink"
            managed={managedKeys.enableGoalsSidebarLink}
            ariaLabel="目標サイドバーリンクの実験的設定を切り替え"
          />
        </section>
      ) : null}
    </div>
  );
}
