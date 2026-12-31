// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@/i18n";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { DecisionBadge, RelativeTime, tRich } from "./shared";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("tools shared copy", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-16T12:00:00.000Z"));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    await i18n.changeLanguage(DEFAULT_LOCALE);
  });

  function relativeTimes() {
    return (
      <>
        <span data-case="never"><RelativeTime value={null} /></span>
        <span data-case="now"><RelativeTime value="2026-06-16T12:00:10.000Z" /></span>
        <span data-case="future-days"><RelativeTime value="2026-06-21T12:00:00.000Z" /></span>
        <span data-case="past-days"><RelativeTime value="2026-06-13T12:00:00.000Z" /></span>
        <span data-case="past-hours"><RelativeTime value="2026-06-16T09:00:00.000Z" /></span>
        <span data-case="future-minutes"><RelativeTime value="2026-06-16T12:07:00.000Z" /></span>
      </>
    );
  }

  function textOf(name: string) {
    return container.querySelector(`[data-case="${name}"]`)?.textContent;
  }

  it("renders relative times in Japanese by default", () => {
    act(() => root.render(relativeTimes()));

    expect(textOf("never")).toBe("なし");
    expect(textOf("now")).toBe("たった今");
    expect(textOf("future-days")).toBe("5日後");
    expect(textOf("past-days")).toBe("3日前");
    expect(textOf("past-hours")).toBe("3時間前");
    expect(textOf("future-minutes")).toBe("7分後");
    expect(container.textContent).not.toMatch(/never|just now|ago|in \d/);
  });

  it("keeps the English relative times and follows a language change", async () => {
    act(() => root.render(relativeTimes()));
    await act(async () => {
      await i18n.changeLanguage("en");
    });

    expect(textOf("never")).toBe("never");
    expect(textOf("now")).toBe("just now");
    expect(textOf("future-days")).toBe("in 5d");
    expect(textOf("past-days")).toBe("3d ago");
    expect(textOf("past-hours")).toBe("3h ago");
    expect(textOf("future-minutes")).toBe("in 7m");
  });

  it("translates decision badges and keeps unknown decisions verbatim", () => {
    act(() =>
      root.render(
        <>
          <span data-case="approval"><DecisionBadge decision="require_approval" /></span>
          <span data-case="custom"><DecisionBadge decision="custom_decision" /></span>
        </>,
      ),
    );

    expect(textOf("approval")).toBe("承認が必要");
    expect(textOf("custom")).toBe("custom_decision");
  });

  it("places rich placeholders in the locale's word order", async () => {
    const nodes = { who: <b>Ada</b>, action: <b>send_email</b>, app: <b>Gmail</b> };
    act(() => root.render(<p>{tRich("toolsPages.audit.row.usedIn", nodes)}</p>));
    expect(container.textContent).toBe("Ada が Gmail で send_email を使用しました");
    expect(Array.from(container.querySelectorAll("b")).map((el) => el.textContent)).toEqual([
      "Ada",
      "Gmail",
      "send_email",
    ]);

    await act(async () => {
      await i18n.changeLanguage("en");
    });
    act(() => root.render(<p>{tRich("toolsPages.audit.row.usedIn", nodes)}</p>));
    expect(container.textContent).toBe("Ada used send_email in Gmail");
  });
});
