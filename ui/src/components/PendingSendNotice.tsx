import { Loader2 } from "lucide-react";
import { t } from "@/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shown above a composer while a send waits for the connection. The text stays
 * on this device and resends with its original request ID, so it cannot post
 * twice; the user can resend now or take the text back with Cancel.
 *
 * Without `onResendNow` (a send saved by an older version, with no stored
 * request to replay) it only says the outcome is unknown and offers Cancel.
 */
export function PendingSendNotice({
  noun = "message",
  resending,
  stalled,
  persisted = false,
  onResendNow,
  onCancel,
  className,
}: {
  /** What is being sent: "comment", "task", "update". */
  noun?: string;
  resending: boolean;
  stalled: boolean;
  persisted?: boolean;
  onResendNow?: () => void;
  onCancel: () => void;
  className?: string;
}) {
  const replayable = Boolean(onResendNow);
  const localizedNoun = ({
    get message() { return t("loc.g29.pendingSend.noun.message"); },
    comment: t("loc.g29.pendingSend.noun.comment"),
    get task() { return t("loc.g29.pendingSend.noun.task"); },
    update: t("loc.g29.pendingSend.noun.update"),
  } as Record<string, string>)[noun] ?? noun;
  const title = replayable && resending
    ? t("loc.g29.pendingSend.sending")
    : replayable && !stalled
      ? t("loc.g29.pendingSend.sendingWhenReconnected")
      : t("loc.g29.pendingSend.unconfirmed", { noun: localizedNoun });
  const storage = persisted
    ? t("loc.g29.pendingSend.savedOnDevice", { noun: localizedNoun })
    : t("loc.g29.pendingSend.storageUnavailable");
  const detail = replayable
    ? `${t("loc.g29.pendingSend.detailReplayable", { noun: localizedNoun })} ${storage}`
    : t("loc.g29.pendingSend.detailNotReplayable");
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pending-send-notice"
      className={cn("space-y-2 rounded-md border border-border bg-muted p-3 text-sm", className)}
    >
      <p className="flex items-center gap-2 font-medium">
        {resending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {title}
      </p>
      <p className="text-muted-foreground">{detail}</p>
      <div className="flex items-center gap-2">
        {onResendNow ? (
          <Button type="button" size="sm" variant="outline" disabled={resending} onClick={onResendNow}>
            {t("loc.g29.pendingSend.resendNow")}
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="ghost" disabled={resending} onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
