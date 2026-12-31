import { useState } from "react";
import { t } from "@/i18n";
import { AlertTriangle, CircleHelp, ExternalLink, Loader2 } from "lucide-react";
import type { ChatEndpoint } from "@/api/chatEndpoints";
import { chatEndpointsApi } from "@/api/chatEndpoints";
import { CopyText } from "@/components/CopyText";
import { SetupWizardFooter } from "@/components/SetupWizard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "@/lib/router";
import { gitHubAppSettingsUrl } from "./GitHubAppIdentity";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";

export function GitHubConnectionRecoveryNotice({ endpoint }: { endpoint: ChatEndpoint }) {
  if (!["attention", "revoked"].includes(endpoint.status)) return null;
  return (
    <section aria-label="GitHub 接続の修復が必要です" className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0 space-y-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">{endpoint.status === "revoked" ? "GitHub ボットが切断されています" : "GitHub 接続の修復が必要です"}</h2>
          <p className="text-sm">このボットを再接続して GitHub のレビューと @メンションを復元します。Paperclip にすでに保存されている App から開始します。</p>
        </div>
        <Button asChild><Link to={`/apps/chat/connect?provider=github&resume=${endpoint.id}&reconnect=1`}>GitHub を再接続</Link></Button>
        {(endpoint.lastError || endpoint.healthMessage) && <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">接続の詳細</summary>
          <p className="mt-2 break-words">{endpoint.lastError ?? endpoint.healthMessage}</p>
        </details>}
      </div>
    </section>
  );
}

export const GITHUB_APP_CREDENTIAL_FIELDS = ["privateKey", "webhookSecret", "clientSecret"] as const;
export type GitHubAppCredentialField = typeof GITHUB_APP_CREDENTIAL_FIELDS[number];
export type GitHubAppCredentials = { appId: string; privateKey: string; webhookSecret: string; clientSecret?: string };

function CredentialLabel({ id, label, help }: { id: string; label: string; help: string }) {
  return <div className="flex items-center gap-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Tooltip><TooltipTrigger asChild><button type="button" aria-label={`${label} のヘルプ`} className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
      <CircleHelp className="size-3.5" aria-hidden="true" />
    </button></TooltipTrigger><TooltipContent className={cn("max-w-xs", ANALYTICS_MASK_CLASS)}>{help}</TooltipContent></Tooltip>
  </div>;
}

