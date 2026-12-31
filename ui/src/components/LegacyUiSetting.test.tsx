// @vitest-environment jsdom
import { afterAll as __i18nAfterAll, beforeAll as __i18nBeforeAll } from "vitest";
import { i18n as __i18n } from "@/i18n";
import { DEFAULT_LOCALE as __DEFAULT_LOCALE } from "@/i18n/locales";
__i18nBeforeAll(async () => { await __i18n.changeLanguage("en"); });
__i18nAfterAll(async () => { await __i18n.changeLanguage(__DEFAULT_LOCALE); });
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { DEVICE_STORAGE_KEYS } from "@/lib/device-storage";
import { LegacyUiSetting } from "./LegacyUiSetting";

it("leaves Legacy UI off and explains a blocked preference write", () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });
  try {
    flushSync(() => root.render(<LegacyUiSetting />));
    const toggle = container.querySelector<HTMLButtonElement>('[role="switch"]')!;
    const label = container.querySelector(`#${toggle.getAttribute("aria-labelledby")}`);
    expect(label?.textContent).toBe("Legacy UI");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    flushSync(() => toggle.click());
    expect(write).toHaveBeenCalledWith(DEVICE_STORAGE_KEYS.legacyUi, "true");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Allow site storage");
  } finally {
    write.mockRestore();
    root.unmount();
  }
});
