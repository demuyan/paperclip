import { afterAll as __i18nAfterAll, beforeAll as __i18nBeforeAll } from "vitest";
import { i18n as __i18n } from "@/i18n";
import { DEFAULT_LOCALE as __DEFAULT_LOCALE } from "@/i18n/locales";
__i18nBeforeAll(async () => { await __i18n.changeLanguage("en"); });
__i18nAfterAll(async () => { await __i18n.changeLanguage(__DEFAULT_LOCALE); });
import { describe, expect, it } from "vitest";

import { nextWorkMode, titleForPendingWorkMode, workModeMetaList } from "./work-mode-meta";

describe("work mode metadata", () => {
  it("orders issue work modes as auto, planning, then ask", () => {
    expect(workModeMetaList().map((mode) => mode.value)).toEqual(["standard", "planning", "ask"]);
    expect(workModeMetaList().map((mode) => mode.label)).toEqual(["Auto mode", "Plan mode", "Ask mode"]);
  });

  it("cycles issue work modes as auto, planning, ask, then auto", () => {
    expect(nextWorkMode("standard")).toBe("planning");
    expect(nextWorkMode("planning")).toBe("ask");
    expect(nextWorkMode("ask")).toBe("standard");
  });

  it("uses graduated tooltip copy", () => {
    expect(titleForPendingWorkMode("standard")).toBe("Auto mode for this submission. Click to change.");
    expect(titleForPendingWorkMode("planning")).toBe("Plan mode is on for this submission. Click to change.");
  });
});
