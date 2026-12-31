import { InlineBanner } from "@/components/InlineBanner";
import { t } from "@/i18n";
import { webhookUrlWarningReason } from "@/lib/webhook-url-warning";

const warnings = {
  loopback: {
    get title() { return t("loc.g37.webhookWarningLoopbackTitle"); },
    message: t("loc.g37.webhookWarningLoopbackMessage"),
  },
  private: {
    get title() { return t("loc.g37.webhookWarningPrivateTitle"); },
    message: t("loc.g37.webhookWarningPrivateMessage"),
  },
  tailscale: {
    get title() { return t("loc.g37.webhookWarningTailscaleTitle"); },
    message: t("loc.g37.webhookWarningTailscaleMessage"),
  },
  https: {
    get title() { return t("loc.g37.webhookWarningHttpsTitle"); },
    message: t("loc.g37.webhookWarningHttpsMessage"),
  },
  invalid: {
    get title() { return t("loc.g37.webhookWarningInvalidTitle"); },
    message: t("loc.g37.webhookWarningInvalidMessage"),
  },
};

export function WebhookUrlWarning({ url }: { url: string }) {
  const reason = webhookUrlWarningReason(url);
  if (!reason) return null;
  const warning = warnings[reason];
  return <InlineBanner tone="warning" title={warning.title}>
    <div className="space-y-2">
      <p>{warning.message}</p>
      <p>{t("loc.g37.webhookWarningContinueNote")}</p>
      <a className="underline underline-offset-4" href="https://docs.paperclip.ing/reference/deploy/https/" target="_blank" rel="noopener noreferrer">{t("loc.g37.webhookWarningLearnMore")}</a>
    </div>
  </InlineBanner>;
}
