import type { AiSignInRemoval, ManagedGoogleAccessRemoval } from "@paperclipai/shared";
import { t } from "@/i18n";
import type { ToastAction, ToastInput, ToastTone } from "../../context/ToastContext";

export const GOOGLE_THIRD_PARTY_ACCESS_URL = "https://myaccount.google.com/connections";

export function googleContentDeletionNotice() { return t("loc.g55.googleContentDeletionNotice"); }

export interface GoogleAccessRemovalNotice {
  body: string;
  tone: ToastTone;
  action?: ToastAction;
}

const openGoogleAccountConnections: ToastAction = {
  get label() { return t("loc.g55.openGoogleAccountConnections"); },
  onClick: () => { window.open(GOOGLE_THIRD_PARTY_ACCESS_URL, "_blank", "noopener,noreferrer"); },
};

export function googleAccessRemovalNotice(
  providerAccess: ManagedGoogleAccessRemoval | null | undefined,
  removed: "connection" | "credentials" = "connection",
): GoogleAccessRemovalNotice | null {
  if (providerAccess?.provider !== "google") return null;
  if (providerAccess.result === "ended") {
    return { tone: "success", get body() { return t("loc.g55.googleAccessEnded"); } };
  }
  if (providerAccess.result === "ended_unconfirmed") {
    return {
      tone: "info",
      get body() { return t("loc.g55.googleAccessEndedUnconfirmed"); },
      action: openGoogleAccountConnections,
    };
  }
  if (providerAccess.result === "other_connections_remain") {
    return {
      tone: "success",
      get body() { return t("loc.g55.googleOtherConnectionsRemain"); },
    };
  }
  if (providerAccess.result === "retrying") {
    return {
      tone: "info",
      get body() { return t("loc.g55.googleAccessRetrying"); },
    };
  }
  return {
    tone: "warn",
    get body() { return t("loc.g55.googleRemovalFailed", {
      removed: removed === "connection" ? t("loc.g55.connection") : t("loc.g55.credentials"),
    }); },
    action: openGoogleAccountConnections,
  };
}

export function aiSignInRemovalNotice(removal: AiSignInRemoval | null | undefined): GoogleAccessRemovalNotice | null {
  if (removal?.provider !== "google") return null;
  if (removal.savedSignIn === "not_deleted") {
    return { tone: "warn", get body() { return t("loc.g55.googleSignInDeleteFailed"); } };
  }
  const kept = removal.savedSignIn === "kept_shared"
    ? t("loc.g55.googleSignInKeptShared")
    : t("loc.g55.googleSignInDeleted");
  return {
    tone: "info",
    body: `${kept} ${t("loc.g55.googleSignInStillValid")}`,
    action: openGoogleAccountConnections,
  };
}

export function connectionRemovalToast(input: {
  title: string;
  body: string;
  providerAccess: ManagedGoogleAccessRemoval | null | undefined;
  signInRemoval?: AiSignInRemoval | null;
}): ToastInput {
  const notice = googleAccessRemovalNotice(input.providerAccess) ?? aiSignInRemovalNotice(input.signInRemoval);
  return {
    title: input.title,
    body: notice ? `${input.body} ${notice.body}` : input.body,
    tone: notice?.tone ?? "success",
    ...(notice?.action ? { action: notice.action } : {}),
  };
}

export function googleAccessRetrySummary(type: "google_access_ended" | "google_access_not_ended", details: Record<string, unknown> | null): string {
  if (type === "google_access_ended") return t("loc.g55.googleAccessEndedSummary");
  if (details?.result === "other_connections_remain") return t("loc.g55.googleAccessKeptSummary");
  return t("loc.g55.googleAccessStoppedSummary");
}
