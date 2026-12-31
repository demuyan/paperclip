import type { ReactNode } from "react";
import { ResponsibleUserDenialNotice } from "@/components/ResponsibleUserDenialNotice";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { t } from "@/i18n";

/**
 * UX lab for PAP-12462 (P7): run "on behalf of {user}" surfacing + responsible-user
 * denial copy. Renders before/after of both surfaces with real design tokens so the
 * states can be captured for UX review. Route: /ux-lab/responsible-user-denial
 */

function LabSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/70 bg-background/85 p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}

function BeforeAfter({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-(length:--text-micro) font-semibold uppercase tracking-(--tracking-caps) text-muted-foreground">
        {label}
      </div>
      <Card className="block border-border/60 p-3">{children}</Card>
    </div>
  );
}

/** A faithful copy of a run ledger row header (see IssueRunLedger.tsx). */
function RunLedgerRow({
  onBehalfOf,
  denial,
}: {
  onBehalfOf?: string | null;
  denial?: ReactNode;
}) {
  return (
    <article className="space-y-1.5 rounded-lg border border-border/60 px-3 py-2 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium text-foreground">{t("loc.g74.runLabel")}</span>
        <span className="min-w-0 max-w-full truncate font-mono text-foreground">a1b2c3d4</span>
        <span>{t("loc.g74.byAgent", { agentName: "CodexCoder" })}</span>
        {onBehalfOf ? (
          <span className="min-w-0 max-w-full truncate text-muted-foreground">
            {t("loc.g74.onBehalfOf", { userName: onBehalfOf })}
          </span>
        ) : null}
        <span className="rounded-md border border-border px-1.5 py-0.5 text-(length:--text-micro) capitalize text-muted-foreground">
          {denial ? t("loc.g74.failed") : t("loc.g74.succeeded")}
        </span>
        <span className="ml-auto shrink-0">{t("loc.g74.twoMinutesAgo")}</span>
      </div>
      <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
        <div className="min-w-0">
          <span className="text-foreground">{t("loc.g74.elapsed")}</span> {t("loc.g74.duration1m4s")}
        </div>
        <div className="min-w-0">
          <span className="text-foreground">{t("loc.g74.lastUsefulAction")}</span> {t("loc.g74.twoMinutesAgo")}
        </div>
        <div className="min-w-0">
          <span className="text-foreground">{t("loc.g74.stopLabel")}</span> {denial ? t("loc.g74.denied") : t("loc.g74.completed")}
        </div>
      </div>
      {denial}
    </article>
  );
}

/** A faithful copy of the run-detail header identity block (see AgentDetail.tsx RunDetail). */
function RunDetailHeader({ onBehalfOf, denial }: { onBehalfOf?: string | null; denial?: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-lg font-semibold text-foreground">{t("loc.g74.runIdTitle", { runId: "a1b2c3d4" })}</span>
        <span className="rounded-md border border-border px-1.5 py-0.5 text-(length:--text-micro) capitalize text-muted-foreground">
          {denial ? t("loc.g74.failedLower") : t("loc.g74.succeededLower")}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-(length:--text-micro) text-muted-foreground">
        <span className="rounded bg-muted px-1.5 py-0.5 text-(length:--text-nano) font-medium uppercase tracking-wide">
          codex local
        </span>
        <span>anthropic/claude-opus-4-8</span>
      </div>
      {onBehalfOf ? (
        <div className="text-xs text-muted-foreground">
          {t("loc.g74.onBehalfOfCapitalized", { userName: onBehalfOf })}
        </div>
      ) : null}
      {denial}
    </div>
  );
}

