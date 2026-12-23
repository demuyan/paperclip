import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/context/ToastContext";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { copyTextToClipboard } from "@/lib/clipboard";
import { telegramBotLink } from "./setup-state";

export function TelegramSettingsSection({
  botUsername,
  telegramTransport,
}: {
  botUsername: string | null | undefined;
  telegramTransport?: string | null;
}) {
  const { pushToast } = useToast();
  const [linkCopied, setLinkCopied] = useState(false);
  const [commandCopied, setCommandCopied] = useState(false);

  const cleanUsername = botUsername?.replace(/^@/, "") ?? "bot_username";
  const dmUrl = telegramBotLink(botUsername);
  const groupCommand = `/task@${cleanUsername} <request>`;

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Telegram で会話を始める</h2>
      <div className="space-y-3 rounded-lg border border-border p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              ダイレクトメッセージリンク
            </p>
            <a
              href={dmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-mono text-sm underline underline-offset-4"
            >
              {dmUrl}
            </a>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void copyTextToClipboard(dmUrl).then(
                () => setLinkCopied(true),
                () => pushToast({ title: "リンクをコピーできませんでした", tone: "error" }),
              );
            }}
          >
            {linkCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {linkCopied ? "コピーしました" : "リンクをコピー"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              グループ / フォーラムのトリガー
            </p>
            <code className="font-mono text-sm">{groupCommand}</code>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void copyTextToClipboard(groupCommand).then(
                () => setCommandCopied(true),
                () =>
                  pushToast({ title: "コマンドをコピーできませんでした", tone: "error" }),
              );
            }}
          >
            {commandCopied ? (
              <Check className="size-4" />
            ) : (
              <Copy className="size-4" />
            )}
            {commandCopied ? "コピーしました" : "コマンドをコピー"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Telegram のデフォルトのプライバシーモードでは、グループ内の通常のメンションは配信されません。グループで作業を開始・継続するには{" "}
          <code className="font-mono">/task@{cleanUsername}</code> を使用するか、ボットのメッセージに直接返信してください。
          {telegramTransport === "long_polling"
            ? " ローカルのロングポーリングで接続されています。"
            : ""}
        </p>
      </div>
    </div>
  );
}

export function TelegramInviteDialog({
  assignedAgentName,
  botUsername,
}: {
  assignedAgentName: string;
  botUsername: string | null | undefined;
}) {
  const { pushToast } = useToast();
  const [linkCopied, setLinkCopied] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);

  const cleanUsername = botUsername?.replace(/^@/, "") ?? "your_bot";
  const connectDeepLink = telegramBotLink(botUsername, "connect");
  const inviteText = `Telegram で ${assignedAgentName} と話す: ${connectDeepLink}\n「開始」をタップ（または @${cleanUsername} とのダイレクトメッセージで /connect を送信）し、ボットのプライベートリンクを開いて Paperclip にサインインしてアカウントを確認してください。組織に初めて参加する場合は、管理者にアクセス承認をリクエストしてください。`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>メンバーを招待</Button>
      </DialogTrigger>
      <DialogContent className={ANALYTICS_MASK_CLASS}>
        <DialogHeader>
          <DialogTitle>{assignedAgentName} と会話するメンバーを招待</DialogTitle>
          <DialogDescription>
            Telegram 上の相手に以下の手順を共有してください。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <ol className="list-decimal space-y-3 pl-5">
            <li>
              <a
                href={connectDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all font-mono underline underline-offset-4"
              >
                {connectDeepLink}
              </a>{" "}
              を開いて <strong>開始</strong> をタップします（または <code className="font-mono">@{cleanUsername}</code> とのダイレクトメッセージで <code className="font-mono">/connect</code> を送信します）。
            </li>
            <li>
              ボットのプライベートリンクを開き、Paperclip にサインインして Telegram アカウントを確認します。
            </li>
            <li>
              この組織に初めて参加する場合は、アクセスをリクエストして管理者の承認を待ちます。
            </li>
          </ol>
          <p className="text-muted-foreground">
            確認リンクは個人専用で、15 分後に期限切れになります。
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                void copyTextToClipboard(connectDeepLink).then(
                  () => setLinkCopied(true),
                  () =>
                    pushToast({ title: "リンクをコピーできませんでした", tone: "error" }),
                );
              }}
            >
              {linkCopied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {linkCopied ? "コピーしました" : "リンクをコピー"}
            </Button>
            <Button
              onClick={() => {
                void copyTextToClipboard(inviteText).then(
                  () => setInviteCopied(true),
                  () =>
                    pushToast({
                      title: "招待をコピーできませんでした",
                      tone: "error",
                    }),
                );
              }}
            >
              {inviteCopied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {inviteCopied ? "招待をコピーしました" : "招待をコピー"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
