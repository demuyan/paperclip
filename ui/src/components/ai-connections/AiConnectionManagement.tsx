import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

export function AiConnectionLegacyNotice({
  onAdopt,
  readOnly = false,
}: {
  onAdopt: () => void;
  readOnly?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h3 className="text-sm font-semibold">
        {t("loc.g06.legacy.title")}
      </h3>
      <p className="text-sm text-muted-foreground">
        {t("loc.g06.legacy.description")}
      </p>
      {!readOnly && (
        <Button variant="outline" className="self-start" onClick={onAdopt}>
          {t("loc.g06.legacy.chooseManaged")}
        </Button>
      )}
    </div>
  );
}
