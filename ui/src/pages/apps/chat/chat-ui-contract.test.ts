import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { i18n, t } from "@/i18n";
import { DEFAULT_LOCALE } from "@/i18n/locales";

// These tests assert the English copy, so pin the locale for this file.
beforeAll(async () => { await i18n.changeLanguage("en"); });
afterAll(async () => { await i18n.changeLanguage(DEFAULT_LOCALE); });

function source(relativePath: string) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

describe("chat connector UI contract", () => {
  it("describes the close command as a conversation control rather than a task status change", () => {
    const setup = source("./ChatEndpointSetup.tsx");
    expect(setup).toContain('t("loc.g65.teamsCommandCloseDescription")');
    expect(t("loc.g65.teamsCommandCloseDescription")).toBe("Close the active chat conversation");
    expect(setup).not.toContain("Close the active Paperclip task");
  });

  it("retries the selected failed run from every Board entry point", () => {
    for (const file of [
      "AgentDetail.tsx",
      "AgentDetail.production.tsx",
      "Inbox.tsx",
      "LegacyInbox.tsx",
    ]) {
      const page = source(`../../${file}`);
      expect(page).toMatch(
        /agentsApi\.retryFailedRun\(\s*run\.agentId,\s*run\.id,\s*run\.companyId,?\s*\)/,
      );
      expect(page).not.toContain('reason: "retry_failed_run"');
      expect(page).toContain("newRun.runId");
      expect(page).toContain("newRun.issueId");
    }
    const issue = source("../../IssueDetail.tsx");
    expect(issue).toMatch(
      /agentsApi\.retryFailedRun\(\s*failedRun\.agentId,\s*failedRun\.runId,\s*companyId/,
    );
    expect(issue).toContain("再試行をキューに追加しました");
    for (const file of ["Inbox.tsx", "LegacyInbox.tsx"]) {
      const page = source(`../../${file}`);
      expect(page).toMatch(
        /const retryRunMutation = useMutation\(\{[\s\S]*?onError: \(error\) => \{\s*pushToast\(\{\s*title: "実行の再試行に失敗しました"/,
      );
    }
  });
  it("opens chat setup directly without a dual-purpose menu and keeps immutable searchable agent selection", () => {
    const setup = source("./ChatEndpointSetup.tsx");
    expect(setup).not.toContain("Choose how to connect");
    expect(setup).not.toContain("Use this connection as an agent tool");
    expect(setup).toContain("<AgentSelect");
    expect(setup).not.toContain("Change agent");
  });

  it("provides every settled detail tab and no detach control", () => {
    const detail = source("./ChatEndpointDetail.tsx");
    for (const tab of ["settings", "access", "conversations", "activity"]) {
      expect(detail).toContain(`"${tab}"`);
    }
    expect(detail).not.toContain('"overview"');
    expect(detail.toLowerCase()).not.toContain("detach");
  });

  it("shows independent Slack callback surfaces and public URL drift", () => {
    const detail = source("./ChatEndpointDetail.tsx");
    expect(detail).toContain("Slack コールバックヘルス");
    expect(detail).toContain("Events API");
    expect(detail).toContain("Interactivity");
    expect(detail).toContain("Slash command");
    expect(detail).toContain("callbacksNeedUpdate");
    expect(detail).toContain("Slack コールバック URL の更新が必要です");
    expect(detail).toContain("未観測");
  });

  it("keeps provider capabilities automatic and settings focused on plausible reach", () => {
    const detail = source("./ChatEndpointDetail.tsx");
    const setup = source("./ChatEndpointSetup.tsx");
    expect(detail).toContain("ダイレクトメッセージを許可");
    expect(detail).toContain("グループチャットを許可");
    expect(detail).toContain("アカウントがリンクされていないユーザーも分離されたタスクを開始できます");
    expect(detail).toContain("分離環境が利用できない場合、リクエストは拒否されます");
    expect(setup).toContain("テスト中のアカウントをリンク");
    expect(setup).toContain("拒否されたリクエストは Paperclip によって再実行されません");
    expect(setup).toContain("ID アクセスを確認");
    expect(setup).toContain("instanceSettingsApi.getExperimental()");
    expect(setup).toContain("chatEndpointsApi.listPrincipals(endpointId)");
    expect(setup).toContain("queryKeys.chatEndpoints.detail(next.id)");
    expect(setup).toContain('target="_blank" rel="noopener noreferrer"');
    expect(detail).not.toContain("Enable streaming");
    expect(detail).not.toContain("Delivery transport");
  });

  it("explains Discord's independent per-server direct-message restriction", () => {
    const detail = source("./ChatEndpointDetail.tsx");
    expect(detail).toContain('endpoint.provider === "discord"');
    expect(detail).toContain(
      "共有 Discord サーバーのプライバシー設定でもダイレクトメッセージを有効にする必要があります。",
    );
  });

  it("offers only real connection lifecycle actions", () => {
    const detail = source("./ChatEndpointDetail.tsx");
    const settings = detail.slice(
      detail.indexOf("function Settings"),
      detail.indexOf("function SettingToggle"),
    );
    const activity = detail.slice(detail.indexOf("function Activity"));
    expect(detail).toContain('"pause" | "resume" | "remove"');
    expect(detail).toContain("この接続を削除しますか？");
    expect(detail).toContain("purpose=chat&resume=${endpoint.id}");
    expect(detail).toContain('? "" : "&reconnect=1"');
    expect(detail).toContain("セットアップを完了");
    expect(detail).toContain("セットアップを続行");
    expect(detail).toContain('endpoint.setup?.step !== "complete"');
    expect(detail).toContain("再接続");
    expect(detail).not.toContain("Change agent");
    for (const label of ["一時停止", "再開", "再接続", "接続を削除"]) {
      expect(activity).toContain(label);
      // Guidance may name an action that lives on Activity; only controls
      // must stay out of the Settings surface.
      const settingsButtons = settings.match(/<Button\b[\s\S]*?<\/Button>/g) ?? [];
      expect(settingsButtons.join("\n")).not.toContain(label);
    }
  });

  it("states the provider boundary for reconnect and removal", () => {
    const detail = source("./ChatEndpointDetail.tsx");
    const setup = source("./ChatEndpointSetup.tsx");
    for (const reconnectCopy of [
      "アプリの再インストールや、ワークスペース・チャンネルへの参加状況は変更されません",
      "再接続では、同じアプリとインストールを確認し、Webhook URL、シークレット、安全な配信設定を更新します。アプリの再インストールやリポジトリのアクセス権は変更されません。",
      "サーバーへのボットの追加や削除は行いません",
      "Teams アプリのアップロードや再インストールは行いません",
      "Paperclip の Webhook とコマンドメニューを自動的に更新します",
    ]) {
      expect(detail).toContain(reconnectCopy);
      expect(setup).toContain(reconnectCopy);
    }
    for (const removalCopy of [
      "Slack アプリ自体はアンインストールされません",
      "GitHub App 自体はアンインストールされません",
      "ボット自体はアンインストールされません",
      "Teams アプリ自体はアンインストールされません",
      "Telegram の Webhook とコマンドメニューの削除をキューに登録します",
      "Telegram がクリーンアップを確認した後、Paperclip は保存されているトークンを破棄します",
      "BotFather ボットとチャットへの参加状況は残ります",
    ]) {
      expect(detail).toContain(removalCopy);
    }
  });

  it("uses only executable provider credential flows", () => {
    const setup = source("./ChatEndpointSetup.tsx");
    for (const credential of [
      "botToken",
      "appId",
      "applicationId",
      "guildId",
      "clientId",
      "tenantId",
      "clientSecret",
    ]) {
      expect(setup).toContain(`\"${credential}\"`);
    }
    expect(setup).toContain("credentials.privateKey");
    expect(setup).toContain("credentials.signingSecret");
    expect(setup).toContain("Slack アプリを作成");
    expect(setup).toContain("GitHub App を作成または接続");
    expect(setup).toContain("シングルテナントのアプリ登録を作成");
    expect(setup).toContain("BotFather でボットを作成");
    expect(setup).toContain("専用の Discord アプリケーションとボットを 1 つ作成");
    expect(setup).toContain("Message Content Intent を有効に");
    expect(setup).toContain("公開スレッドの作成");
    expect(setup).toContain("permissions=309237763136&scope=bot");
    expect(setup).not.toContain("applications.commands");
    expect(setup).toContain("Webhook シークレットを生成");
    expect(setup).toContain("Paperclip では再表示されません");
    expect(setup).toContain('params.get("reconnect") === "1"');
    expect(setup).toContain(
      "保存済みの認証情報を再利用する場合はトークンを空欄のままにしてください",
    );
    expect(setup).toContain(
      "保存済みの値を再利用する場合は認証情報を空欄のままにしてください",
    );
    expect(setup).toContain(
      "GitHub Webhook 署名は直ちに無効になります",
    );
    expect(setup).toContain("generatingSetupSecret ||\n            pending");
    expect(setup).not.toContain("/setprivacy");
    expect(setup).toContain("/task@bot_username");
    expect(setup).toContain("コマンドメニューを自動的に登録します");
    expect(setup).toContain(
      "通常のメンションはボットに配信されない",
    );
    expect(setup).toContain("Azure Bot を作成");
    expect(setup).toContain("Microsoft 365 の職場または学校組織");
    expect(setup).toContain("teams.live.com");
    expect(setup).toContain("商用クラウドテナントのみ");
    expect(setup).toContain("GCC High");
    expect(setup).toContain("21Vianet 運営");
    expect(setup).toContain("クライアントシークレットの値");
    expect(setup).toContain("Microsoft ポータル設定項目マップ");
    expect(setup).toContain(
      "この組織ディレクトリのみのアカウント (シングル テナント)",
    );
    expect(setup).toContain("既存のアプリ登録を使用");
    expect(setup).toContain("設定 · 構成");
    expect(setup).toContain("Configure · App features · Bot");
    expect(setup).toContain("Configure · Permissions");
    expect(setup).toContain("アプリをアップロード · カスタム アプリをアップロード");
    expect(setup).toContain("マニフェスト設定をコピー");
    expect(setup).toContain("disabled={!credentials.clientId?.trim()}");
    expect(setup).toContain(
      "コピーする前に上で Application / Client ID を入力してください",
    );
    expect(setup).toContain("これは完全なアプリパッケージではありません");
    expect(setup).toContain('scopes: ["personal", "team", "groupChat"]');
    expect(setup).toContain('scopes: ["personal", "groupChat"]');
    expect(setup).toContain('title: "/status"');
    expect(setup).toContain('title: "/new"');
    expect(setup).toContain('title: "/close"');
    expect(setup).not.toContain("supportsTargetedMessages");
    expect(setup).toContain("resourceSpecific");
    expect(setup).toContain("ChannelMessage.Read.Group");
    expect(setup).toContain("ChatMessage.Read.Chat");
    expect(setup).toContain("Entra の Microsoft Graph 権限ではありません");
    expect(setup).toContain("Teams のシングルサインオンを使用しません");
    expect(setup).toContain("webApplicationInfo");
    expect(setup).toContain('resource: "https://paperclip.ing"');
    expect(setup).toContain("RSC 権限を同じ Entra Application ID に紐付けるためだけ");
    expect(setup).toContain("Entra Application ID URI の登録や委任された Microsoft Graph 権限の追加は不要です");
    expect(setup).toContain("すべてのメッセージを受信");
    expect(setup).toContain("1 つのチームへのインストールでその標準チャンネルがカバーされます");
    expect(setup).toContain("プライベートチャンネルと共有チャンネルには別途アプリインストールが必要");
    expect(setup).not.toContain(
      "does not require a <code>webApplicationInfo</code>",
    );
    expect(setup).not.toContain("api://paperclip-chat/");
    expect(setup).toContain("プライベートチャンネルは非対応です");
    expect(setup).toContain("ネイティブファイル受信および同意ベースの送信");
    expect(setup).toContain("issue_comment");
    expect(setup).toContain("pull_request");
    expect(setup).toContain("pull_request_review_comment");
    expect(setup).toContain("Enable SSL verification");
    expect(setup).toContain("Only on this account");
    expect(setup).toContain('type="password"');
    expect(setup).not.toContain("WebkitTextSecurity");
    expect(setup).toContain("Slack 接続を検証");
    expect(setup).toContain("buildSlackAppManifest");
    expect(setup).toContain("defaultSlackAppConfiguration");
    expect(setup).not.toContain("No credentials");
    expect(setup).not.toContain("managed Microsoft app");
    expect(setup).toContain("slackSetupState({ endpoint, repairing");
    expect(source("./slack/setup-state.ts")).toContain("endpoint.providerAccountId && !repairing");
    expect(setup).not.toContain('field("webhookSecret"');
    expect(setup).not.toContain("@paperclipai/teams-connect");
    expect(setup).not.toContain("Copy setup command");
    expect(setup).not.toContain("Add {agentName} to Slack");
    expect(setup).not.toContain("Create in GitHub");
  });

  it("keeps provider setup failures visible without rendering submitted credentials", () => {
    const setup = source("./ChatEndpointSetup.tsx");
    expect(setup).toContain("sanitizedSetupErrorMessage");
    expect(setup).toContain('role="alert"');
    expect(setup).toContain("onMutate: () => setSetupError(null)");
    expect(setup).not.toContain('title: "Connection failed"');
  });

  it("keeps GitHub setup on the shipped customer-owned App path", () => {
    const setup = source("./ChatEndpointSetup.tsx");
    expect(setup).toContain("Webhook シークレットを生成");
    expect(setup).toContain("GitHub App ID");
    expect(setup).toContain("秘密鍵 (PEM)");
    expect(setup).toContain(".pem ファイルを選択");
    expect(setup).toContain("GitHub App 秘密鍵ファイルを選択");
    expect(setup).toContain("readGitHubPrivateKeyFile");
    expect(setup).toContain("privateKeyReadGuard.invalidate()");
    expect(setup).toContain("privateKeyFileLoading ||");
    expect(setup).toContain("秘密鍵を表示");
    expect(setup).toContain('type="password"');
    expect(setup).toContain('event.clipboardData.getData("text")');
    expect(setup).not.toContain("WebkitTextSecurity");
  });
});