export function ResponsibleUserDenialUxLab() {
  return (
    <div className="min-h-screen bg-muted/20 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <div className="text-(length:--text-micro) font-semibold uppercase tracking-(--tracking-caps) text-muted-foreground">
            PAP-12462 · P7
          </div>
          <h1 className="mt-1 text-xl font-semibold text-foreground">
            {t("loc.g74.labTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("loc.g74.labDesc")}
          </p>
        </header>

        <LabSection
          title={t("loc.g74.section1Title")}
          description={t("loc.g74.section1Desc")}
        >
          <BeforeAfter label={t("loc.g74.beforeRunLedgerLabel")}>
            <RunLedgerRow />
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.afterRunLedgerLabel")}>
            <RunLedgerRow onBehalfOf="Ada Lovelace" />
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.beforeRunDetailLabel")}>
            <RunDetailHeader />
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.afterRunDetailLabel")}>
            <RunDetailHeader onBehalfOf="Ada Lovelace" />
          </BeforeAfter>
        </LabSection>

        <LabSection
          title={t("loc.g74.section2Title")}
          description={t("loc.g74.section2Desc")}
        >
          <BeforeAfter label={t("loc.g74.beforeGenericFailureLabel")}>
            <div className="text-xs">
              <span className="text-red-600 dark:text-red-400">
                {t("loc.g74.forbiddenActionNotPermitted")}
              </span>
              <span className="ml-1 text-muted-foreground">(RESPONSIBLE_USER_UNAUTHORIZED)</span>
            </div>
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.afterActionableDenialLabel")}>
            <ResponsibleUserDenialNotice
              code="RESPONSIBLE_USER_UNAUTHORIZED"
              userName="Ada Lovelace"
            />
          </BeforeAfter>
        </LabSection>

        <LabSection
          title={t("loc.g74.section3Title")}
          description={t("loc.g74.section3Desc")}
        >
          <BeforeAfter label={t("loc.g74.agentLacksPermissionFailureLabel")}>
            <div className="text-xs">
              <span className="text-red-600 dark:text-red-400">
                {t("loc.g74.forbiddenAgentNotPermitted")}
              </span>
              <span className="ml-1 text-muted-foreground">(deny_missing_membership)</span>
            </div>
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.noResponsibleUserNoticeRenderedLabel")}>
            <div className="text-xs text-muted-foreground">
              {t("loc.g74.noResponsibleUserNoticeRenderedDesc")}
            </div>
          </BeforeAfter>
        </LabSection>

        <LabSection
          title={t("loc.g74.section4Title")}
          description={t("loc.g74.section4Desc")}
        >
          <BeforeAfter label={t("loc.g74.beforeGenericFailureLabel")}>
            <div className="text-xs">
              <span className="text-red-600 dark:text-red-400">
                {t("loc.g74.forbiddenResponsibleUserUnavailable")}
              </span>
              <span className="ml-1 text-muted-foreground">(RESPONSIBLE_USER_UNAVAILABLE)</span>
            </div>
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.afterActionableDenialLabel")}>
            <ResponsibleUserDenialNotice
              code="RESPONSIBLE_USER_UNAVAILABLE"
              userName="Grace Hopper"
            />
          </BeforeAfter>
        </LabSection>

        <LabSection
          title={t("loc.g74.inContextTitle")}
          description={t("loc.g74.inContextDesc")}
        >
          <BeforeAfter label={t("loc.g74.unauthorized")}>
            <RunLedgerRow
              onBehalfOf="Ada Lovelace"
              denial={
                <ResponsibleUserDenialNotice
                  code="RESPONSIBLE_USER_UNAUTHORIZED"
                  userName="Ada Lovelace"
                />
              }
            />
          </BeforeAfter>
          <BeforeAfter label={t("loc.g74.unavailable")}>
            <RunLedgerRow
              onBehalfOf="Grace Hopper"
              denial={
                <ResponsibleUserDenialNotice
                  code="RESPONSIBLE_USER_UNAVAILABLE"
                  userName="Grace Hopper"
                />
              }
            />
          </BeforeAfter>
        </LabSection>

        <p className={cn("text-center text-(length:--text-micro) text-muted-foreground")}>
          {t("loc.g74.copySourcedPrefix")} <code>describeResponsibleUserDenial</code> {t("loc.g74.copySourcedSuffix")}
        </p>
      </div>
    </div>
  );
}
