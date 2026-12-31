import type { ReactElement, ReactNode } from "react";
import { Loader2, ShieldCheck, Terminal, TriangleAlert } from "lucide-react";
import { BOOTSTRAP_FALLBACK_COMMAND } from "@/bootstrapSetup";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { t } from "@/i18n";

type LabFixtureKey =
  | "signed-out-private"
  | "signed-in-private"
  | "claiming"
  | "claim-error"
  | "claim-success"
  | "public-invite-only";

const FIXTURE_LABELS: Record<LabFixtureKey, string> = {
  get "signed-out-private"() { return t("loc.g74.fixtureSignedOutPrivate"); },
  "signed-in-private": t("loc.g74.fixtureSignedInPrivate"),
  get claiming() { return t("loc.g74.fixtureClaiming"); },
  "claim-error": t("loc.g74.fixtureClaimError"),
  get "claim-success"() { return t("loc.g74.fixtureClaimSuccess"); },
  "public-invite-only": t("loc.g74.fixturePublicInviteOnly"),
};

const FIXTURE_ORDER: LabFixtureKey[] = [
  "signed-out-private",
  "signed-in-private",
  "claiming",
  "claim-error",
  "claim-success",
  "public-invite-only",
];

function CliFallback({ hasActiveInvite }: { hasActiveInvite: boolean }) {
  return (
    <div className="mt-6 border-t border-border pt-5">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Terminal className="size-4 text-muted-foreground" aria-hidden />
        <span>{t("loc.g74.preferHostSetup")}</span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {hasActiveInvite
          ? t("loc.g74.activeInviteHint")
          : t("loc.g74.runHostCommandHint")}
      </p>
      <pre className="mt-3 overflow-x-auto rounded-md border border-border bg-muted/30 p-3 font-mono text-xs">
{BOOTSTRAP_FALLBACK_COMMAND}
      </pre>
    </div>
  );
}

function StateChrome({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl py-10">
      <Card className="block p-6">{children}</Card>
    </div>
  );
}

function SignedOutPrivate() {
  return (
    <StateChrome>
      <h1 className="text-xl font-semibold">{t("loc.g74.finishSetupTitle")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("loc.g74.signedOutDescription")}
      </p>
      <div className="mt-5">
        <Button asChild>
          <a href="/auth?next=/">{t("loc.g74.signInOrCreateAccount")}</a>
        </Button>
      </div>
      <CliFallback hasActiveInvite={false} />
    </StateChrome>
  );
}

function SignedInPrivate() {
  return (
    <StateChrome>
      <h1 className="text-xl font-semibold">{t("loc.g74.finishSetupTitle")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("loc.g74.claimInstanceDescription")}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button>{t("loc.g74.claimThisInstance")}</Button>
        <span className="text-sm text-muted-foreground">
          {t("loc.g74.signedInAs")} <span className="font-medium text-foreground">jane@appliance.local</span>
        </span>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {t("loc.g74.wrongAccount")}{" "}
        <a href="/auth?next=/" className="underline underline-offset-2">
          {t("loc.g74.switchAccount")}
        </a>
        .
      </p>
      <CliFallback hasActiveInvite={false} />
    </StateChrome>
  );
}

function ClaimingPrivate() {
  return (
    <StateChrome>
      <h1 className="text-xl font-semibold">{t("loc.g74.finishSetupTitle")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("loc.g74.claimInstanceDescription")}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button disabled>
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
          {t("loc.g74.claiming")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t("loc.g74.signedInAs")} <span className="font-medium text-foreground">jane@appliance.local</span>
        </span>
      </div>
      <CliFallback hasActiveInvite={false} />
    </StateChrome>
  );
}

function ClaimErrorPrivate() {
  return (
    <StateChrome>
      <h1 className="text-xl font-semibold">{t("loc.g74.finishSetupTitle")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("loc.g74.claimInstanceDescription")}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button>{t("loc.g74.claimThisInstance")}</Button>
        <span className="text-sm text-muted-foreground">
          {t("loc.g74.signedInAs")} <span className="font-medium text-foreground">jane@appliance.local</span>
        </span>
      </div>
      <div
        role="alert"
        className="mt-4 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
      >
        <TriangleAlert className="mt-0.5 size-4 flex-shrink-0" aria-hidden />
        <div>
          <p className="font-medium">{t("loc.g74.alreadyClaimedTitle")}</p>
          <p className="mt-1 text-destructive/90">
            {t("loc.g74.alreadyClaimedDescription")}{" "}
            <span className="font-mono">Settings → Access</span>.
          </p>
        </div>
      </div>
      <CliFallback hasActiveInvite={false} />
    </StateChrome>
  );
}

function ClaimSuccess() {
  return (
    <StateChrome>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-9 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="size-5" aria-hidden />
        </div>
        <div>
          <h1 className="text-xl font-semibold">{t("loc.g74.youreInstanceAdmin")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("loc.g74.setupCompleteRedirect")}
          </p>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
        <span className="text-sm text-muted-foreground">{t("loc.g74.redirecting")}</span>
      </div>
      <div className="mt-5">
        <Button asChild variant="outline">
          <a href="/">{t("loc.g74.continueToDashboard")}</a>
        </Button>
      </div>
    </StateChrome>
  );
}

function PublicInviteOnly() {
  return (
    <StateChrome>
      <h1 className="text-xl font-semibold">{t("loc.g74.waitingForFirstAdminTitle")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("loc.g74.inviteOnlyDescription")}
      </p>
      <CliFallback hasActiveInvite />
      <p className="mt-4 text-xs text-muted-foreground">
        {t("loc.g74.browserClaimDisabledPublic")}
      </p>
    </StateChrome>
  );
}

const FIXTURE_BODIES: Record<LabFixtureKey, ReactElement> = {
  "signed-out-private": <SignedOutPrivate />,
  "signed-in-private": <SignedInPrivate />,
  claiming: <ClaimingPrivate />,
  "claim-error": <ClaimErrorPrivate />,
  "claim-success": <ClaimSuccess />,
  "public-invite-only": <PublicInviteOnly />,
};

export function BootstrapSetupUxLab() {
  return (
    <div className="bg-background min-h-screen pb-16">
      <header className="border-b border-border bg-muted/20">
        <div className="mx-auto max-w-3xl px-6 py-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("loc.g74.uxLab")}</p>
          <h1 className="mt-1 text-2xl font-semibold">{t("loc.g74.bootstrapPendingSetupStates")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {t("loc.g74.fixturesForBootstrapPending")} <span className="font-mono">CloudAccessGate</span>
            {t("loc.g74.usedAsUxSpecFor")}{" "}
            <a className="underline underline-offset-2" href="/PAP/issues/PAP-10113">
              PAP-10113
            </a>{" "}
            {t("loc.g74.andImplementationReferenceFor")}{" "}
            <a className="underline underline-offset-2" href="/PAP/issues/PAP-10114">
              PAP-10114
            </a>
            {t("loc.g74.browserClaimCtaOnlyWhen")}{" "}
            <span className="font-mono">deploymentMode === &quot;authenticated&quot;</span> {t("loc.g74.and")}{" "}
            <span className="font-mono">deploymentExposure === &quot;private&quot;</span>.
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-12 px-6 pt-10">
        {FIXTURE_ORDER.map((key) => (
          <section key={key} aria-labelledby={`lab-${key}`}>
            <h2
              id={`lab-${key}`}
              className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              {FIXTURE_LABELS[key]}
            </h2>
            <div className="rounded-lg border border-dashed border-border/70 bg-muted/10 p-2">
              {FIXTURE_BODIES[key]}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
