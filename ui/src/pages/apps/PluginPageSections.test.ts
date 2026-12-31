import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { i18n } from "@/i18n";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import type { ConnectionMethodDef } from "@paperclipai/shared";
import { pluginHost, pluginSignIn } from "./PluginPageSections";

const method = (auth: ConnectionMethodDef["auth"], serverUrl?: string) =>
  ({ key: auth, transport: "mcp_remote", auth, ownershipModes: [], whenToUse: "", defaults: serverUrl ? { serverUrl } : undefined }) as unknown as ConnectionMethodDef;

// The sign-in labels are asserted in English, so pin the locale for this file.
beforeAll(async () => { await i18n.changeLanguage("en"); });
afterAll(async () => { await i18n.changeLanguage(DEFAULT_LOCALE); });

describe("plugin page facts", () => {
  it("reads the host from the first method that names a valid server", () => {
    expect(pluginHost([method("oauth"), method("api_key", "not a url"), method("api_key", "https://api.example.com/mcp/")])).toBe("api.example.com");
    expect(pluginHost([method("oauth")])).toBeNull();
    expect(pluginHost(undefined)).toBeNull();
  });

  it("lists each sign-in kind once, in definition order", () => {
    expect(pluginSignIn([method("oauth"), method("api_key"), method("oauth")])).toBe("OAuth or API key");
    expect(pluginSignIn([method("none")])).toBe("No sign-in");
    expect(pluginSignIn([])).toBeNull();
  });
});