export function GitHubAppRecovery({ endpoint, reconnect, credentialFields, requireAllCredentialFields = false, rotateWebhookSecret = false, rotationAlreadyCommitted = false, onConnect, onExit }: {
  endpoint: ChatEndpoint;
  reconnect: boolean;
  credentialFields?: readonly GitHubAppCredentialField[];
  requireAllCredentialFields?: boolean;
  rotateWebhookSecret?: boolean;
  rotationAlreadyCommitted?: boolean;
  onConnect: (credentials?: GitHubAppCredentials) => Promise<void>;
  onExit: () => void;
}) {
  const [replace, setReplace] = useState(!!credentialFields || !reconnect);
  const [credentials, setCredentials] = useState<GitHubAppCredentials>({ appId: endpoint.botExternalId ?? "", privateKey: "", webhookSecret: "" });
  const [privateKeyDraft, setPrivateKeyDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");
  const [rotationSecret, setRotationSecret] = useState("");
  const [rotationGeneration, setRotationGeneration] = useState<string | null>(null);
  const [rotationUncertain, setRotationUncertain] = useState(false);
  const needsPrivateKey = !credentialFields || credentialFields.includes("privateKey");
  const needsWebhookSecret = credentialFields ? credentialFields.includes("webhookSecret") : !reconnect && !["active", "paused", "revoked"].includes(endpoint.status);
  const appName = endpoint.botLabel ?? endpoint.setup?.github?.appName ?? "既存の App";
  const appIdInvalid = !!credentials.appId.trim() && !/^\d+$/.test(credentials.appId.trim());
  const keyInvalid = !!credentials.privateKey.trim() && !/-----BEGIN (?:RSA )?PRIVATE KEY-----/.test(credentials.privateKey);
  const keyLoaded = !!credentials.privateKey.trim() && !keyInvalid && !privateKeyDraft;
  const incomplete = credentialFields
    ? !credentialFields.length || appIdInvalid || keyInvalid || (requireAllCredentialFields
      ? credentialFields.some(field => !credentials[field]?.trim())
      : credentialFields.every(field => !credentials[field]?.trim()))
    : replace && (!credentials.appId.trim() || !credentials.privateKey.trim() || appIdInvalid || keyInvalid || (needsWebhookSecret && !credentials.webhookSecret.trim()));
  const actionLabel = pending ? "GitHub を確認中…" : replace ? (reconnect ? "確認して再接続" : "既存の App を接続") : "保存済みの App を再接続";
  async function connect() {
    setPending(true);
    setError("");
    try { await onConnect(replace ? credentials : undefined); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "GitHub を再接続できませんでした。もう一度お試しください。"); }
    finally { setPending(false); }
  }
  async function checkSavedRotation(expected: string | null | undefined) {
    try {
      const saved = await chatEndpointsApi.get(endpoint.id);
      if (expected !== undefined && (saved.setup?.credentialRotationId ?? null) === expected) {
        setRotationUncertain(false);
        return true;
      }
      setRotationSecret("");
      setRotationGeneration(null);
      setError("Webhook シークレットが変更されましたが、このページで受信できませんでした。別のシークレットを生成して GitHub を更新してください。");
    } catch {
      // A failed status read cannot establish that the earlier secret is current.
    }
    setRotationUncertain(true);
    return false;
  }
  async function generateSecret() {
    const previousGeneration = rotationGeneration ?? (rotationSecret ? undefined : endpoint.setup?.credentialRotationId ?? null);
    setPending(true);
    setError("");
    try {
      const result = await chatEndpointsApi.generateSetupSecret(endpoint.id);
      setRotationSecret(result.webhookSecret);
      setRotationGeneration(result.credentialRotationId ?? null);
      setRotationUncertain(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Webhook シークレットを生成できませんでした。もう一度お試しください。");
      setRotationUncertain(true);
      await checkSavedRotation(previousGeneration);
    }
    finally { setPending(false); }
  }
  return <div className="space-y-6">
    {reconnect && <div className="space-y-3">
      <p className="text-sm">保存済みの認証情報を使用して <strong>{appName}</strong> を復元します。Paperclip が App とそのインストールを確認し、イベント配信を修復します。</p>
      <p className="text-sm text-muted-foreground">エージェント、リポジトリの選択、レビュー設定、タスク履歴はこの接続に紐づいたまま残ります。別の GitHub App を作成する必要はありません。</p>
    </div>}
    {rotateWebhookSecret && <section aria-label="Webhook シークレットをローテーション" className="space-y-3">
      <h2 className="text-base font-semibold">Webhook シークレットをローテーション</h2>
      <p className="text-sm">{rotationAlreadyCommitted ? "ローテーション後のシークレットが保存されました。その値を使って再接続すると、Paperclip が GitHub の署名付き配信を確認します。" : <>新しいシークレットを生成し、<a href={gitHubAppSettingsUrl(endpoint)} target="_blank" rel="noreferrer" className="underline">GitHub App 設定</a>で Webhook シークレットを置き換えてください。再接続する前に GitHub が新しいシークレットを検証する必要があります。</>}</p>
      <p className="text-sm text-muted-foreground">生成すると以前のシークレットは直ちに無効になります。この値はここにのみ表示されます。コピーするまでこのページを開いたままにしてください。</p>
      <Button type="button" variant="outline" disabled={pending} onClick={() => void generateSecret()}>{rotationSecret || rotationAlreadyCommitted ? "別のシークレットを生成" : "Webhook シークレットを生成"}</Button>
      {rotationUncertain && <p role="status" className="text-sm">有効なシークレットが確認されていません。以前の値を使用する前に保存済みステータスを確認してください。</p>}
      {rotationUncertain && rotationSecret && <Button type="button" variant="outline" disabled={pending} onClick={async () => {
        setPending(true);
        try { if (await checkSavedRotation(rotationGeneration ?? undefined)) setError(""); }
        finally { setPending(false); }
      }}>保存済みシークレットの状態を確認</Button>}
      {rotationSecret && !rotationUncertain && <div className="space-y-2">
        <Label htmlFor="github-rotation-secret">新しい Webhook シークレット</Label>
        <Input id="github-rotation-secret" type="password" autoComplete="off" disabled={pending} readOnly value={rotationSecret} />
        {!pending && <CopyText text={rotationSecret} ariaLabel="Webhook シークレットをコピー" className="text-sm underline">Webhook シークレットをコピー</CopyText>}
      </div>}
    </section>}
    {error && <div role="alert" className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
      <p className="font-medium">{rotateWebhookSecret ? "シークレットのローテーションを完了できませんでした" : replace ? "この App を再接続できませんでした" : "保存済みの App を再接続できませんでした"}</p>
      <p className="break-words">{error}</p>
      <p>{rotateWebhookSecret ? "GitHub App 設定で最新のシークレットを使用し、GitHub が配信を検証した後に再接続をやり直してください。" : "サービスが一時的に利用できない場合はもう一度お試しください。GitHub が保存済みのキーを拒否した場合は、下の同じ App の認証情報を置き換えてください。"}</p>
    </div>}
    {reconnect && !rotateWebhookSecret && !credentialFields && <Button variant="link" className="h-auto p-0" disabled={pending} onClick={() => { setReplace(!replace); setError(""); }}>
      {replace ? "代わりに保存済みの認証情報を使用" : "App 認証情報を置き換える…"}
    </Button>}
    {replace && <div className="space-y-6">
      <div className="space-y-2 text-sm">
        <h2 className="text-base font-semibold">{reconnect ? "同じ App の認証情報を置き換える" : "既存の GitHub App を接続"}</h2>
        <p><a href={gitHubAppSettingsUrl(endpoint)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">GitHub App 設定を開く<ExternalLink className="size-3.5" /></a> から <strong>{appName}</strong> を選択してください。</p>
        <p className="text-muted-foreground">組織 (Organization) が所有している場合は、その組織の Settings → Developer settings → GitHub Apps → Edit を開きます。App を管理する権限が必要です。</p>
        {credentialFields && <p className="text-muted-foreground">以下に要求された認証情報を入力してください。他の保存済み認証情報はそのまま維持されます。</p>}
      </div>
      {needsPrivateKey && <div className="space-y-2">
        <CredentialLabel id="github-app-id" label="App ID" help="GitHub App 設定ページにある数値の App ID です。Client ID やインストール ID とは異なります。" />
        <p id="github-app-id-help" className="text-sm text-muted-foreground">App の設定ページから <strong>App ID</strong> をコピーしてください。{reconnect && "利用可能な場合は保存済みの ID が入力されています。"}</p>
        <Input id="github-app-id" aria-describedby="github-app-id-help" inputMode="numeric" value={credentials.appId} disabled={pending} aria-invalid={appIdInvalid} onChange={event => setCredentials({ ...credentials, appId: event.target.value })} />
        {appIdInvalid && <p role="alert" className="text-sm text-destructive">Client ID ではなく数値の App ID を使用してください。</p>}
      </div>}
      {needsPrivateKey && <div className="space-y-2">
        <CredentialLabel id="github-private-key" label="秘密鍵 (Private key)" help="この GitHub App からダウンロードした .pem ファイルをアップロードするか、BEGIN 行と END 行を含む全内容を貼り付けてください。" />
        <ol id="github-private-key-help" className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>同じ App の設定で、<strong>Credentials → Key pairs → New key</strong> を開きます。古い設定ページの場合は <strong>Private keys → Generate a private key</strong> を使用してください。</li>
          <li>ダウンロードした <strong>.pem</strong> ファイルを下にアップロードするか、全内容を貼り付けてください。</li>
        </ol>
        <p className="text-sm text-muted-foreground">すでに保存している .pem ファイルを再利用することもできます。GitHub では古い秘密鍵を再表示できません。同じ App に新しい鍵を作成してもインストールは維持されます。</p>
        <Input type="file" accept=".pem" aria-label="秘密鍵 PEM ファイルをアップロード" disabled={pending} onChange={async event => {
          const file = event.target.files?.[0];
          if (!file) return;
          setFileError("");
          try {
            const privateKey = await file.text();
            setCredentials(current => ({ ...current, privateKey }));
            setPrivateKeyDraft("");
          } catch { setFileError("このファイルを読み込めませんでした。もう一度試すか、下に鍵を貼り付けてください。"); }
        }} />
        <Input id="github-private-key" type="password" autoComplete="off" placeholder={keyLoaded ? "置き換える PEM 鍵を貼り付け" : "または PEM 鍵の全内容を貼り付け"} aria-describedby="github-private-key-help" disabled={pending} value={privateKeyDraft} aria-invalid={keyInvalid}
          onPaste={event => { event.preventDefault(); setCredentials({ ...credentials, privateKey: event.clipboardData.getData("text") }); setPrivateKeyDraft(""); setFileError(""); }}
          onChange={event => { setPrivateKeyDraft(event.target.value); setCredentials({ ...credentials, privateKey: event.target.value }); }} />
        {keyLoaded && <p role="status" className="text-sm">秘密鍵を読み込みました。置き換える場合は別の鍵を貼り付けるかアップロードしてください。</p>}
        {keyInvalid && <p role="alert" className="text-sm text-destructive">BEGIN 行と END 行を含む PEM 秘密鍵を使用してください。トークンや Client Secret では動作しません。</p>}
        {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}
        <a className="inline-flex items-center gap-1 text-sm underline" href="https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps" target="_blank" rel="noreferrer">GitHub の秘密鍵の手順<ExternalLink className="size-3.5" /></a>
      </div>}
      {needsWebhookSecret && <div className="space-y-2">
        <CredentialLabel id="github-webhook-secret" label="Webhook シークレット" help="この App の Webhook に設定されたシークレットです。GitHub の設定と完全に一致する必要があります。" />
        <p className="text-sm text-muted-foreground">この App の Webhook を構成したときに保存したシークレットを使用してください。手元にない場合は、GitHub App 設定で Webhook シークレットを変更し、同じ値をここに入力してください。</p>
        <Input id="github-webhook-secret" type="password" autoComplete="off" disabled={pending} value={credentials.webhookSecret} onChange={event => setCredentials({ ...credentials, webhookSecret: event.target.value })} />
      </div>}
      {credentialFields?.includes("clientSecret") && <div className="space-y-2">
        <CredentialLabel id="github-client-secret" label={t("loc.g65.clientSecret")} help="この GitHub App のユーザー認証用 Client secret です。保存済みの秘密鍵はそのまま残ります。" />
        <Input id="github-client-secret" type="password" autoComplete="off" disabled={pending} value={credentials.clientSecret ?? ""} onChange={event => setCredentials({ ...credentials, clientSecret: event.target.value })} />
      </div>}
    </div>}
    <SetupWizardFooter onSaveExit={onExit} disabled={pending}>
      <Button aria-label={actionLabel} disabled={pending || incomplete || rotationUncertain || (rotateWebhookSecret && !rotationSecret && !rotationAlreadyCommitted)} onClick={() => void connect()}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        <span className="sm:hidden" aria-hidden="true">{pending ? "確認中…" : reconnect ? "再接続" : "接続"}</span>
        <span className="hidden sm:inline" aria-hidden="true">{actionLabel}</span>
      </Button>
    </SetupWizardFooter>
  </div>;
}
