import type { ReactNode } from "react";
import { Check, Grid3x3, Layers, LayoutGrid, List, type LucideIcon } from "lucide-react";
import type { ArtifactGroupBy, ArtifactKindFilter } from "@/api/artifacts";
import { TabFilters, type TabSize } from "@/components/TabBar";
import { Button } from "@/components/ui/button";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export const ARTIFACT_KIND_FILTERS: { value: ArtifactKindFilter; label: string }[] = [
  { value: "all", get label() { return t("loc.g08.artifactsToolbar.kindAll"); } },
  { value: "image", get label() { return t("loc.g08.artifactsToolbar.kindImages"); } },
  { value: "video", get label() { return t("loc.g08.artifactsToolbar.kindVideos"); } },
  { value: "document", get label() { return t("loc.g08.artifactsToolbar.kindDocuments"); } },
  { value: "text", get label() { return t("loc.g08.artifactsToolbar.kindText"); } },
  { value: "file", get label() { return t("loc.g08.artifactsToolbar.kindFiles"); } },
];

export const ARTIFACT_GROUP_OPTIONS: { value: ArtifactGroupBy; label: string }[] = [
  { value: "none", get label() { return t("loc.g08.artifactsToolbar.groupNone"); } },
  { value: "task", get label() { return t("loc.g08.artifactsToolbar.groupTask"); } },
  { value: "parent_task", get label() { return t("loc.g08.artifactsToolbar.groupParentTask"); } },
];

export function artifactGroupByLabel(value: ArtifactGroupBy): string {
  return ARTIFACT_GROUP_OPTIONS.find((option) => option.value === value)?.label ?? t("loc.g08.artifactsToolbar.groupNone");
}

/** Canonical collection filters; compact standalone, standard in the toolbar. */
export function ArtifactKindFilters({ kind, onKindChange, size = "compact" }: { kind: ArtifactKindFilter; onKindChange: (value: ArtifactKindFilter) => void; size?: TabSize }) {
  return <TabFilters items={ARTIFACT_KIND_FILTERS} value={kind} onValueChange={onKindChange} size={size} label={t("loc.g08.artifactsToolbar.filterByType")} />;
}

export type ArtifactsLayout = "grid" | "compact" | "list";

const LAYOUTS: { value: ArtifactsLayout; label: string; icon: LucideIcon }[] = [
  { value: "grid", get label() { return t("loc.g08.artifactsToolbar.gridView"); }, icon: LayoutGrid },
  { value: "compact", get label() { return t("loc.g08.artifactsToolbar.compactGridView"); }, icon: Grid3x3 },
  { value: "list", get label() { return t("loc.g08.artifactsToolbar.listView"); }, icon: List },
];

export function ArtifactLayoutToggle({ layout, onLayoutChange }: { layout: ArtifactsLayout; onLayoutChange: (layout: ArtifactsLayout) => void }) {
  return (
    <div className="design-view-toggle" role="group" aria-label={t("loc.g08.artifactsToolbar.artifactLayout")} data-testid="artifact-layout-toggle">
      {LAYOUTS.map(({ value, label, icon: Icon }) => (
          <Button key={value} type="button" size="icon-sm" variant={layout === value ? "secondary" : "ghost"} className="design-toolbar-icon" onClick={() => onLayoutChange(value)} title={label} aria-label={label} aria-pressed={layout === value} data-testid={`artifact-layout-${value}`}>
            <Icon aria-hidden />
          </Button>
      ))}
    </div>
  );
}

export interface ArtifactsToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  groupBy: ArtifactGroupBy;
  onGroupByChange: (value: ArtifactGroupBy) => void;
  kind: ArtifactKindFilter;
  onKindChange: (value: ArtifactKindFilter) => void;
  /** Replaces the kind filter row (Artifacts V1 shows its own view tabs). */
  filters?: ReactNode;
  viewControls?: ReactNode;
}

/** Shared shipped Artifacts controls. Canonical proposal: Components / Toolbars / Artifacts. */
export function ArtifactsToolbar({ query: draftQuery, onQueryChange: setDraftQuery, groupBy, onGroupByChange: selectGroupBy, kind, onKindChange: selectKind, filters, viewControls }: ArtifactsToolbarProps) {
  const grouping = groupBy !== "none";
  return (
    <div data-canonical-toolbar="artifacts" role="toolbar" aria-label={t("loc.g08.artifactsToolbar.artifactsControls")} className="flex flex-col items-start gap-4">
      <div className="design-toolbar-controls flex w-full flex-wrap items-center gap-4">
        <ToolbarSearch query={draftQuery} onQueryChange={setDraftQuery} label={t("loc.g08.artifactsToolbar.searchArtifacts")} placeholder={t("loc.g08.artifactsToolbar.searchArtifactsPlaceholder")} clearLabel={t("loc.g08.artifactsToolbar.clearArtifactSearch")} />

        {viewControls ?? <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t("loc.g08.artifactsToolbar.groupArtifactsCurrently", { current: artifactGroupByLabel(groupBy) })}
              title={t("loc.g08.artifactsToolbar.groupArtifacts")}
              data-testid="artifact-group-control"
              data-group-by={groupBy}
              data-active={grouping}
              className={cn("h-8 w-8 shrink-0", grouping && "bg-accent")}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel>{t("loc.g08.artifactsToolbar.groupBy")}</DropdownMenuLabel>
            {ARTIFACT_GROUP_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                data-testid={`artifact-group-option-${option.value}`}
                aria-selected={groupBy === option.value}
                onSelect={() => selectGroupBy(option.value)}
                className="justify-between"
              >
                {option.label}
                {groupBy === option.value ? <Check className="h-3.5 w-3.5" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>
      {filters ?? <ArtifactKindFilters kind={kind} onKindChange={selectKind} size="standard" />}
    </div>
  );
}
