import { t } from "@/i18n";
import { useCompany } from "@/context/CompanyContext";
import { useCoordinatorWorkspaceEnabled } from "@/hooks/useCoordinatorWorkspaceEnabled";
import { Button } from "@/components/ui/button";
import { ExperimentalSettingCard } from "@/components/ExperimentalSettingCard";
import { ToggleSwitch } from "@/components/ui/toggle-switch";

export function ClassicWorkspaceSetting() {
  const { selectedCompany } = useCompany();
  const workspace = useCoordinatorWorkspaceEnabled();
  const error = workspace.error instanceof Error ? workspace.error.message : null;
  return (
    <ExperimentalSettingCard
      title={t("loc.g11.classicWorkspaceTitle")}
      titleId="classic-workspace-title"
      toggle={
        <ToggleSwitch
          checked={workspace.loaded && !workspace.enabled}
          disabled={!workspace.loaded || workspace.isSaving || !workspace.userId || !selectedCompany || !!workspace.error}
          aria-label={t("loc.g11.enableClassicWorkspace")}
          aria-describedby="classic-workspace-description"
          onCheckedChange={(classicEnabled) => {
            if (!selectedCompany) return;
            void workspace.setEnabled(selectedCompany.id, !classicEnabled).catch(() => {});
          }}
        />
      }
    >
      <p id="classic-workspace-description">
        {t("loc.g11.classicWorkspaceDescription")}
      </p>
      <p className="text-xs">
        {t("loc.g11.classicWorkspaceOffByDefault")}
      </p>
      {workspace.userId === "local-board" && (
        <p className="text-xs">{t("loc.g11.classicWorkspaceLocalIdentity")}</p>
      )}
      {workspace.isSaving && <p role="status" className="mt-3 text-sm text-muted-foreground">{t("loc.g11.savingWorkspace")}</p>}
      {!workspace.loaded && <p role="status" className="mt-3 text-sm text-muted-foreground">{t("loc.g11.loadingPreference")}</p>}
      {error && (
        <div role="alert" className="mt-3 flex items-center gap-2 text-sm text-destructive">
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => { void workspace.retry(); }}>{t("loc.g11.retry")}</Button>
        </div>
      )}
    </ExperimentalSettingCard>
  );
}
