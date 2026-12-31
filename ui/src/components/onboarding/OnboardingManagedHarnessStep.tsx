import { t, useTranslation } from "@/i18n";
import { useEffect, type MutableRefObject } from "react";
import { Check } from "lucide-react";
import type { ManagedAiHarnessOption } from "../ai-connections/managed-harness";
import { FooterNav } from "./FooterNav";

export function OnboardingManagedHarnessStep({
  managedHarness,
  preparingEnvironment,
  setupError,
  loading,
  error,
  canSubmit,
  onPrimarySubmitRef,
  onBack,
  onSubmit,
  onRetrySetup,
}: {
  managedHarness: ManagedAiHarnessOption;
  preparingEnvironment: boolean;
  setupError: boolean;
  loading: boolean;
  error: string | null;
  canSubmit: boolean;
  onPrimarySubmitRef: MutableRefObject<(() => void) | null>;
  onBack: () => void;
  onSubmit: () => void;
  onRetrySetup: () => void;
}) {
  useTranslation();
  const effectiveDisabled = setupError ? loading : (!canSubmit || loading || preparingEnvironment);

  useEffect(() => {
    onPrimarySubmitRef.current = effectiveDisabled
      ? null
      : setupError
        ? onRetrySetup
        : onSubmit;
    return () => {
      onPrimarySubmitRef.current = null;
    };
  }, [effectiveDisabled, onPrimarySubmitRef, onRetrySetup, onSubmit, setupError]);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card px-4 py-3.5 space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Check className="size-4 text-primary shrink-0" />
          <span>{t("setupFlow.onboarding.harnessReady", { label: managedHarness.label })}</span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t("setupFlow.onboarding.harnessNoSetup", { label: managedHarness.label })}
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <FooterNav
        onBack={onBack}
        primaryLabel={setupError ? t("setupFlow.onboarding.retry") : t("setupFlow.onboarding.continue")}
        loadingLabel={preparingEnvironment ? t("setupFlow.onboarding.creatingAgent") : t("setupFlow.onboarding.connecting")}
        loading={loading || preparingEnvironment}
        primaryDisabled={effectiveDisabled}
        onPrimary={setupError ? onRetrySetup : onSubmit}
      />
    </div>
  );
}
