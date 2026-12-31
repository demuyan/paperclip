import type { ReactNode } from "react";
import type { ProviderFailure } from "@paperclipai/shared";
import type { BannerTone } from "@/lib/status-colors";
import { InlineBanner } from "./InlineBanner";
import { t } from "@/i18n";

const labelKeys: Record<ProviderFailure["category"], string> = {
  rate_limit: "loc.g31.failureRateLimit", quota_exhausted: "loc.g31.failureQuotaExhausted",
  authentication: "loc.g31.failureAuthentication", permission: "loc.g31.failurePermission",
  model_unavailable: "loc.g31.failureModelUnavailable", invalid_request: "loc.g31.failureInvalidRequest",
  overloaded: "loc.g31.failureOverloaded", timeout: "loc.g31.failureTimeout", unknown: "loc.g31.failureUnknown",
};

const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// Claude embeds the reset clock in prose. Only translate explicitly UTC reset times.
export function localizeResetTime({ message, retryAt }: Pick<ProviderFailure, "message" | "retryAt">,
  now = new Date(), timeZone?: string, locale?: string) {
  return message.replace(
    /\b(resets\s+)(?:(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s+)?(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(am|pm)\s*\(UTC\)/gi,
    (_, prefix, day, hour, minute, period) => {
      const hours = Number(hour) % 12 + (period.toLowerCase() === "pm" ? 12 : 0);
      const minutes = Number(minute ?? 0);
      const weekday = day ? weekdays.indexOf(day.toLowerCase()) : undefined;
      // Use a matching provider timestamp when available. For clock-only messages
      // use the next occurrence so the local UTC offset includes DST changes.
      const reset = new Date(retryAt ?? NaN);
      if (reset.getUTCHours() !== hours || reset.getUTCMinutes() !== minutes ||
          (weekday !== undefined && reset.getUTCDay() !== weekday)) {
        reset.setTime(now.getTime());
        reset.setUTCHours(hours, minutes, 0, 0);
        if (weekday !== undefined) {
          reset.setUTCDate(reset.getUTCDate() + (weekday - reset.getUTCDay() + 7) % 7);
        }
        if (reset < now) reset.setUTCDate(reset.getUTCDate() + (weekday === undefined ? 1 : 7));
      }
      const localDay = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(reset);
      const showDay = day || localDay.toLowerCase() !== weekdays[reset.getUTCDay()];
      return prefix + new Intl.DateTimeFormat(locale, {
        timeZone, weekday: showDay ? "short" : undefined,
        hour: "numeric", minute: "2-digit", timeZoneName: "short",
      }).format(reset);
    },
  );
}

export function ProviderFailureNotice({
  failure,
  tone = "danger",
  retryingAutomatically = false,
  actions,
  children,
  className,
}: {
  failure: ProviderFailure;
  tone?: BannerTone;
  retryingAutomatically?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const provider = ({ anthropic: "Claude", openai: "OpenAI", antigravity: "Google Antigravity", google: "Google", get sandbox() { return t("loc.g31.sandboxProvider"); } } as Record<string, string>)[failure.provider] ?? failure.provider;
  return (
    <InlineBanner tone={tone} title={`${provider}: ${t(labelKeys[failure.category])}`} actions={actions} className={className}>
      <div className="flex flex-col gap-2">
        <p className="whitespace-pre-wrap break-words">{localizeResetTime(failure)}</p>
        {!retryingAutomatically ? (
          <p className="text-xs text-muted-foreground">
            {/* Provider codes and HTTP statuses stay in the run's diagnostics, not in front of people. */}
            {failure.phase === "startup" ? t("loc.g31.failedBeforeWork") : t("loc.g31.failedDuringWork")}
          </p>
        ) : null}
        {!retryingAutomatically && failure.requestId ? (
          <p className="font-mono text-xs text-muted-foreground">{t("loc.g31.requestLabel")} {failure.requestId}</p>
        ) : null}
        {children}
      </div>
    </InlineBanner>
  );
}
