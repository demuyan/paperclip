import animatedHero from "../../../announcements/examples/animated/assets/78bafb6adbfd9da899cdbb5d934b4c0b9df5d419d6f0a5104a87a7b25dcc6bd8.html?raw";
import type { Announcement } from "@paperclipai/shared";
import { t } from "@/i18n";

/** Design guide / Storybook only. Never a runtime feed fallback. */
export const announcementPreview: Announcement = {
  id: "preview-work-together",
  get eyebrow() { return t("loc.g58.announcementEyebrow"); },
  title: t("loc.g58.announcementTitle"),
  get description() { return t("loc.g58.announcementDescription"); },
  image: { path: `assets/${"0".repeat(64)}.png`, get alt() { return t("loc.g58.announcementImageAlt"); } },
  secondaryLink: { kind: "external", get label() { return t("loc.g58.announcementLearnMore"); }, url: "https://paperclip.ing" },
  primaryAction: { kind: "route", get label() { return t("loc.g58.announcementExploreProjects"); }, path: "/projects" },
};

export const announcementAnimationPreview: Announcement = {
  ...announcementPreview,
  animation: { path: "assets/78bafb6adbfd9da899cdbb5d934b4c0b9df5d419d6f0a5104a87a7b25dcc6bd8.html", get alt() { return t("loc.g58.announcementAnimationAlt"); } },
};
export const announcementAnimationPreviewSrc = `data:text/html;charset=utf-8,${encodeURIComponent(animatedHero)}`;
