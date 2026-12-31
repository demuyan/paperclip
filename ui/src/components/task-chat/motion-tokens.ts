import { t } from "@/i18n";

/**
 * Catalog of the redesign's motion tokens. This mirrors the `--motion-*`
 * custom properties declared in ui/src/index.css and its motion token import, and is the list the dev
 * tweak panel renders controls from.
 *
 * A finish-line test parses the token layer for `--motion-*` declarations and asserts
 * this catalog is 1:1 with them, so the two can never silently drift: add a
 * shared --motion-* token to the token layer and you must add it here (and vice-versa).
 */

export type MotionTokenKind = "time" | "easing";

export interface MotionTokenDef {
  /** CSS custom property name, including leading `--`. */
  name: string;
  /** Display group in the tweak panel. */
  group: string;
  kind: MotionTokenKind;
  /** Slider bounds for time tokens (ms). */
  min?: number;
  max?: number;
  step?: number;
}

export const MOTION_TOKENS: MotionTokenDef[] = [
  // Easing primitives
  { name: "--motion-ease-out-expo", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-question-fold", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-standard", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-out", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-scroll-pill-in", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-scroll-pill-out", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-in", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-pane-width-reset", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-pane-reveal", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },
  { name: "--motion-ease-primary-crown-burst", get group() { return t("loc.g45.groupEasing"); }, kind: "easing" },

  // Duration primitives
  { name: "--motion-duration-instant", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-duration-fast", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-duration-base", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-duration-slow", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-duration-deliberate", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 2000, step: 10 },
  // Shared enter/exit/swap primitives owned by the decision/quicklook motion
  // block in index.css.
  { name: "--motion-duration-enter", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-duration-exit", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-duration-swap", get group() { return t("loc.g45.groupDurations"); }, kind: "time", min: 0, max: 1000, step: 10 },

  // State/component-scoped
  { name: "--motion-marker-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-welcome-character-interval", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 100, step: 1 },
  { name: "--motion-bubble-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-cot-line-stagger", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 300, step: 5 },
  { name: "--motion-cot-collapse", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-tool-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-diff-reveal", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-status-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-status-exit", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-status-notice-fade", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-approval-pulse", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 3000, step: 20 },
  { name: "--motion-plan-entry-stagger", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 300, step: 5 },
  { name: "--motion-plan-check", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-question-fold", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-question-fold-delay", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 350, step: 5 },
  { name: "--motion-question-page-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-count-tween", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-streaming-cursor-blink", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 3000, step: 20 },
  { name: "--motion-turn-fold", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-conversation-handoff-fade", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-conversation-handoff-fold", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-conversation-word-fade", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-conversation-word-stagger", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 150, step: 5 },
  { name: "--motion-conversation-tool-shimmer", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 5000, step: 50 },
  { name: "--motion-sandbox-playback-step", get group() { return t("loc.g45.groupPreview"); }, kind: "time", min: 0, max: 10000, step: 100 },
  { name: "--motion-sandbox-stream-tick", get group() { return t("loc.g45.groupPreview"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-sandbox-word-tick", get group() { return t("loc.g45.groupPreview"); }, kind: "time", min: 0, max: 1000, step: 10 },
  { name: "--motion-turn-meta", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-line-scroll", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-interstitial-dwell", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 10000, step: 100 },
  { name: "--motion-scroll-pill-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-scroll-pill-exit", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-mobile-nav-enter", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-mobile-nav-exit", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-scrollbar-idle-delay", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 2000, step: 10 },
  { name: "--motion-pane-glide", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-pane-reveal", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-pane-width-reset", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-side-panel-tab", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-primary-crown-pop", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1500, step: 10 },
  { name: "--motion-primary-crown-pop-delay", get group() { return t("loc.g45.groupStates"); }, kind: "time", min: 0, max: 1000, step: 10 },
];

/** Common easing presets offered by the tweak panel's easing picker. */
export const EASING_PRESETS: { label: string; value: string }[] = [
  { get label() { return t("loc.g45.easingEaseOutExpoHouse"); }, value: "cubic-bezier(0.16, 1, 0.3, 1)" },
  { get label() { return t("loc.g45.easingStandardHouse"); }, value: "cubic-bezier(0.4, 0, 0.2, 1)" },
  { label: "ease-out", value: "cubic-bezier(0, 0, 0.2, 1)" },
  { label: "ease-in-out", value: "cubic-bezier(0.42, 0, 0.58, 1)" },
  { label: "linear", value: "linear" },
];

/** Ordered list of the panel's groups. */
export const MOTION_TOKEN_GROUPS: string[] = Array.from(
  new Set(MOTION_TOKENS.map((t) => t.group)),
);

/** Fallback emitted by the tweak-panel export when a token has no value. */
export const MOTION_TOKEN_EXPORT_FALLBACK = "0ms";

/** Parse a CSS time value ("240ms" / "1.6s") to milliseconds. */
export function parseCssTimeMs(value: string): number {
  const v = value.trim();
  if (v.endsWith("ms")) return parseFloat(v);
  if (v.endsWith("s")) return parseFloat(v) * 1000;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

export function motionTokenMs(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
  const ms = parseCssTimeMs(raw);
  return Number.isFinite(ms) ? ms : 0;
}
