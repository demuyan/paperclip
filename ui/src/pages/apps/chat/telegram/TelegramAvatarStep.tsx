import { useId, useState } from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

export interface TelegramAvatarProps {
  agentName: string;
  botUsername?: string | null;
  avatarUrl: string;
}

/** Manual BotFather avatar download shared by Telegram setup and Settings. */
export function TelegramAvatarContent({
  agentName,
  botUsername,
  avatarUrl,
  compact = false,
}: TelegramAvatarProps & { compact?: boolean }) {
  const id = useId();
  const cleanUsername = botUsername?.replace(/^@/, "").trim();
  const slug = (cleanUsername || agentName).replace(/[^a-zA-Z0-9_-]+/g, "-") || "agent";
  const filename = `${slug}-avatar.png`;
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError(false);
    try {
      const response = await fetch(avatarUrl);
      if (
        !response.ok ||
        !response.headers.get("content-type")?.startsWith("image/png")
      ) {
        throw new Error(t("loc.g66.avatarUnavailable"));
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby={`${id}-download`}
        className="flex flex-col items-start gap-6 sm:flex-row sm:items-center"
      >
        <img
          src={avatarUrl}
          width={512}
          height={512}
          alt={`${agentName} のアバター`}
          className="size-36 shrink-0 rounded-lg bg-muted object-contain"
        />
        <div className="space-y-3">
          <div className="space-y-1">
            <h2 id={`${id}-download`} className="text-sm font-semibold">
              {compact
                ? "エージェントのアバターをダウンロード"
                : "1. エージェントのアバターをダウンロード"}
            </h2>
            <p className="text-xs text-muted-foreground">
              PNG · 512 × 512 · Telegram 用に準備済み
            </p>
          </div>
          <Button variant="outline" asChild>
            <a
              href={avatarUrl}
              download={filename}
              aria-disabled={downloading}
              onClick={(event) => {
                event.preventDefault();
                void download();
              }}
            >
              {downloading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              アバターをダウンロード
            </a>
          </Button>
          {downloadError && (
            <p role="alert" className="text-sm text-destructive">
              アバターをダウンロードできませんでした。もう一度お試しください。
            </p>
          )}
        </div>
      </section>

      <details open={compact ? undefined : true} className="space-y-4">
        <summary
          className={
            compact
              ? "cursor-pointer text-sm underline underline-offset-4"
              : "hidden"
          }
        >
          BotFather でボットの画像を設定する方法
        </summary>
        <section aria-labelledby={`${id}-upload`} className="space-y-3">
          <div className="space-y-1">
            <h2 id={`${id}-upload`} className="text-sm font-semibold">
              {compact
                ? "BotFather でアップロード"
                : "2. BotFather でアップロード"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Telegram のボットプロフィール画像は BotFather を通じて設定します。
            </p>
          </div>
          <ol className="list-decimal space-y-2.5 pl-5 text-sm">
            <li>
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                @BotFather を開く <ExternalLink className="inline size-3" />
              </a>{" "}
              から <code className="font-mono">/setuserpic</code> を送信します。
            </li>
            <li>
              <strong>
                {cleanUsername ? `@${cleanUsername}` : agentName}
              </strong>
              を選択します。
            </li>
            <li>
              <span className="break-all font-mono text-xs">{filename}</span> をファイルではなく写真として送信し、ボットのアバターを更新します。
            </li>
          </ol>
        </section>
      </details>
    </div>
  );
}

export function TelegramAvatarSettings(props: TelegramAvatarProps) {
  return (
    <details className="space-y-4 rounded-lg border border-border p-4">
      <summary className="cursor-pointer text-sm font-semibold">
        ボットアバター
      </summary>
      <div className="pt-3">
        <TelegramAvatarContent {...props} compact />
      </div>
    </details>
  );
}
