import { uiRefresh } from "@/lib/ui-refresh";
import { useTranslation } from "@/i18n";
import { useState } from "react";
import { ArrowUpDown, Check, Columns3, Filter, Layers, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";
import { defaultRoutineView, routineColumns, routineFilterKeys, type RoutineColumn, type RoutineFilterKey, type RoutineViewState, type RoutineGroupBy, type RoutineSortField, type RoutineSortDir } from "@/lib/routine-list-view";
import { ToolbarSearch } from "./ToolbarSearch";
import { FilterGroup, FilterRow } from "./CollectionFilterOptions";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { FlyoutAppearanceProvider, FlyoutHeader } from "./ui/flyout";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
export type { RoutineGroupBy, RoutineSortField, RoutineSortDir } from "@/lib/routine-list-view";
export type RoutineFilterOptions = Partial<Record<RoutineFilterKey, { id: string; name: string }[]>>;

export function RoutinesToolbar({ query, onQueryChange, sortField, sortDir, groupBy, onSortChange, onGroupChange, onNewFolder, onCreateRoutine, tasksHref, filters = defaultRoutineView, filterOptions = {}, onFiltersChange, columns = defaultRoutineView.columns, onColumnsChange, showListControls = true, folderRailCollapsed = false, onToggleFolderRail }: {
  showListControls?: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  sortField: RoutineSortField;
  sortDir: RoutineSortDir;
  groupBy: RoutineGroupBy;
  onSortChange: (field: RoutineSortField, direction: RoutineSortDir) => void;
  onGroupChange: (value: RoutineGroupBy) => void;
  onNewFolder?: () => void;
  onCreateRoutine: () => void;
  tasksHref?: string;
  filters?: Pick<RoutineViewState, RoutineFilterKey>;
  filterOptions?: RoutineFilterOptions;
  onFiltersChange?: (patch: Partial<RoutineViewState>) => void;
  columns?: RoutineColumn[];
  onColumnsChange?: (columns: RoutineColumn[]) => void;
  folderRailCollapsed?: boolean;
  onToggleFolderRail?: () => void;
}) {
  const { t } = useTranslation();
  const [optionQueries, setOptionQueries] = useState<Record<string, string>>({});
  const activeFilters = routineFilterKeys.reduce((count, key) => count + filters[key].length, 0);
  const createButton = (
    <Button variant="outline" className="design-toolbar-button" data-toolbar-primary onClick={onCreateRoutine}>
      <Plus aria-hidden />{t("toolbars.routines.newRoutine")}
    </Button>
  );
  return <FlyoutAppearanceProvider appearance="refreshed"><div data-canonical-toolbar="routines" role="toolbar" aria-label={t("toolbars.routines.controls")} className="design-page-toolbar">
    {onToggleFolderRail ? (
      <Button
        variant="outline"
        className={cn("design-toolbar-button hidden md:inline-flex", !folderRailCollapsed && "design-toolbar-icon")}
        title={folderRailCollapsed ? t("toolbars.routines.showFolders") : t("toolbars.routines.hideFolders")}
        aria-label={folderRailCollapsed ? t("toolbars.routines.showFolders") : t("toolbars.routines.hideFolders")}
        aria-expanded={!folderRailCollapsed}
        onClick={onToggleFolderRail}
      >
        {folderRailCollapsed ? <><PanelLeftOpen aria-hidden />{t("toolbars.routines.folders")}</> : <PanelLeftClose aria-hidden />}
      </Button>
    ) : null}
    {!uiRefresh && createButton}
    <div className={uiRefresh ? "design-toolbar-controls min-w-0" : "ml-auto flex min-w-0 flex-wrap items-center gap-2"}>
      {showListControls ? <>
      <ToolbarSearch query={query} onQueryChange={onQueryChange} label={t("toolbars.routines.search")} placeholder={t("toolbars.routines.searchPlaceholder")} />
      <Popover>
        <PopoverTrigger asChild><Button variant="outline" className="design-toolbar-button design-toolbar-icon" title={t("toolbars.common.sort")} aria-label={t("toolbars.routines.sortAria")}><ArrowUpDown aria-hidden /></Button></PopoverTrigger>
        <PopoverContent align="end" className="w-44 p-0">
          <FlyoutHeader>{t("toolbars.common.sort")}</FlyoutHeader>
          <div className="p-2 space-y-0.5">
            {([["updated", t("toolbars.routines.sortUpdated")], ["created", t("toolbars.routines.sortCreated")], ["lastRun", t("toolbars.routines.sortLastRun")], ["title", t("toolbars.routines.sortTitle")]] as const).map(([field, label]) => (
              <button type="button" key={field} className={`flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-sm ${sortField === field ? "bg-accent/50 text-foreground" : "text-muted-foreground hover:bg-accent/50"}`}
                onClick={() => onSortChange(field, sortField === field ? sortDir === "asc" ? "desc" : "asc" : field === "title" ? "asc" : "desc")}>
                <span>{label}</span>{sortField === field ? <span className="text-xs text-muted-foreground">{sortDir === "asc" ? t("toolbars.common.asc") : t("toolbars.common.desc")}</span> : null}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild><Button variant="outline" className="design-toolbar-button design-toolbar-icon" title={t("toolbars.common.filter")} aria-label={activeFilters ? t("toolbars.routines.filterCountAria", { count: activeFilters }) : t("toolbars.routines.filterAria")} data-active={activeFilters > 0}><Filter aria-hidden /></Button></PopoverTrigger>
        <PopoverContent align="end" className="task-filters-popover">
          <FlyoutHeader className="task-filters-header"><span>{t("toolbars.common.filters")}{activeFilters ? ` (${activeFilters})` : ""}</span>{activeFilters ? <Button variant="ghost" onClick={() => onFiltersChange?.(Object.fromEntries(routineFilterKeys.map(key => [key, []])))}>{t("toolbars.common.clear")}</Button> : null}</FlyoutHeader>
          <div className="task-filters-grid">
            {([["projects", t("toolbars.common.project")], ["agents", t("toolbars.routines.agent")], ["statuses", t("toolbars.routines.enabled")], ["responsibleUsers", t("toolbars.routines.responsibleUser")], ["origins", t("toolbars.routines.source")]] as const).map(([key, title]) => {
              const selected = new Set(filters[key]);
              const options = filterOptions[key] ?? [];
              const visible = options.filter(option => option.name.toLowerCase().includes((optionQueries[key] ?? "").toLowerCase()));
              return <FilterGroup key={key} title={title} optionsKey={key} searchLabel={options.length > 6 ? title.toLowerCase() : undefined} query={optionQueries[key] ?? ""} onQueryChange={value => setOptionQueries(current => ({ ...current, [key]: value }))}>
                {visible.map(option => <FilterRow key={option.id} label={option.name} checked={selected.has(option.id)} onToggle={() => onFiltersChange?.({ [key]: selected.has(option.id) ? filters[key].filter(value => value !== option.id) : [...filters[key], option.id] })} />)}
                {!visible.length ? <p className="text-xs text-muted-foreground">{t("toolbars.common.noOptions")}</p> : null}
              </FilterGroup>;
            })}
          </div>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild><Button variant="outline" className="design-toolbar-button design-toolbar-icon" title={t("toolbars.common.group")} aria-label={t("toolbars.routines.groupAria")}><Layers aria-hidden /></Button></PopoverTrigger>
        <PopoverContent align="end" className="w-44 p-0"><FlyoutHeader>{t("toolbars.common.group")}</FlyoutHeader><div className="p-2 space-y-0.5">
          {([["folder", t("toolbars.routines.groupFolder")], ["project", t("toolbars.common.project")], ["assignee", t("toolbars.routines.agent")], ["none", t("toolbars.common.none")]] as const).map(([value, label]) => <button type="button" key={value} className={`flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-sm ${groupBy === value ? "bg-accent/50 text-foreground" : "text-muted-foreground hover:bg-accent/50"}`} onClick={() => onGroupChange(value)}><span>{label}</span>{groupBy === value ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}</button>)}
          {onNewFolder ? <Button variant="ghost" size="sm" onClick={onNewFolder}><Plus className="h-3.5 w-3.5" />{t("toolbars.routines.newFolder")}</Button> : null}
        </div></PopoverContent>
      </Popover>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" className="design-toolbar-button design-toolbar-icon" title={t("toolbars.common.columns")} aria-label={t("toolbars.routines.columnsAria")}><Columns3 aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end"><DropdownMenuLabel>{t("toolbars.common.columns")}</DropdownMenuLabel>
          {routineColumns.map(column => <DropdownMenuCheckboxItem key={column.id} checked={columns.includes(column.id)} onSelect={event => event.preventDefault()} onCheckedChange={checked => onColumnsChange?.(checked ? routineColumns.filter(item => item.id === column.id || columns.includes(item.id)).map(item => item.id) : columns.filter(id => id !== column.id))}>{column.label}</DropdownMenuCheckboxItem>)}
          <DropdownMenuSeparator /><DropdownMenuItem onSelect={() => onColumnsChange?.([...defaultRoutineView.columns])}>{t("toolbars.routines.resetColumns")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      </> : null}
      {tasksHref ? <Button variant="outline" className="design-toolbar-button" asChild><Link to={tasksHref}>{t("toolbars.routines.viewAllTasks")}</Link></Button> : null}
      {uiRefresh && createButton}
    </div>
  </div></FlyoutAppearanceProvider>;
}
