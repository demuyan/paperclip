import { forwardRef, type ComponentPropsWithoutRef, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { attentionCardKind, attentionCardType, type AttentionCardType, type AttentionItem } from "@paperclipai/shared";
import { useInRouterContext } from "react-router-dom";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t } from "@/i18n";

export function isPlainPrimaryClick(event: ReactMouseEvent): boolean {
  return !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0;
}

function isInternalAppHref(href: string): boolean {
  return (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/api/")) || href.startsWith("#");
}

export interface NeedsYouAnchorProps extends Omit<ComponentPropsWithoutRef<"a">, "href"> {
  href: string;
  /** Optional handler invoked only on unmodified primary left-click; modified/right clicks follow the native anchor. */
  onPlainClick?: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Router-aware real anchor link for Decisions surfaces. Uses React Router `Link`
 * for internal paths when inside a router (and falls back to `<a href>` outside
 * router context or for external / API URLs) so right-click and Cmd/Ctrl-click
 * always open in a new tab.
 */
export const NeedsYouAnchor = forwardRef<HTMLAnchorElement, NeedsYouAnchorProps>(
  function NeedsYouAnchor({ href, onPlainClick, onClick, ...props }, ref) {
    const inRouter = useInRouterContext();
    const handleClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      if (onPlainClick && isPlainPrimaryClick(event)) {
        onPlainClick(event);
      }
    };
    if (isInternalAppHref(href) && inRouter) {
      return <Link ref={ref} to={href} disableIssueQuicklook onClick={handleClick} {...props} />;
    }
    return <a ref={ref} href={href} onClick={handleClick} {...props} />;
  },
);

/**
 * The parts every Needs You card is built from (PAP-775, Paper "A · Compact
 * cards"): a type label that says what to do, an inset context panel, and a
 * footer with the task link on the left and the actions on the right. Each
 * card type fills the panel and the actions with its own content.
 */

// Translation keys, resolved where the label is rendered (never at module load).
const CARD_TYPE_LABEL_KEYS: Record<AttentionCardType, string> = {
  answer_questions: "inboxCards.type.answer_questions",
  make_choice: "inboxCards.type.make_choice",
  review_plan: "inboxCards.type.review_plan",
  confirm: "inboxCards.type.confirm",
  suggested_tasks: "inboxCards.type.suggested_tasks",
  review_deliverable: "inboxCards.type.review_deliverable",
  review_items: "inboxCards.type.review_items",
  board_approval: "inboxCards.type.board_approval",
  join_request: "inboxCards.type.join_request",
  tool_access: "inboxCards.type.tool_access",
  connect_service: "inboxCards.type.connect_service",
  review_task: "inboxCards.type.review_task",
  failed_run: "inboxCards.type.failed_run",
  budget_stop: "inboxCards.type.budget_stop",
  blocked_task: "inboxCards.type.blocked_task",
  recovery: "inboxCards.type.recovery",
};

const APPROVAL_LABEL_KEYS: Record<string, string> = {
  hire_agent: "inboxCards.type.hire_agent",
  approve_ceo_strategy: "inboxCards.type.approve_ceo_strategy",
  budget_override_required: "inboxCards.type.budget_override_required",
};

/** The card's type, said as what to do ("Review a plan"). */
export function needsYouCardLabel(item: AttentionItem): string {
  const type = attentionCardType(item);
  if (type === "board_approval") return t(APPROVAL_LABEL_KEYS[String(item.subject.metadata?.type ?? "")] ?? CARD_TYPE_LABEL_KEYS.board_approval);
  if (type === "failed_run" && item.sourceKind === "agent_error_alert") return t("inboxCards.type.agent_error");
  if (type === "budget_stop" && item.subject.metadata?.thresholdType === "soft") return t("inboxCards.type.budget_warning");
  return t(CARD_TYPE_LABEL_KEYS[type]);
}

export type NeedsYouSection = "decisions" | "problems" | "updates";

export const NEEDS_YOU_SECTIONS: Record<NeedsYouSection, { titleKey: string }> = {
  decisions: { titleKey: "inbox.sections.decisions" },
  problems: { titleKey: "inbox.sections.problems" },
  updates: { titleKey: "inbox.sections.updates" },
};

export function needsYouSection(item: AttentionItem): NeedsYouSection {
  return attentionCardKind(item) === "problem" ? "problems" : "decisions";
}

/** The inset panel under the ask: what the decision is about. */
export function NeedsYouPanel({ children, className }: { children: ReactNode; className?: string }) {
  return <div data-needs-you-panel className={cn("flex min-w-0 flex-col gap-2 rounded-md bg-background p-3", className)}>{children}</div>;
}

/**
 * One line in the panel: an icon, a title and a meta line, with ↗ when it opens
 * something (a document in the side panel, a run, a person).
 */
export function NeedsYouPanelRow({ icon, title, meta, onOpen, href, label, artifactRow = false, ...rest }: {
  icon?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  onOpen?: () => void;
  href?: string;
  /** Accessible name for the open control; defaults to the title text. */
  label?: string;
  "data-artifact-row"?: string;
  artifactRow?: boolean;
}) {
  const body = <>
    {icon ? <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4">{icon}</span> : null}
    <span className="flex min-w-0 grow basis-0 flex-col gap-0.5">
      <span className="truncate text-(length:--text-compact) font-medium leading-5 text-foreground">{title}</span>
      {meta ? <span className="truncate text-xs leading-4.5 text-muted-foreground">{meta}</span> : null}
    </span>
    {onOpen || href ? <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
  </>;
  const className = "flex w-full min-w-0 items-center gap-2.5 text-left";
  const dataAttr = artifactRow ? { "data-attention-artifact-row": "" } : undefined;
  if (href) {
    return (
      <NeedsYouAnchor
        href={href}
        aria-label={label}
        onPlainClick={onOpen ? (event) => { event.preventDefault(); onOpen(); } : undefined}
        className={cn(className, "rounded-sm hover:[&_span]:text-foreground")}
        {...dataAttr}
        {...rest}
      >
        {body}
      </NeedsYouAnchor>
    );
  }
  if (onOpen) return <button type="button" aria-label={label} onClick={onOpen} className={cn(className, "rounded-sm hover:[&_span]:text-foreground")} {...dataAttr} {...rest}>{body}</button>;
  return <div className={className} {...rest}>{body}</div>;
}

/** The small grey line at the bottom of a panel. */
export function NeedsYouPanelNote({ children }: { children: ReactNode }) {
  return <p data-needs-you-note className={cn("text-xs leading-4.5 text-muted-foreground", ANALYTICS_MASK_CLASS)}>{children}</p>;
}
