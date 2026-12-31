import { Inbox, ShieldCheck, type LucideIcon } from "lucide-react";
import { t } from "@/i18n";

/** The label is a getter so it follows the active language without changing callers. */
function appTab<Key extends string>(key: Key, labelKey: string, icon: LucideIcon) {
  return { key, icon, get label() { return t(labelKey); } };
}

export const APP_TABS = [
  appTab("permissions", "miscScreens.apps.tab.permissions", ShieldCheck),
  appTab("review", "miscScreens.apps.tab.review", Inbox),
] as const;

export type AppTabKey = (typeof APP_TABS)[number]["key"];

export function appTabHref(connectionId: string, tab: AppTabKey): string {
  return `/apps/${connectionId}/${tab}`;
}

export function appApplicationTabHref(applicationId: string, tab: AppTabKey): string {
  return `/apps/app/${applicationId}/${tab}`;
}

export function isAppTabKey(value: string | undefined): value is AppTabKey {
  return APP_TABS.some((tab) => tab.key === value);
}

export function appTabLabel(tabKey: AppTabKey): string {
  return APP_TABS.find((tab) => tab.key === tabKey)?.label ?? t("miscScreens.apps.tab.permissions");
}
