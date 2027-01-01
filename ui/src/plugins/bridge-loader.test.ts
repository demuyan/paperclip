import * as React from "react";
import * as ReactDOM from "react-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  ensurePluginBridge,
  registerPluginBridgeHost,
  resetPluginBridgeHostForTests,
} from "./bridge-loader";

describe("bridge-loader", () => {
  // Loading the bridge's module graph can exceed the per-test timeout on a busy
  // machine, so warm it here. Importing it does not initialize the bridge.
  beforeAll(async () => { await import("./bridge-init"); }, 60_000);

  afterEach(() => {
    delete globalThis.__paperclipPluginBridge__;
    resetPluginBridgeHostForTests();
  });

  it("defers plugin bridge initialization until ensurePluginBridge is called", async () => {
    registerPluginBridgeHost(React, ReactDOM);
    expect(globalThis.__paperclipPluginBridge__).toBeUndefined();

    await ensurePluginBridge();

    expect(globalThis.__paperclipPluginBridge__).toBeDefined();
    expect(globalThis.__paperclipPluginBridge__?.react).toBe(React);
    expect(globalThis.__paperclipPluginBridge__?.reactDom).toBe(ReactDOM);
    expect(typeof globalThis.__paperclipPluginBridge__?.sdkUi?.FileTree).toBe("function");
  });

  it("no-ops when no host modules are registered", async () => {
    await ensurePluginBridge();
    expect(globalThis.__paperclipPluginBridge__).toBeUndefined();
  });

  it("deduplicates concurrent ensurePluginBridge calls", async () => {
    registerPluginBridgeHost(React, ReactDOM);
    await Promise.all([ensurePluginBridge(), ensurePluginBridge()]);
    expect(globalThis.__paperclipPluginBridge__?.react).toBe(React);
  });
});
