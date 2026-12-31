import { useState } from "react";
import { t } from "@/i18n";
import { saveLegacyUi, uiRefresh } from "@/lib/ui-refresh";
import { ExperimentalSettingCard } from "@/components/ExperimentalSettingCard";
import { ToggleSwitch } from "@/components/ui/toggle-switch";

export function LegacyUiSetting() {
  const [failed, setFailed] = useState(false);
  return (
    <ExperimentalSettingCard
      id="experimental-legacy-ui"
      title={t("loc.g26.legacyUiTitle")}
      titleId="legacy-ui-title"
      toggle={
        <ToggleSwitch
          checked={!uiRefresh}
          aria-labelledby="legacy-ui-title"
          aria-describedby="legacy-ui-description"
          onCheckedChange={(enabled) => {
            try {
              saveLegacyUi(enabled);
            } catch {
              setFailed(true);
              return;
            }
            window.location.reload();
          }}
        />
      }
    >
      <p id="legacy-ui-description">
        {t("loc.g26.legacyUiDescription")}
      </p>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {t("loc.g26.legacyUiSaveFailed")}
        </p>
      )}
    </ExperimentalSettingCard>
  );
}
