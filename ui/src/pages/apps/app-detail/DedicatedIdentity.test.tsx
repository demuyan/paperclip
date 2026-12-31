// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConnectionGrant, ConnectionGrantsResponse } from "@paperclipai/shared";
import { IdentitiesSection } from "./IdentitiesSection";

vi.mock("@/components/ProviderToolIcon", () => ({ ProviderToolIcon: () => null }));
vi.mock("@/lib/router", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    useSearchParams: actual.useSearchParams,
    Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
  };
});

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(async () => {
  await act(() => root?.unmount());
  container?.remove();
});

async function render(node: React.ReactNode) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(() => root.render(<MemoryRouter>{node}</MemoryRouter>));
}

const oldBot = { id: "agent-old", name: "Review Bot", urlKey: "review-bot" };
const newBot = { id: "agent-new", name: "Triage Bot", urlKey: "triage-bot" };

function identities(
  sharedWithAgents: Array<typeof oldBot>,
  sharing: { canShare: boolean; shareAgents?: { agents: Array<typeof oldBot>; pending: boolean; onSave: (agentIds: string[]) => void } } = { canShare: false },
) {
  const grant = { id: "grant-1", kind: "agent", subjectAgentId: oldBot.id, status: "active", providerTenant: {} } as unknown as ConnectionGrant;
  return (
    <IdentitiesSection
      appName="GitHub"
      credentialPolicy="per_agent"
      ownerUserId={null}
      connectedUser={null}
      dedicatedAgent={oldBot}
      sharedWithAgents={sharedWithAgents}
      shareAgents={sharing.shareAgents}
      grantsQuery={{ grants: [grant], capabilities: { canConfigure: true }, currentUserId: "user-1", members: [], canShareDedicatedIdentity: sharing.canShare } as unknown as ConnectionGrantsResponse}
      loading={false}
      error={false}
      onConnectAsMe={vi.fn()}
      onConnectOrganization={vi.fn()}
      onConnectAgent={vi.fn()}
      onReplaceAudience={vi.fn()}
      connectPending={false}
      audiencePending={false}
      audienceError={null}
      audienceGrantId={null}
      onOpenAudience={vi.fn()}
      onCloseAudience={vi.fn()}
    />
  );
}

describe("dedicated GitHub identity shared by picked agents", () => {
  it("names every agent that uses the dedicated account", async () => {
    await render(identities([oldBot, newBot]));
    expect(container.textContent).toContain("これらのエージェントは、指示を出した人ではなく、この GitHub アカウントを全員の作業に使用します。");
    expect(container.textContent).toContain("使用エージェント: Review Bot, Triage Bot");
    expect(container.textContent).not.toContain("専用エージェント: ");
  });

  it("keeps the single-agent wording when only the signed-in agent uses it", async () => {
    await render(identities([oldBot]));
    expect(container.textContent).toContain("このエージェントは、指示を出した人ではなく、この GitHub アカウントを全員の作業に使用します。");
    expect(container.textContent).toContain("専用エージェント: Review Bot");
  });

  it("offers the share control only to someone who can share the account", async () => {
    const shareAgents = { agents: [oldBot, newBot], pending: false, onSave: vi.fn() };
    await render(identities([oldBot, newBot], { canShare: true, shareAgents }));
    expect(container.textContent).toContain("1 体のエージェントと共有中");
    await act(() => root.unmount());
    container.remove();
    await render(identities([oldBot], { canShare: true, shareAgents }));
    expect(container.textContent).toContain("他のエージェントとこのアカウントを共有");
    await act(() => root.unmount());
    container.remove();
    await render(identities([oldBot, newBot], { canShare: false, shareAgents }));
    expect(container.textContent).not.toContain("体のエージェントと共有中");
    expect(container.textContent).not.toContain("他のエージェントとこのアカウントを共有");
  });

  it("keeps the sharing picker linear in a company with hundreds of agents and does no new sorting on rerenders", async () => {
    const AGENT_COUNT = 800;
    const SORT_READS_PER_AGENT = 64;
    const RERENDER_READS_PER_AGENT = 8;
    let reads = 0;
    let limit = AGENT_COUNT * SORT_READS_PER_AGENT;
    const counted = Array.from({ length: AGENT_COUNT }, (_, index) => new Proxy(
      { id: index === 0 ? oldBot.id : `agent-${index}`, name: `Agent ${String(index).padStart(4, "0")}`, urlKey: `agent-${index}`, title: null },
      {
        get(target, property, receiver) {
          if (++reads > limit) throw new Error("Sharing picker exceeded its collection work limit");
          return Reflect.get(target, property, receiver);
        },
      },
    ));
    const shared = [oldBot, ...Array.from({ length: 300 }, (_, index) => ({ id: `agent-${index + 1}`, name: `Agent ${index + 1}`, urlKey: `agent-${index + 1}` }))];
    const sharing = { canShare: true, shareAgents: { agents: counted, pending: false, onSave: vi.fn() } };
    await render(identities(shared, sharing));
    expect(container.textContent).toContain("300 体のエージェントと共有中");
    const firstRender = reads;
    limit = firstRender + 20 * AGENT_COUNT * RERENDER_READS_PER_AGENT;
    for (let index = 0; index < 20; index += 1) await act(() => root.render(<MemoryRouter>{identities(shared, sharing)}</MemoryRouter>));
    expect(reads - firstRender).toBeLessThanOrEqual(20 * AGENT_COUNT * RERENDER_READS_PER_AGENT);
  });
});
