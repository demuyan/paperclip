import { useId, useState } from "react";
import {
  Download,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

export interface SlackAvatarProps {
  agentName: string;
  appName: string;
  avatarUrl: string;
}

/** Manual fallback shared by Slack onboarding and its Settings page. */
export function SlackAvatarContent({
  agentName,
  appName,
  avatarUrl,
  compact = false,
}: SlackAvatarProps & { compact?: boolean }) {
  const id = useId();
  const filename = `${appName.replace(/[^a-zA-Z0-9_-]+/g, "-") || "agent"}-avatar.png`;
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
      )
        throw new Error(t("loc.g66.avatarUnavailable"));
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
    <div className="space-y-8">
      <section
        aria-labelledby={`${id}-download`}
        className="flex flex-col items-start gap-6 sm:flex-row sm:items-center"
      >
        <img
          src={avatarUrl}
          width={512}
          height={512}
          alt={`${agentName} の Cliptoon アバター`}
          className="size-40 shrink-0 rounded-lg bg-muted object-contain"
        />
        <div className="space-y-3">
          <div className="space-y-1">
            <h2 id={`${id}-download`} className="text-sm font-semibold">
              {compact
                ? "エージェントのアバターをダウンロード"
                : "1. エージェントのアバターをダウンロード"}
            </h2>
            <p className="text-xs text-muted-foreground">
              PNG · 512 × 512 · Slack 用に準備済み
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
          Slack でのアップロード方法
        </summary>
        <section aria-labelledby={`${id}-upload`} className="space-y-4">
          <div className="space-y-1">
            <h2 id={`${id}-upload`} className="text-sm font-semibold">
              {compact ? "Slack にアップロード" : "2. Slack にアップロード"}
            </h2>
            <p className="text-sm text-muted-foreground">
              ダウンロードした画像を Slack のアプリ設定から直接アップロードします。
            </p>
          </div>
          <ol className="list-decimal space-y-3 pl-5 text-sm">
            <li>
              <a
                href="https://api.slack.com/apps"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                Slack アプリ設定を開く{" "}
                <ExternalLink className="inline size-3" />
              </a>{" "}
              から <strong>{appName}</strong> を選択します。
            </li>
            <li>
              <strong>{t("loc.g66.basicInformation")}</strong> を選択し、<strong>{t("loc.g66.displayInformation")}</strong> までスクロールします。
            </li>
            <li>
              <strong>{t("loc.g66.appIconPreview")}</strong> の下でアプリアイコンをクリックし、
              <span className="break-all font-mono text-xs">{filename}</span> をアップロードします。
            </li>
            <li>
              切り抜きを確定し、Slack で <strong>{t("loc.g66.saveChanges")}</strong> をクリックします。
            </li>
          </ol>
        </section>
      </details>
    </div>
  );
}


export function SlackAvatarSettings(props: SlackAvatarProps) {
  return (
    <section className="space-y-4" aria-label="Slack アバター">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">エージェントアバター</h2>
        <p className="text-sm text-muted-foreground">
          チームがエージェントを認識できるよう {props.agentName} のアバターを設定します
        </p>
      </div>
      <SlackAvatarContent {...props} compact />
    </section>
  );
}
