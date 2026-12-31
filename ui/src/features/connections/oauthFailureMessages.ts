import { isTransientUpstreamHttpStatus } from "@paperclipai/shared";
import { t } from "@/i18n";

const DEFAULT_OAUTH_FAILURE_KEY = "miscScreens.oauthFailure.default";

/** Provider error → translation key; resolved when the message is built. */
const OAUTH_PROVIDER_ERROR_COPY = new Map<string, string>([
  ["invalid_scope", "miscScreens.oauthFailure.provider.invalid_scope"],
  ["invalid_redirect_uri", "miscScreens.oauthFailure.provider.invalid_redirect_uri"],
  ["invalid_client", "miscScreens.oauthFailure.provider.invalid_client"],
  ["unauthorized_client", "miscScreens.oauthFailure.provider.unauthorized_client"],
  ["invalid_grant", "miscScreens.oauthFailure.provider.invalid_grant"],
  ["invalid_request", "miscScreens.oauthFailure.provider.invalid_request"],
  ["invalid_client_metadata", "miscScreens.oauthFailure.provider.clientRegistrationRejected"],
  ["invalid_software_statement", "miscScreens.oauthFailure.provider.clientRegistrationRejected"],
  ["unapproved_software_statement", "miscScreens.oauthFailure.provider.clientRegistrationRejected"],
  ["unsupported_grant_type", "miscScreens.oauthFailure.provider.unsupported_grant_type"],
  ["unsupported_response_type", "miscScreens.oauthFailure.provider.unsupported_response_type"],
  ["server_error", "miscScreens.oauthFailure.provider.server_error"],
  ["temporarily_unavailable", "miscScreens.oauthFailure.provider.temporarily_unavailable"],
  ["account_selection_required", "miscScreens.oauthFailure.provider.account_selection_required"],
  ["consent_required", "miscScreens.oauthFailure.provider.consent_required"],
  ["interaction_required", "miscScreens.oauthFailure.provider.interaction_required"],
  ["login_required", "miscScreens.oauthFailure.provider.login_required"],
]);

export interface OAuthApiErrorDetails {
  code: string | null;
  providerError: string | null;
  upstreamStatus: number | null;
  connectionId: string | null;
}

export function allowlistedOAuthProviderError(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value === "access_denied" || OAUTH_PROVIDER_ERROR_COPY.has(value)) return value;
  return null;
}

export function readConnectionIntentOAuthFailureCode(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const code = (data as { code?: unknown }).code;
  return typeof code === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(code) ? code : null;
}

export function readConnectionIntentOAuthProviderError(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  return allowlistedOAuthProviderError((data as { providerError?: unknown }).providerError);
}

export function readOAuthApiErrorDetails(error: unknown): OAuthApiErrorDetails {
  if (!error || typeof error !== "object") {
    return { code: null, providerError: null, upstreamStatus: null, connectionId: null };
  }
  const body = (error as { body?: unknown }).body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { code: null, providerError: null, upstreamStatus: null, connectionId: null };
  }
  const record = body as { code?: unknown; details?: unknown };
  const details = record.details && typeof record.details === "object" && !Array.isArray(record.details)
    ? (record.details as { code?: unknown; providerError?: unknown; status?: unknown; connectionId?: unknown })
    : null;
  const code = typeof details?.code === "string"
    ? details.code
    : typeof record.code === "string"
      ? record.code
      : null;
  const providerError = allowlistedOAuthProviderError(details?.providerError);
  const upstreamStatus = typeof details?.status === "number" && Number.isFinite(details.status)
    ? details.status
    : null;
  const connectionId = typeof details?.connectionId === "string" && details.connectionId.trim()
    ? details.connectionId.trim()
    : null;
  return { code, providerError, upstreamStatus, connectionId };
}

export function oauthFailureMessage(
  code: string | null,
  providerError?: string | null,
  upstreamStatus?: number | null,
): string {
  const safeProviderError = allowlistedOAuthProviderError(providerError);
  if (code === "oauth_dynamic_client_registration_failed" && safeProviderError === "invalid_redirect_uri") {
    return t("miscScreens.oauthFailure.dcrCallbackRejected");
  }
  if (safeProviderError && safeProviderError !== "access_denied") {
    const providerCopyKey = OAUTH_PROVIDER_ERROR_COPY.get(safeProviderError);
    if (providerCopyKey) return t(providerCopyKey);
  }
  switch (code) {
    case "oauth_state_expired":
    case "oauth_state_missing":
      return t("miscScreens.oauthFailure.stateExpired");
    case "oauth_session_mismatch":
      return t("miscScreens.oauthFailure.sessionMismatch");
    case "oauth_redirect_origin_unsupported":
      return t("miscScreens.oauthFailure.redirectOriginUnsupported");
    case "oauth_dynamic_client_registration_failed":
      if (upstreamStatus === 429) {
        return t("miscScreens.oauthFailure.dcrRateLimited");
      }
      if (isTransientUpstreamHttpStatus(upstreamStatus)) {
        return t("miscScreens.oauthFailure.dcrTemporaryError");
      }
      return t("miscScreens.oauthFailure.dcrRefused");
    case "oauth_dcr_response_invalid":
      return t("miscScreens.oauthFailure.dcrResponseInvalid");
    case "oauth_metadata_failed":
      return t("miscScreens.oauthFailure.metadataFailed");
    case "oauth_token_exchange_failed":
    case "oauth_token_endpoint_rejected":
    case "oauth_access_token_missing":
      return t("miscScreens.oauthFailure.tokenExchangeFailed");
    case "oauth_insufficient_scope":
    case "oauth_scope_grant_invalid":
      return t("miscScreens.oauthFailure.insufficientScope");
    case "slack_mcp_access_disabled":
      return t("miscScreens.oauthFailure.slackMcpDisabled");
    case "github_installation_required":
      return t("miscScreens.oauthFailure.githubInstallationRequired");
    default:
      return t(DEFAULT_OAUTH_FAILURE_KEY);
  }
}

export function oauthStartFailureMessage(error: unknown, fallback: string): string {
  const { code, providerError, upstreamStatus } = readOAuthApiErrorDetails(error);
  if (code === "invalid_grant") {
    return t("miscScreens.oauthFailure.authorizationExpired");
  }
  if (
    code === "oauth_dynamic_client_registration_failed"
    || code === "oauth_dcr_response_invalid"
    || code === "oauth_metadata_failed"
  ) {
    return oauthFailureMessage(code, providerError, upstreamStatus);
  }
  return fallback;
}

export function oauthCallbackErrorMessage(
  outcome: string | null,
  code: string | null,
  providerError?: string | null,
): string {
  const safeProviderError = allowlistedOAuthProviderError(providerError);
  if (code === "github_installation_required") {
    return t("miscScreens.oauthFailure.githubAccessRequired");
  }
  const specific = oauthFailureMessage(
    code && code !== "oauth_authorization_denied" ? code : null,
    safeProviderError,
  );
  if (specific !== t(DEFAULT_OAUTH_FAILURE_KEY)) return specific;
  if (outcome === "denied" || safeProviderError === "access_denied") {
    return t("miscScreens.oauthFailure.cancelled");
  }
  return t("miscScreens.oauthFailure.incompleteSaved");
}
