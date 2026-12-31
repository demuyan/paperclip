import type { ReactNode } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { t } from "@/i18n";
import { Button } from "./ui/button";

export interface OrgChartActions {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
}

/** Shared camera controls can stay mounted while the chart view fades away. */
export function OrgChartControls({ zoomIn, zoomOut, fit, children }: OrgChartActions & { children?: ReactNode }) {
  return (
    <div className="org-chart-controls flex items-center gap-2" role="group" aria-label={t("loc.g29.orgChartControls.groupAria")}>
      <div className="design-view-toggle" role="group" aria-label={t("loc.g29.orgChartControls.cameraAria")}>
        <Button variant="ghost" size="icon-sm" className="design-toolbar-icon" aria-label={t("loc.g29.orgChartControls.zoomOut")} title={t("loc.g29.orgChartControls.zoomOut")} onClick={zoomOut}><Minus className="size-4" /></Button>
        <Button variant="ghost" size="icon-sm" className="design-toolbar-icon" aria-label={t("loc.g29.orgChartControls.zoomIn")} title={t("loc.g29.orgChartControls.zoomIn")} onClick={zoomIn}><Plus className="size-4" /></Button>
        <Button variant="ghost" size="icon-sm" className="design-toolbar-icon" aria-label={t("loc.g29.orgChartControls.fit")} title={t("loc.g29.orgChartControls.fit")} onClick={fit}><Maximize2 className="size-4" /></Button>
      </div>
      {children}
    </div>
  );
}
