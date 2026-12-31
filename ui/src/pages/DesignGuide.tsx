import { t } from "@/i18n";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { uiRefresh, uiStyle } from "@/lib/ui-refresh";
import { SpekoPhoneLineForm } from "@/components/voice/SpekoPhoneLine";
import { SpekoIncomingCallCard } from "@/components/voice/SpekoIncomingCalls";
import { SpekoCallHistoryView, SpekoCallActivityItem, SpekoUnapprovedCallActivityItem } from "@/components/voice/SpekoCallHistory";
import { SpekoPhoneCallbackForm } from "@/components/voice/SpekoPhoneCallback";
import { SpekoProviderSetup } from "@/components/voice/SpekoProviderSetup";
import { VoiceControls } from "@/components/voice/VoiceControls";
import { VoiceTranscript } from "@/components/voice/VoiceTranscript";
import { AnimatedDialogContent } from "@/components/AnimatedDialogContent";
import { MuseConnectionDetails } from "@/components/MuseRunnerConnection";
import { ExternalAgentPresetPicker, DotConnectionChecks, MuseConnectionChecks } from "@/components/new-agent/ExternalAgentInviteContent";
import { AgentMailApiKeyField } from "@/features/connections/AgentMailApiKeyField";
import { TaskBrowserFooter } from "@/components/task-side-panel/TaskBrowserFooter";
import { TaskBrowserActivity } from "@/components/task-side-panel/TaskBrowserActivity";
import type { TaskBrowser } from "@paperclipai/shared";
import { DispositionRecoveryNotice } from "../components/DispositionRecoveryNotice";
import { CloudSignIn } from "../components/CloudSignIn";
import { CloudAccessError } from "../components/CloudAccessGate";
import { SetupPrompt } from "./apps/chat/SetupPrompt";
import { MediaArtifactCard } from "@/components/artifacts/MediaArtifactCard";

import { SkillSourceTree } from "./skills/SkillSourceTree";
import { SkillBinaryFile } from "../components/SkillBinaryFile";
import { WebhookUrlWarning } from "@/components/routine-triggers/WebhookUrlWarning";
import { SetupWizardNavigation, SetupWizardFooter } from "../components/SetupWizard";
import { RemoteMcpDesignExample } from "@/features/connections/remote-mcp/RemoteMcpDesignExample";
import { AgentConversationSidebar } from "@/components/AgentConversationSidebar";
import { AgentChatPicker } from "@/components/AgentChatPicker";
import { TaskChatProjectCreatedCard } from "@/components/task-chat/TaskChatProjectCreatedCard";
import { TextAttachmentPreview } from "@/components/task-side-panel/TaskAttachmentPanel";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { announcementPreview, announcementAnimationPreview, announcementAnimationPreviewSrc } from "@/lib/announcement-preview";
import { TaskDetailTasksPanel } from "@/components/task-detail/TaskDetailTasksPanel";
import { AiConnectionDesignExamples } from "@/components/ai-connections/AiConnectionDesignExamples";
import { SavedProviderKeySelect } from "../components/onboarding/SavedProviderKeySelect";
import { AgentAvatar } from "@/components/AgentAvatar";
import { AgentCharacter } from "@/components/AgentCharacter";
import { AGENT_PALETTE_IDS, appearanceForPalette } from "@paperclipai/shared";
import { RepositoryEditor } from "@/components/RepositoryEditor";
import { TaskChatRunnerActivityGroup } from "@/components/task-chat/TaskChatRunnerActivityGroup";
import { TaskChatMarker } from "@/components/task-chat/TaskChatMarker";
import { TaskChatComposer } from "@/components/task-chat/TaskChatComposer";
import { ComposerAddMenu, ComposerModeChip } from "@/components/task-chat/ComposerAddMenu";
import type { IssueWorkMode } from "@paperclipai/shared";
import { TaskTreeControlDialog, TaskTreeControlMenuItems } from "@/components/TaskTreeControls";
import { AsanaLabelSwatchPicker, UnifiedLabelPill } from "@/components/UnifiedLabels";
import type { AsanaLabelSwatchId, IssueLabel } from "@paperclipai/shared";
import { useState } from "react";
import {
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  CircleDot,
  Command as CommandIcon,
  DollarSign,
  Hexagon,
  History,
  Inbox,
  LayoutDashboard,
  ListTodo,
  Mail,
  Plus,
  Search,
  Settings,
  Target,
  Trash2,
  Upload,
  User,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { InlineBanner } from "@/components/InlineBanner";
import { RecoveredAttemptNotice, RecoveredRetryDisclosure } from "@/components/RecoveredRetryDisclosure";
import { BuiltInLifecycleChip } from "@/components/BuiltInAgentBadges";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable-panels";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Command,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
  CommandEmpty,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar";
import { AgentCapsule, AGENT_GRADIENT_COUNT } from "@/components/AgentCapsule";
import { AgentRunCard } from "@/components/ActiveAgentsPanel";
import { StatusBadge, IssueStatusBadge } from "@/components/StatusBadge";
import { StatusIcon } from "@/components/StatusIcon";
import { EnforcementBanner } from "@/components/EnforcementBanner";
import { ActionCard, ActionCardMobile, BindingsTable } from "@/components/actions/ActionCard";
import { PriorityIcon } from "@/components/PriorityIcon";
import { SHOW_TASK_PRIORITY_UI } from "@/lib/ui-flags";
import { agentStatusDot, agentStatusDotDefault, brandChipBadge } from "@/lib/status-colors";
import { EntityRow } from "@/components/EntityRow";
import { EmptyState } from "@/components/EmptyState";
import { MetricCard } from "@/components/MetricCard";
import { FilterBar, type FilterValue } from "@/components/FilterBar";
import { InlineEditor } from "@/components/InlineEditor";
import { PageSkeleton } from "@/components/PageSkeleton";
import { TaskChatLoadingShell } from "@/components/task-chat/TaskChatLoadingShell";
import { Identity } from "@/components/Identity";
import { AppLogo } from "@/pages/apps/AppLogo";
import { IssueReferencePill } from "@/components/IssueReferencePill";
import { LockedIssueChip } from "@/components/LockedIssueChip";
import { MembershipAction } from "@/components/MembershipAction";
import { IssueOutputSection } from "@/components/issue-output/IssueOutputSection";
import { EnvironmentVariablesEditor } from "@/components/environment-variables-editor";
import { IssueThreadInteractionCard } from "@/components/IssueThreadInteractionCard";
import {
  connectedConnectionIntentInteraction,
  issueThreadInteractionFixtureMeta,
  pendingConnectionIntentInteraction,
  retryConnectionIntentInteraction,
} from "@/fixtures/issueThreadInteractionFixtures";
import type { CompanySecret, EnvBinding, Issue } from "@paperclipai/shared";
import { CollectionToolbar } from "@/components/CollectionToolbar";
import { IssueRow } from "@/components/IssueRow";
import {
  EnvInputsList,
  ExternalSourcesList,
  RequiredSkillsList,
  StepSkillPlan,
  StepSourcePolicy,
  TeamCard,
  TeamHierarchyPreview,
  TeamRow,
} from "@/pages/TeamCatalog";
import {
  currentInstalledState,
  onboardingTeams,
  optionalTeam,
  outOfDateInstalledState,
  sampleSkillPreparations,
  sampleTeam,
  warnTeam,
} from "@/pages/TeamCatalog.fixtures";
import type { IssueWorkProduct } from "@paperclipai/shared";

/* ------------------------------------------------------------------ */
/*  Sample data for the Issue Output surface showcase                  */
/* ------------------------------------------------------------------ */

function sampleOutput(
  id: string,
  attachmentId: string,
  contentType: string,
  filename: string,
  opts: { byteSize: number; isPrimary?: boolean; createdAt: string },
): IssueWorkProduct {
  const contentPath = `/api/attachments/${attachmentId}/content`;
  return {
    id,
    companyId: "demo-company",
    projectId: null,
    issueId: "demo-issue",
    executionWorkspaceId: null,
    runtimeServiceId: null,
    type: "artifact",
    provider: "paperclip",
    externalId: null,
    title: filename,
    url: null,
    status: "active",
    reviewState: "none",
    isPrimary: Boolean(opts.isPrimary),
    healthStatus: "unknown",
    summary: null,
    createdByRunId: null,
    createdAt: new Date(opts.createdAt),
    updatedAt: new Date(opts.createdAt),
    metadata: {
      attachmentId,
      contentType,
      byteSize: opts.byteSize,
      contentPath,
      openPath: contentPath,
      downloadPath: `${contentPath}?download=1`,
      originalFilename: filename,
    },
  } as IssueWorkProduct;
}

const DESIGN_GUIDE_OUTPUTS: IssueWorkProduct[] = [
  sampleOutput("wp-vid", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "video/mp4", "q3-summary.mp4", {
    byteSize: 19_293_798,
    isPrimary: true,
    createdAt: "2026-05-30T12:00:00Z",
  }),
  sampleOutput("wp-pdf", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "application/pdf", "talking-points.pdf", {
    byteSize: 421_888,
    createdAt: "2026-05-30T11:52:00Z",
  }),
];

const DESIGN_GUIDE_DEGRADED_OUTPUTS: IssueWorkProduct[] = [
  {
    ...sampleOutput("wp-broken", "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "video/mp4", "corrupt-output.mp4", {
      byteSize: 0,
      isPrimary: true,
      createdAt: "2026-05-30T12:01:00Z",
    }),
    // Strip the path metadata so it fails the shared artifact schema.
    metadata: { attachmentId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", contentType: "video/mp4" },
  } as IssueWorkProduct,
];

const DESIGN_GUIDE_TASK = {
  id: "design-guide-task",
  identifier: "PAP-427",
  get title() { return t("loc.g75.taskTitleReconcileNav"); },
  status: "in_progress",
  priority: "medium",
  blockerAttention: false,
} as unknown as Issue;

/* ------------------------------------------------------------------ */
/*  Section wrapper                                                    */
/* ------------------------------------------------------------------ */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
        {title}
      </h3>
      <Separator />
      {children}
    </section>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium">{title}</h4>
      {children}
    </div>
  );
}

// Onboarding seam (design §6 + §12.5): the TeamCard tile in its "Pick a starter
// team" 3-col grid, with the first defaultInstall tile selected.
function TeamCardShowcase() {
  const [selectedId, setSelectedId] = useState(onboardingTeams[0]?.id ?? null);
  return (
    <div className="grid max-w-2xl gap-4 md:grid-cols-2 lg:grid-cols-3">
      {onboardingTeams.map((team) => (
        <TeamCard
          key={team.id}
          team={team}
          selected={team.id === selectedId}
          onSelect={() => setSelectedId(team.id)}
        />
      ))}
    </div>
  );
}

// Reusable environment-variables editor: one shared grid, in-field source
// switch, fuzzy secret picker, sensitive-value detection, inline health.
const DESIGN_GUIDE_SECRETS: CompanySecret[] = [
  {
    id: "dg-github",
    companyId: "dg",
    scope: "company",
    ownerUserId: null,
    userSecretDefinitionId: null,
    key: "github_token",
    name: "GITHUB_TOKEN",
    provider: "local_encrypted",
    status: "active",
    managedMode: "paperclip_managed",
    externalRef: null,
    providerConfigId: null,
    providerMetadata: null,
    latestVersion: 3,
    description: null,
    lastResolvedAt: null,
    lastRotatedAt: null,
    deletedAt: null,
    createdByAgentId: null,
    createdByUserId: null,
    createdAt: new Date("2026-03-01T10:00:00.000Z"),
    updatedAt: new Date("2026-03-01T10:00:00.000Z"),
  },
  {
    id: "dg-db",
    companyId: "dg",
    scope: "company",
    ownerUserId: null,
    userSecretDefinitionId: null,
    key: "db_connection",
    name: "DB_CONNECTION",
    provider: "local_encrypted",
    status: "active",
    managedMode: "paperclip_managed",
    externalRef: null,
    providerConfigId: null,
    providerMetadata: null,
    latestVersion: 3,
    description: null,
    lastResolvedAt: null,
    lastRotatedAt: null,
    deletedAt: null,
    createdByAgentId: null,
    createdByUserId: null,
    createdAt: new Date("2026-03-01T10:00:00.000Z"),
    updatedAt: new Date("2026-03-01T10:00:00.000Z"),
  },
];

function EnvironmentVariablesEditorShowcase() {
  const [env, setEnv] = useState<Record<string, EnvBinding>>({
    NODE_ENV: { type: "plain", value: "production" },
    GH_TOKEN: { type: "secret_ref", secretId: "dg-github", version: "latest" },
    DB_URL: { type: "secret_ref", secretId: "dg-db", version: 3 },
    STRIPE_API_KEY: { type: "plain", value: "demo-value-not-a-credential" },
  });
  return (
    <div className="max-w-(--sz-640px) rounded-md border border-border p-4">
      <EnvironmentVariablesEditor
        value={env}
        secrets={DESIGN_GUIDE_SECRETS}
        onChange={(next) => setEnv(next ?? {})}
        onCreateSecret={async (name) => ({
          ...DESIGN_GUIDE_SECRETS[0]!,
          id: `dg-${name}`,
          key: name,
          name: name.toUpperCase(),
          latestVersion: 1,
        })}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Color swatch                                                       */
/* ------------------------------------------------------------------ */

function Swatch({ name, cssVar }: { name: string; cssVar: string }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-8 w-8 rounded-md border border-border shrink-0"
        style={{ backgroundColor: `var(${cssVar})` }}
      />
      <div>
        <p className="text-xs font-mono">{cssVar}</p>
        <p className="text-xs text-muted-foreground">{name}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

function TaskExecutionControlsExample() {
  const [running, setRunning] = useState(true);
  const [dialogMode, setDialogMode] = useState<"resume" | "cancel" | "restore" | null>(null);
  const [wake, setWake] = useState(true);
  return <div className="max-w-xl space-y-4">
    <div className="w-52 rounded-md border border-border p-1">
      <TaskTreeControlMenuItems scope="subtree" canPause={running} canResume={!running} canCancel canRestore={!running}
        onPause={() => setRunning(false)} onResume={() => setDialogMode("resume")}
        onCancel={() => setDialogMode("cancel")} onRestore={() => setDialogMode("restore")} />
    </div>
    <p className="text-sm text-muted-foreground">{running ? t("loc.g75.runningHint") : t("loc.g75.pausedHint")}</p>
    <TaskChatProjectCreatedCard item={{ id: "design-project", kind: "project_created", projectId: "example-project", get name() { return t("loc.g75.onboardingImprovements"); }, description: t("loc.g75.onboardingImprovementsDesc"), timestamp: "2026-09-11T00:00:00Z", repositories: [{ id: "1", name: "paperclipai/paperclip", url: "https://github.com/paperclipai/paperclip" }] }} />
    {!running ? <TaskChatMarker item={{ id: "design-cancelled", kind: "marker", variant: "interrupted", tone: "neutral", get label() { return t("loc.g75.runCancelled"); }, detail: t("loc.g75.runCancelledDetail"), collapsible: true }} /> : null}
    <TaskChatComposer pause={!running ? { scope: "subtree", onResume: () => setDialogMode("resume") } : null} onAdd={async () => {}} workMode="standard" stopScope="subtree" onStop={running ? async () => setRunning(false) : undefined} />
    <TaskTreeControlDialog open={dialogMode !== null} onOpenChange={(open) => { if (!open) setDialogMode(null); }}
      mode={dialogMode ?? "cancel"} scope="subtree" affectedCount={3} affectedAgentCount={2} loading={false} pending={false} valid
      wakeAgents={wake} onWakeAgentsChange={setWake} onRetry={() => {}}
      onApply={() => { setRunning(dialogMode !== "cancel" && wake); setDialogMode(null); }} />
  </div>;
}

function TaskPendingInputExample() {
  const [open, setOpen] = useState(true);
  const [pending, setPending] = useState(true);
  return <div className="max-w-xl">
    <TaskChatComposer
      onAdd={async () => {}}
      workMode="standard"
      takeover={pending && open ? {
        id: "design-question",
        get label() { return t("loc.g75.question"); },
        pendingCount: 1,
        content: <div className="space-y-3 text-sm">
          <p>{t("loc.g75.useExistingDraftQuestion")}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setPending(false)}>{t("loc.g75.useDraft")}</Button>
            <Button size="sm" variant="outline" onClick={() => setPending(false)}>{t("loc.g75.startFresh")}</Button>
          </div>
        </div>,
        onDismiss: () => setOpen(false),
        onSkip: () => setPending(false),
      } : null}
      pendingTakeover={pending ? { count: 1, get label() { return t("loc.g75.question"); }, onOpen: () => setOpen(true) } : null}
    />
  </div>;
}

function AgentChatPickerExample() {
  const [state, setState] = useState<"closed" | "empty" | "loading" | "error">("closed");
  return <div className="flex flex-wrap gap-2">
    <Button variant="outline" onClick={() => setState("empty")}>{t("loc.g75.emptyPicker")}</Button>
    <Button variant="outline" onClick={() => setState("loading")}>{t("loc.g75.loadingPicker")}</Button>
    <Button variant="outline" onClick={() => setState("error")}>{t("loc.g75.failedPicker")}</Button>
    <AgentChatPicker agents={[]} open={state !== "closed"} onOpenChange={(open) => { if (!open) setState("closed"); }} onSelect={() => {}}
      loading={state === "loading"} error={state === "error" ? new Error(t("loc.g75.unavailable")) : null} onRetry={() => setState("empty")} />
  </div>;
}

function ComposerActionsExample() {
  const [mode, setMode] = useState<IssueWorkMode>("standard");
  return <div className="flex max-w-xl items-center gap-2 rounded-xl border border-border bg-card p-3">
    <ComposerAddMenu mode={mode} onModeChange={setMode} onAttachFile={() => {}} onGoal={() => {}} />
    <ComposerModeChip mode={mode} onRemove={() => setMode("standard")} />
    <span className="ml-auto text-xs text-muted-foreground">{t("loc.g75.plusMenuRemovableModeChip")}</span>
  </div>;
}

export function DesignGuide() {
  const [agentmailDemoKey, setAgentmailDemoKey] = useState("");
  const [wizardStep, setWizardStep] = useState(0);
  const [status, setStatus] = useState("todo");
  const [taskQuery, setTaskQuery] = useState("");
  const [priority, setPriority] = useState("medium");
  const [selectValue, setSelectValue] = useState("in_progress");
  const [menuChecked, setMenuChecked] = useState(true);
  const [collapsibleOpen, setCollapsibleOpen] = useState(false);
  const [inlineText, setInlineText] = useState(t("loc.g75.inlineTextDefault"));
  const [inlineTitle, setInlineTitle] = useState(t("loc.g75.inlineTitleDefault"));
  const [inlineDesc, setInlineDesc] = useState(t("loc.g75.inlineDescDefault"));
  const [filters, setFilters] = useState<FilterValue[]>([
    { key: "status", get label() { return t("loc.g75.status"); }, value: t("loc.g75.active") },
    // PAP-411: priority filter demo row suppressed while SHOW_TASK_PRIORITY_UI is off.
    ...(SHOW_TASK_PRIORITY_UI
      ? [{ key: "priority", get label() { return t("loc.g75.priority"); }, value: t("loc.g75.priorityHigh") } as FilterValue]
      : []),
  ]);
  const [allowExternal, setAllowExternal] = useState(false);
  const [allowUnpinned, setAllowUnpinned] = useState(false);
  const [allowLocalPath, setAllowLocalPath] = useState(false);

  return (
    <div className="space-y-10 max-w-4xl">
      {/* Page header */}
      <div>
        <h2 className="text-xl font-bold">{t("loc.g75.designGuide")}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {t("loc.g75.designGuideSubtitle")}
        </p>
      </div>

      {/* ============================================================ */}
      {/*  COVERAGE                                                     */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.componentCoverage")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.componentCoverageDesc")}
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <SubSection title={t("loc.g75.uiPrimitives")}>
            <div className="flex flex-wrap gap-2">
              {[
                "avatar", "badge", "breadcrumb", "button", "card", "checkbox", "collapsible",
                "command", "dialog", "dropdown-menu", "input", "label", "popover", "resizable-panels",
                "scroll-area", "select", "separator", "sheet", "skeleton", "tabs", "textarea", "tooltip",
              ].map((name) => (
                <Badge key={name} variant="outline" className="font-mono text-(length:--text-nano)">
                  {name}
                </Badge>
              ))}
            </div>
          </SubSection>
          <SubSection title={t("loc.g75.appComponents")}>
            <div className="flex flex-wrap gap-2">
              {[
                "StatusBadge", "StatusIcon", "PriorityIcon", "EntityRow", "EmptyState", "MetricCard",
                "FilterBar", "InlineEditor", "PageSkeleton", "Identity", "CommentThread", "MarkdownEditor",
                "PropertiesPanel", "Sidebar", "CommandPalette", "EnvironmentVariablesEditor",
                "InlineBanner", "BuiltInAgentGate", "BuiltInLifecycleChip", "CollectionToolbar",
                "IssueRow", "ContextualSidebarFrame",
              ].map((name) => (
                <Badge key={name} variant="ghost" className="font-mono text-(length:--text-nano)">
                  {name}
                </Badge>
              ))}
            </div>
          </SubSection>
        </div>
      </Section>

      <Section title={t("loc.g75.announcements")}>
        <div className="grid gap-4 md:grid-cols-2">
          <AnnouncementCard announcement={announcementAnimationPreview} imageSrc="/announcement-preview.svg" animationSrc={announcementAnimationPreviewSrc} onDismiss={() => {}} />
          <AnnouncementCard announcement={announcementPreview} imageSrc="/announcement-preview.svg" onDismiss={() => {}} />
          <AnnouncementCard announcement={{ ...announcementPreview, image: undefined, secondaryLink: undefined }} onDismiss={() => {}} />
        </div>
      </Section>

      <Section title={t("loc.g75.taskExecutionControls")}>
        <TaskExecutionControlsExample />
      </Section>

      <Section title={t("loc.g75.composerActions")}>
        <ComposerActionsExample />
      </Section>

      <Section title={t("loc.g75.taskCollection")}>
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("loc.g75.taskCollectionDesc")}
        </p>
        <CollectionToolbar
          context={<span className="text-sm font-medium">{t("loc.g75.recentTasks")}</span>}
          search={uiRefresh
            ? <ToolbarSearch query={taskQuery} onQueryChange={setTaskQuery} label={t("loc.g75.searchTaskCollectionExample")} placeholder={t("loc.g75.searchTasksEllipsis")} />
            : <Input aria-label={t("loc.g75.searchTaskCollectionExample")} placeholder={t("loc.g75.searchTasksDots")} />}
          controls={<Button variant="outline" size="sm">{t("loc.g75.filter")}</Button>}
          actions={<Button size="sm" data-toolbar-primary={uiRefresh || undefined}>{t("loc.g75.newTask")}</Button>}
          feedback={<span className="text-xs text-muted-foreground">{t("loc.g75.taskCountFeedback")}</span>}
        />
        <div className="overflow-hidden rounded-lg border border-border">
          <IssueRow
            issue={DESIGN_GUIDE_TASK}
            presentation="task"
            unreadState="visible"
            metadata={<span className="text-xs text-muted-foreground">{t("loc.g75.updated12mAgo")}</span>}
            actions={<Button variant="ghost" size="xs">{t("loc.g75.more")}</Button>}
          />
        </div>
      </Section>

      <Section title={t("loc.g75.themeToggle")}>
        <SubSection title={t("loc.g75.variants")}>
          <div className="flex max-w-sm flex-col items-start gap-3">
            <ThemeToggle />
            <ThemeToggle variant="menu-action" />
            <ThemeToggle variant="compact-menu-action" />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  COLORS                                                       */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.colors")}>
        <SubSection title={t("loc.g75.core")}>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Swatch name={t("loc.g75.swatchBackground")} cssVar="--background" />
            <Swatch name={t("loc.g75.swatchForeground")} cssVar="--foreground" />
            <Swatch name={t("loc.g75.swatchCard")} cssVar="--card" />
            <Swatch name={t("loc.g75.swatchPrimary")} cssVar="--primary" />
            <Swatch name={t("loc.g75.swatchPrimaryForeground")} cssVar="--primary-foreground" />
            <Swatch name={t("loc.g75.swatchSecondary")} cssVar="--secondary" />
            <Swatch name={t("loc.g75.swatchMuted")} cssVar="--muted" />
            <Swatch name={t("loc.g75.swatchMutedForeground")} cssVar="--muted-foreground" />
            <Swatch name={t("loc.g75.swatchAccent")} cssVar="--accent" />
            <Swatch name={t("loc.g75.swatchDestructive")} cssVar="--destructive" />
            <Swatch name={t("loc.g75.swatchBorder")} cssVar="--border" />
            <Swatch name={t("loc.g75.swatchRing")} cssVar="--ring" />
          </div>
        </SubSection>

        {uiRefresh && (
          <SubSection title={t("loc.g75.selectionAndFeedback")}>
            <p className="text-sm text-muted-foreground">
              {t("loc.g75.selectionAndFeedbackDesc")}
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Swatch name={t("loc.g75.swatchRowHover")} cssVar="--muted" />
              <Swatch name={t("loc.g75.swatchSelectedItem")} cssVar="--selected" />
              <Swatch name={t("loc.g75.swatchTextSelection")} cssVar="--selection" />
              <Swatch name={t("loc.g75.swatchInteractive")} cssVar="--interactive" />
              <Swatch name={t("loc.g75.swatchYourMessage")} cssVar="--liveness-blue" />
              <Swatch name={t("loc.g75.swatchInformation")} cssVar="--info" />
              <Swatch name={t("loc.g75.swatchSuccess")} cssVar="--success" />
              <Swatch name={t("loc.g75.swatchWarning")} cssVar="--warning" />
              <Swatch name={t("loc.g75.swatchReview")} cssVar="--review" />
            </div>
          </SubSection>
        )}

        <SubSection title={t("loc.g75.sidebar")}>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Swatch name={t("loc.g75.sidebar")} cssVar="--sidebar" />
            <Swatch name={t("loc.g75.sidebarBorder")} cssVar="--sidebar-border" />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.chart")}>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Swatch name={t("loc.g75.chart1")} cssVar="--chart-1" />
            <Swatch name={t("loc.g75.chart2")} cssVar="--chart-2" />
            <Swatch name={t("loc.g75.chart3")} cssVar="--chart-3" />
            <Swatch name={t("loc.g75.chart4")} cssVar="--chart-4" />
            <Swatch name={t("loc.g75.chart5")} cssVar="--chart-5" />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  TYPOGRAPHY                                                   */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.runnerActivity")}>
        <TaskChatRunnerActivityGroup item={{ id: "design-runner-activity", kind: "activity_phase", active: true, summary: "", interstitial: { id: "design-runner-commentary", kind: "message", author: "agent", get text() { return t("loc.g75.runnerActivityText"); }, interstitial: true }, items: [
          { id: "design-runner-read", kind: "tool", name: "read", target: "TaskChatRunnerTurn.tsx", status: "completed", get detail() { return t("loc.g75.runnerToolFound"); } },
          { id: "design-runner-check", kind: "tool", name: "exec_command", target: "pnpm check:token-gates", status: "in_progress" },
        ] }} />
        <TaskChatRunnerActivityGroup item={{ id: "design-runner-completed", kind: "activity_phase", active: false, summary: "", items: [
          { id: "design-completed-read", kind: "tool", name: "read", target: "TaskChatRunnerTurn.tsx", status: "completed", get detail() { return t("loc.g75.runnerToolRead"); } },
          { id: "design-completed-check", kind: "tool", name: "exec_command", target: "pnpm check:token-gates", status: "failed", get detail() { return t("loc.g75.runnerToolTokenCheck"); } },
        ] }} />
      </Section>

      <Section title={t("loc.g75.typography")}>
        <div className="space-y-3">
          {uiRefresh ? <>
            <h2 className="text-section font-semibold tracking-title">{t("loc.g75.pageTitle")}</h2>
            <p className="text-copy">{t("loc.g75.conversationText")}</p>
            <p className="text-label font-label">{t("loc.g75.controlLabel")}</p>
          </> : <h2 className="text-xl font-bold">{t("loc.g75.typographyPageTitle")}</h2>}
          <h2 className="text-lg font-semibold">{t("loc.g75.typographySectionTitle")}</h2>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            {t("loc.g75.typographySectionHeading")}
          </h3>
          <p className="text-sm font-medium">{t("loc.g75.typographyCardTitle")}</p>
          <p className="text-sm font-semibold">{t("loc.g75.typographyCardTitleAlt")}</p>
          <p className="text-sm">{t("loc.g75.typographyBodyText")}</p>
          <p className="text-sm text-muted-foreground">
            {t("loc.g75.typographyMutedDescription")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("loc.g75.typographyTinyLabel")}
          </p>
          <p className="text-sm font-mono text-muted-foreground">
            {t("loc.g75.typographyMonoIdentifier")}
          </p>
          <p className="text-2xl font-bold">{t("loc.g75.typographyLargeStat")}</p>
          <p className="font-mono text-xs">{t("loc.g75.typographyLogCode")}</p>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  SPACING & RADIUS                                             */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.radius")}>
        <div className="flex items-end gap-4 flex-wrap">
          {[
            ["sm", "var(--radius-sm)"],
            ["md", "var(--radius-md)"],
            ["lg", "var(--radius-lg)"],
            ["xl", "var(--radius-xl)"],
            ["full", "9999px"],
          ].map(([label, radius]) => (
            <div key={label} className="flex flex-col items-center gap-1">
              <div
                className="h-12 w-12 bg-primary"
                style={{ borderRadius: radius }}
              />
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  BUTTONS                                                      */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.buttons")}>
        <SubSection title={t("loc.g75.variants")}>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="default">{t("loc.g75.default")}</Button>
            <Button variant="secondary">{t("loc.g75.secondary")}</Button>
            <Button variant="outline">{t("loc.g75.outline")}</Button>
            <Button variant="ghost">{t("loc.g75.ghost")}</Button>
            <Button variant="destructive">{t("loc.g75.destructive")}</Button>
            <Button variant="link">{t("loc.g75.link")}</Button>
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.sizes")}>
          <div className="flex items-center gap-2 flex-wrap">
            <Button size="xs">{t("loc.g75.extraSmall")}</Button>
            <Button size="sm">{t("loc.g75.small")}</Button>
            <Button size="default">{t("loc.g75.default")}</Button>
            <Button size="lg">{t("loc.g75.large")}</Button>
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.iconButtons")}>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="ghost" size="icon-xs"><Search /></Button>
            <Button variant="ghost" size="icon-sm"><Search /></Button>
            <Button variant="outline" size="icon"><Search /></Button>
            <Button variant="outline" size="icon-lg"><Search /></Button>
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.withIcons")}>
          <div className="flex items-center gap-2 flex-wrap">
            <Button><Plus /> {t("loc.g75.newIssue")}</Button>
            <Button variant="outline"><Upload /> {t("loc.g75.upload")}</Button>
            <Button variant="destructive"><Trash2 /> {t("loc.g75.delete")}</Button>
            <Button size="sm"><Plus /> {t("loc.g75.add")}</Button>
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.states")}>
          <div className="flex items-center gap-2 flex-wrap">
            <Button disabled>{t("loc.g75.disabled")}</Button>
            <Button variant="outline" disabled>{t("loc.g75.disabledOutline")}</Button>
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  BADGES                                                       */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.badges")}>
        {uiRefresh && (
          <SubSection title={t("loc.g75.counts")}>
            <div className="flex flex-wrap items-center gap-2">
              {[0, 1, 9, 16, "99+"].map(count => <Badge key={count} variant="secondary">{count}</Badge>)}
              <Badge className="count-unread">1</Badge>
              <Badge className="count-unread">16</Badge>
              <Badge className="count-filter count-compact">2</Badge>
            </div>
          </SubSection>
        )}
        <SubSection title={t("loc.g75.variants")}>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="default">{t("loc.g75.default")}</Badge>
            <Badge variant="secondary">{t("loc.g75.secondary")}</Badge>
            <Badge variant="outline">{t("loc.g75.outline")}</Badge>
            <Badge variant="destructive">{t("loc.g75.destructive")}</Badge>
            <Badge variant="ghost">{t("loc.g75.ghost")}</Badge>
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  STATUS BADGES & ICONS                                        */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.statusSystem")}>
        <SubSection title={t("loc.g75.statusBadgeAll")}>
          <div className="flex items-center gap-2 flex-wrap">
            {[
              "active", "running", "paused", "idle", "archived", "planned",
              "achieved", "completed", "failed", "timed_out", "succeeded", "error",
              "pending_approval", "backlog", "todo", "in_progress", "in_review", "blocked",
              "done", "terminated", "cancelled", "pending", "revision_requested",
              "approved", "rejected",
            ].map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.issueStatusBadgeTitle")}>
          <div className="flex items-center gap-2 flex-wrap">
            {["backlog", "todo", "in_progress", "in_review", "done", "blocked", "cancelled"].map(
              (s) => (
                <IssueStatusBadge key={s} status={s} />
              )
            )}
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.monitoringTask")}>
          <StatusIcon status="in_progress" displayStatus="monitoring" showLabel />
          <IssueStatusBadge status="in_progress" displayStatus="monitoring" />
        </SubSection>
        <SubSection title={t("loc.g75.idleSlackConversation")}>
          <StatusIcon status="in_review" externalConversationState="waiting" showLabel />
          <IssueStatusBadge status="in_review" externalConversationState="waiting" />
        </SubSection>
        <SubSection title={t("loc.g75.statusIconInteractive")}>
          <div className="flex items-center gap-3 flex-wrap">
            {["backlog", "todo", "in_progress", "in_review", "done", "cancelled", "blocked"].map(
              (s) => (
                <div key={s} className="flex items-center gap-1.5">
                  <StatusIcon status={s} />
                  <span className="text-xs text-muted-foreground">{s}</span>
                </div>
              )
            )}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <StatusIcon status={status} onChange={setStatus} />
            <span className="text-sm">{t("loc.g75.statusIconHint", { status })}</span>
          </div>
        </SubSection>

        {/* PAP-411: PriorityIcon showcase gated behind SHOW_TASK_PRIORITY_UI per board decision. */}
        {SHOW_TASK_PRIORITY_UI && (
        <SubSection title={t("loc.g75.priorityIconInteractive")}>
          <div className="flex items-center gap-3 flex-wrap">
            {["critical", "high", "medium", "low"].map((p) => (
              <div key={p} className="flex items-center gap-1.5">
                <PriorityIcon priority={p} />
                <span className="text-xs text-muted-foreground">{p}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <PriorityIcon priority={priority} onChange={setPriority} />
            <span className="text-sm">{t("loc.g75.priorityIconHint", { priority })}</span>
          </div>
        </SubSection>
        )}

        <SubSection title={t("loc.g75.agentStatusDots")}>
          <div className="flex items-center gap-4 flex-wrap">
            {(["running", "active", "paused", "error", "archived"] as const).map((label) => (
              <div key={label} className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className={`inline-flex h-full w-full rounded-full ${agentStatusDot[label] ?? agentStatusDotDefault}`} />
                </span>
                <span className="text-xs text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.runInvocationBadges")}>
          <div className="flex items-center gap-2 flex-wrap">
            {[
              ["timer", uiStyle("bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300", brandChipBadge.blue)],
              ["assignment", uiStyle("bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300", brandChipBadge.violet)],
              ["on_demand", uiStyle("bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300", brandChipBadge.blue)],
              ["automation", uiStyle("bg-muted text-muted-foreground", brandChipBadge.gray)],
            ].map(([label, cls]) => (
              <Badge variant="ghost" key={label} className={`px-1.5 text-(length:--text-nano) ${cls}`}>
                {label}
              </Badge>
            ))}
          </div>
        </SubSection>

        <SubSection title="IssueReferencePill">
          <p className="text-xs text-muted-foreground">
            {t("loc.g75.issueReferencePillDesc1")}<code className="font-mono">status</code>{t("loc.g75.issueReferencePillDesc2")}<code className="font-mono">variant="property"</code>{t("loc.g75.issueReferencePillDesc3")}<code className="font-mono">onRemove</code>{t("loc.g75.issueReferencePillDesc4")}<code className="font-mono">strikethrough</code>{t("loc.g75.issueReferencePillDesc5")}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <IssueReferencePill issue={{ id: "demo-1", identifier: "PAP-123", get title() { return t("loc.g75.issueRefIdentifierOnly"); } }} />
            <IssueReferencePill issue={{ id: "demo-2", identifier: "PAP-456", get title() { return t("loc.g75.issueRefWithInProgress"); }, status: "in_progress" }} />
            <IssueReferencePill issue={{ id: "demo-3", identifier: "PAP-789", get title() { return t("loc.g75.issueRefDone"); }, status: "done" }} />
            <IssueReferencePill issue={{ id: "demo-4", identifier: "PAP-101", get title() { return t("loc.g75.issueRefBlocked"); }, status: "blocked" }} />
            <IssueReferencePill onRemove={() => window.alert(t("loc.g75.blockerRemoved"))} issue={{ id: "demo-blocker", identifier: "PAP-303", get title() { return t("loc.g75.issueRefHoverRemove"); }, status: "in_review" }} />
            <IssueReferencePill strikethrough issue={{ id: "demo-5", identifier: "PAP-202", get title() { return t("loc.g75.issueRefRemoved"); }, status: "todo" }} />
          </div>
        </SubSection>

        <SubSection title="LockedIssueChip">
          <p className="text-xs text-muted-foreground">
            {t("loc.g75.lockedIssueChipDesc1")}<strong>{t("loc.g75.lockedIssueNoTitle")}</strong>{t("loc.g75.lockedIssueChipDesc2")}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <LockedIssueChip identifier="PAP-1234" />
            <LockedIssueChip identifier={null} />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  AGENT CAPSULE                                                */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.agentCapsule")}>
        <p className="text-sm text-muted-foreground max-w-prose">
          {t("loc.g75.agentCapsuleDesc1")}<code className="font-mono">--agent-Na</code> →{" "}
          <code className="font-mono">--agent-Nb</code>{t("loc.g75.agentCapsuleDesc2")}<code className="font-mono">prefers-reduced-motion</code>{t("loc.g75.agentCapsuleDesc3")}
        </p>
        <SubSection title={t("loc.g75.states")}>
          <div className="flex items-end gap-10">
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="slot" />
              <span className="text-xs text-muted-foreground">slot</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="configured" />
              <span className="text-xs text-muted-foreground">configured</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="online" gradient={5} />
              <span className="text-xs text-muted-foreground">online</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="online" gradient={5} glow="blue" />
              <span className="text-xs text-muted-foreground">{t("loc.g75.onlineBlueGlow")}</span>
            </div>
          </div>
        </SubSection>
        <SubSection title={t("loc.g75.sizes")}>
          <div className="flex items-end gap-8">
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="online" size="sm" gradient={1} />
              <span className="text-xs text-muted-foreground">sm</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="online" size="md" gradient={4} />
              <span className="text-xs text-muted-foreground">md</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="online" size="lg" gradient={8} />
              <span className="text-xs text-muted-foreground">lg</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <AgentCapsule state="online" size={{ width: 28, height: 96 }} gradient={6} />
              <span className="text-xs text-muted-foreground">{t("loc.g75.customPx")}</span>
            </div>
          </div>
        </SubSection>
        <SubSection title={t("loc.g75.gradients")}>
          <div className="flex items-end gap-3 flex-wrap">
            {Array.from({ length: AGENT_GRADIENT_COUNT }, (_, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <AgentCapsule state="online" size="sm" gradient={i + 1} />
                <span className="text-(length:--text-nano) font-mono text-muted-foreground">{i + 1}</span>
              </div>
            ))}
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  FORM ELEMENTS                                                */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.formElements")}>
        <div className="grid gap-6 md:grid-cols-2">
          <SubSection title={t("loc.g75.input")}>
            <Input placeholder={t("loc.g75.defaultInput")} />
            <Input placeholder={t("loc.g75.disabledInput")} disabled className="mt-2" />
          </SubSection>

          <SubSection title={t("loc.g75.textarea")}>
            <Textarea placeholder={t("loc.g75.writeSomething")} />
          </SubSection>

          <SubSection title={t("loc.g75.checkboxLabel")}>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Checkbox id="check1" defaultChecked />
                <Label htmlFor="check1">{t("loc.g75.checkedItem")}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="check2" />
                <Label htmlFor="check2">{t("loc.g75.uncheckedItem")}</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="check3" disabled />
                <Label htmlFor="check3">{t("loc.g75.disabledItem")}</Label>
              </div>
            </div>
          </SubSection>

          <SubSection title={t("loc.g75.inlineEditor")}>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("loc.g75.titleSingleLine")}</p>
                <InlineEditor
                  value={inlineTitle}
                  onSave={setInlineTitle}
                  as="h2"
                  className="text-xl font-bold"
                />
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("loc.g75.bodySingleLine")}</p>
                <InlineEditor
                  value={inlineText}
                  onSave={setInlineText}
                  as="p"
                  className="text-sm"
                />
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("loc.g75.descriptionMultiline")}</p>
                <InlineEditor
                  value={inlineDesc}
                  onSave={setInlineDesc}
                  as="p"
                  className="text-sm text-muted-foreground"
                  placeholder={t("loc.g75.addDescription")}
                  multiline
                />
              </div>
            </div>
          </SubSection>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  SELECT                                                       */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.select")}>
        <p className="mb-4 text-sm text-muted-foreground">{t("loc.g75.selectDesc")}</p>
        <div className="grid gap-6 md:grid-cols-2">
          <SubSection title={t("loc.g75.defaultSize")}>
            <Select value={selectValue} onValueChange={setSelectValue}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("loc.g75.selectStatus")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="backlog">{t("loc.g75.statusBacklog")}</SelectItem>
                <SelectItem value="todo">{t("loc.g75.statusTodo")}</SelectItem>
                <SelectItem value="in_progress">{t("loc.g75.statusInProgress")}</SelectItem>
                <SelectItem value="in_review">{t("loc.g75.statusInReview")}</SelectItem>
                <SelectItem value="done">{t("loc.g75.statusDone")}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t("loc.g75.currentValue", { value: selectValue })}</p>
          </SubSection>
          <SubSection title={t("loc.g75.smallTrigger")}>
            <Select defaultValue="high">
              <SelectTrigger size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="critical">{t("loc.g75.priorityCritical")}</SelectItem>
                <SelectItem value="high">{t("loc.g75.priorityHigh")}</SelectItem>
                <SelectItem value="medium">{t("loc.g75.priorityMedium")}</SelectItem>
                <SelectItem value="low">{t("loc.g75.priorityLow")}</SelectItem>
              </SelectContent>
            </Select>
          </SubSection>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  DROPDOWN MENU                                                */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.dropdownMenu")}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              {t("loc.g75.quickActions")}
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem>
              <Check className="h-4 w-4" />
              {t("loc.g75.markAsDone")}
              <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <BookOpen className="h-4 w-4" />
              {t("loc.g75.openDocs")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={menuChecked}
              onCheckedChange={(value) => setMenuChecked(value === true)}
            >
              {t("loc.g75.watchIssue")}
            </DropdownMenuCheckboxItem>
            <DropdownMenuItem variant="destructive">
              <Trash2 className="h-4 w-4" />
              {t("loc.g75.deleteIssue")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Section>

      {/* ============================================================ */}
      {/*  POPOVER                                                      */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.popover")}>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">{t("loc.g75.openPopover")}</Button>
          </PopoverTrigger>
          <PopoverContent className="space-y-2">
            <p className="text-sm font-medium">{t("loc.g75.agentHeartbeat")}</p>
            <p className="text-xs text-muted-foreground">
              {t("loc.g75.heartbeatPopoverDesc")}
            </p>
            <Button size="xs">{t("loc.g75.wakeNow")}</Button>
          </PopoverContent>
        </Popover>
      </Section>

      {/* ============================================================ */}
      {/*  COLLAPSIBLE                                                  */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.collapsible")}>
        <Collapsible open={collapsibleOpen} onOpenChange={setCollapsibleOpen} className="space-y-2">
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm">
              {collapsibleOpen ? t("loc.g75.hide") : t("loc.g75.show")} {t("loc.g75.advancedFilters")}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="rounded-md border border-border p-3">
            <div className="space-y-2">
              <Label htmlFor="owner-filter">{t("loc.g75.owner")}</Label>
              <Input id="owner-filter" placeholder={t("loc.g75.filterByAgentName")} />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </Section>

      {/* ============================================================ */}
      {/*  SHEET                                                        */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.sheet")}>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm">{t("loc.g75.openSidePanel")}</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>{t("loc.g75.issueProperties")}</SheetTitle>
              <SheetDescription>{t("loc.g75.issuePropertiesDesc")}</SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4">
              <div className="space-y-1">
                <Label htmlFor="sheet-title">{t("loc.g75.title")}</Label>
                <Input id="sheet-title" defaultValue={t("loc.g75.improveOnboardingDocs")} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sheet-description">{t("loc.g75.description")}</Label>
                <Textarea id="sheet-description" defaultValue={t("loc.g75.captureSetupPitfalls")} />
              </div>
            </div>
            <SheetFooter>
              <Button variant="outline">{t("loc.g75.cancel")}</Button>
              <Button>{t("loc.g75.save")}</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </Section>

      {/* ============================================================ */}
      {/*  SCROLL AREA                                                  */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.scrollArea")}>
        <ScrollArea className="h-36 rounded-md border border-border">
          <div className="space-y-2 p-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="rounded-md border border-border p-2 text-sm">
                {t("loc.g75.heartbeatRunCompleted", { number: i + 1 })}
              </div>
            ))}
          </div>
        </ScrollArea>
      </Section>

      {/* ============================================================ */}
      {/*  COMMAND                                                      */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.commandCmdk")}>
        <div className="rounded-md border border-border">
          <Command>
            <CommandInput placeholder={t("loc.g75.typeCommand")} />
            <CommandList>
              <CommandEmpty>{t("loc.g75.noResults")}</CommandEmpty>
              <CommandGroup heading={t("loc.g75.pages")}>
                <CommandItem>
                  <LayoutDashboard className="h-4 w-4" />
                  {t("loc.g75.dashboard")}
                </CommandItem>
                <CommandItem>
                  <CircleDot className="h-4 w-4" />
                  {t("loc.g75.issues")}
                </CommandItem>
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup heading={t("loc.g75.actions")}>
                <CommandItem>
                  <CommandIcon className="h-4 w-4" />
                  {t("loc.g75.openCommandPalette")}
                </CommandItem>
                <CommandItem>
                  <Plus className="h-4 w-4" />
                  {t("loc.g75.createNewIssue")}
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  BREADCRUMB                                                   */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.breadcrumb")}>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">{t("loc.g75.projects")}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">{t("loc.g75.paperclipApp")}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{t("loc.g75.issueList")}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Section>

      {/* ============================================================ */}
      {/*  CARDS                                                        */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.cards")}>
        <SubSection title={t("loc.g75.dashboardAgentRuns")}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {["running", "queued", "succeeded", "failed", "timed_out", "cancelled", "interrupted"].map((status) => (
              <AgentRunCard
                key={status}
                companyId="design-guide"
                run={{
                  id: `design-guide-${status}`, agentId: "design-guide-agent", agentName: "CodexCoder",
                  status, adapterType: "codex_local", invocationSource: "on_demand", triggerDetail: "manual",
                  startedAt: null, finishedAt: null, createdAt: "2026-09-11T12:00:00Z", issueId: "design-guide-task",
                }}
                issue={{ identifier: "PAP-559", get title() { return t("loc.g75.wireframeTitle"); }, status: status === "succeeded" ? "done" : "in_progress" }}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("loc.g75.agentRunsDesc")}</p>
        </SubSection>
        <SubSection title={t("loc.g75.standardCard")}>
          <Card>
            <CardHeader>
              <CardTitle>{t("loc.g75.cardTitle")}</CardTitle>
              <CardDescription>{t("loc.g75.cardDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">{t("loc.g75.cardContent")}</p>
            </CardContent>
            <CardFooter className="gap-2">
              <Button size="sm">{t("loc.g75.action")}</Button>
              <Button variant="outline" size="sm">{t("loc.g75.cancel")}</Button>
            </CardFooter>
          </Card>
        </SubSection>

        <SubSection title={t("loc.g75.metricCards")}>
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard icon={Bot} value={12} label={t("loc.g75.activeAgents")} description={t("loc.g75.thisWeekPlus3")} />
            <MetricCard icon={CircleDot} value={48} label={t("loc.g75.openIssues")} />
            <MetricCard icon={DollarSign} value="$1,234" label={t("loc.g75.monthlyCost")} description={t("loc.g75.underBudget")} />
            <MetricCard icon={Zap} value="99.9%" label={t("loc.g75.uptime")} />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  TABS                                                         */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.tabs")}>
        <SubSection title={t("loc.g75.defaultPillVariant")}>
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">{t("loc.g75.overview")}</TabsTrigger>
              <TabsTrigger value="runs">{t("loc.g75.runs")}</TabsTrigger>
              <TabsTrigger value="config">{t("loc.g75.config")}</TabsTrigger>
              <TabsTrigger value="costs">{t("loc.g75.costs")}</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.overviewTabContent")}</p>
            </TabsContent>
            <TabsContent value="runs">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.runsTabContent")}</p>
            </TabsContent>
            <TabsContent value="config">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.configTabContent")}</p>
            </TabsContent>
            <TabsContent value="costs">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.costsTabContent")}</p>
            </TabsContent>
          </Tabs>
        </SubSection>

        <SubSection title={t("loc.g75.lineVariant")}>
          <Tabs defaultValue="summary">
            <TabsList variant="line">
              <TabsTrigger value="summary">{t("loc.g75.summary")}</TabsTrigger>
              <TabsTrigger value="details">{t("loc.g75.details")}</TabsTrigger>
              <TabsTrigger value="comments">{t("loc.g75.comments")}</TabsTrigger>
            </TabsList>
            <TabsContent value="summary">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.summaryTabContent")}</p>
            </TabsContent>
            <TabsContent value="details">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.detailsContent")}</p>
            </TabsContent>
            <TabsContent value="comments">
              <p className="text-sm text-muted-foreground py-4">{t("loc.g75.commentsContent")}</p>
            </TabsContent>
          </Tabs>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  ENTITY ROWS                                                  */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.entityRows")}>
        <div className="border border-border rounded-md">
          <EntityRow
            leading={
              <>
                <StatusIcon status="in_progress" />
                {/* PAP-411: PriorityIcon hidden behind SHOW_TASK_PRIORITY_UI. */}
                {SHOW_TASK_PRIORITY_UI && <PriorityIcon priority="high" />}
              </>
            }
            identifier="PAP-001"
            title={t("loc.g75.taskImplementAuth")}
            subtitle={t("loc.g75.responsibleAgentAlpha")}
            trailing={<IssueStatusBadge status="in_progress" />}
            onClick={() => {}}
          />
          <EntityRow
            leading={
              <>
                <StatusIcon status="done" />
                {SHOW_TASK_PRIORITY_UI && <PriorityIcon priority="medium" />}
              </>
            }
            identifier="PAP-002"
            title={t("loc.g75.taskSetupCicd")}
            subtitle={t("loc.g75.completed2DaysAgo")}
            trailing={<IssueStatusBadge status="done" />}
            onClick={() => {}}
          />
          <EntityRow
            leading={
              <>
                <StatusIcon status="todo" />
                {SHOW_TASK_PRIORITY_UI && <PriorityIcon priority="low" />}
              </>
            }
            identifier="PAP-003"
            title={t("loc.g75.taskWriteApiDocs")}
            trailing={<IssueStatusBadge status="todo" />}
            onClick={() => {}}
          />
          <EntityRow
            leading={
              <>
                <StatusIcon status="blocked" />
                {SHOW_TASK_PRIORITY_UI && <PriorityIcon priority="critical" />}
              </>
            }
            identifier="PAP-004"
            title={t("loc.g75.taskDeployProd")}
            subtitle={t("loc.g75.blockedByPap001")}
            trailing={<IssueStatusBadge status="blocked" />}
            selected
          />
        </div>
        <SubSection title={t("loc.g75.membershipAction")}>
          <div className="border border-border rounded-md">
            <EntityRow
              title={t("loc.g75.joinedResource")}
              subtitle={t("loc.g75.hoverFocusRow")}
              className="group"
              trailing={
                <MembershipAction
                  state="joined"
                  resourceName={t("loc.g75.joinedResource")}
                  onJoin={() => {}}
                  onLeave={() => {}}
                />
              }
            />
            <EntityRow
              title={t("loc.g75.leftResource")}
              subtitle={t("loc.g75.persistentActionDimmed")}
              className="group text-foreground/55"
              trailing={
                <MembershipAction
                  state="left"
                  resourceName={t("loc.g75.leftResource")}
                  onJoin={() => {}}
                  onLeave={() => {}}
                />
              }
            />
            <EntityRow
              title={t("loc.g75.leavingResource")}
              subtitle={t("loc.g75.disabledWhilePending")}
              className="group text-foreground/55"
              trailing={
                <MembershipAction
                  state="left"
                  pending
                  pendingState="left"
                  resourceName={t("loc.g75.leavingResource")}
                  onJoin={() => {}}
                  onLeave={() => {}}
                />
              }
            />
            <EntityRow
              title={t("loc.g75.joiningResource")}
              subtitle={t("loc.g75.targetStateImmediate")}
              className="group"
              trailing={
                <MembershipAction
                  state="joined"
                  pending
                  pendingState="joined"
                  resourceName={t("loc.g75.joiningResource")}
                  onJoin={() => {}}
                  onLeave={() => {}}
                />
              }
            />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  FILTER BAR                                                   */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.filterBar")}>
        <FilterBar
          filters={filters}
          onRemove={(key) => setFilters((f) => f.filter((x) => x.key !== key))}
          onClear={() => setFilters([])}
        />
        {filters.length === 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setFilters([
                { key: "status", get label() { return t("loc.g75.status"); }, value: t("loc.g75.active") },
                // PAP-411: priority filter demo row suppressed while SHOW_TASK_PRIORITY_UI is off.
                ...(SHOW_TASK_PRIORITY_UI
                  ? [{ key: "priority", get label() { return t("loc.g75.priority"); }, value: t("loc.g75.priorityHigh") } as FilterValue]
                  : []),
              ])
            }
          >
            {t("loc.g75.resetFilters")}
          </Button>
        )}
      </Section>

      {/* ============================================================ */}
      {/*  AVATARS                                                      */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.avatars")}>
        <SubSection title={t("loc.g75.sizes")}>
          <div className="flex items-center gap-3">
            <Avatar size="sm"><AvatarFallback>SM</AvatarFallback></Avatar>
            <Avatar><AvatarFallback>DF</AvatarFallback></Avatar>
            <Avatar size="lg"><AvatarFallback>LG</AvatarFallback></Avatar>
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.group")}>
          <AvatarGroup>
            <Avatar><AvatarFallback>A1</AvatarFallback></Avatar>
            <Avatar><AvatarFallback>A2</AvatarFallback></Avatar>
            <Avatar><AvatarFallback>A3</AvatarFallback></Avatar>
            <AvatarGroupCount>+5</AvatarGroupCount>
          </AvatarGroup>
        </SubSection>
      </Section>

      <Section title={t("loc.g75.appLogos")}>
        <SubSection title={t("loc.g75.officialMarks")}>
          <div className="flex items-center gap-3">
            <AppLogo
              name="Notion"
              logoUrl="/brands/apps/notion.svg"
              darkLogoUrl="/brands/apps/notion-dark.svg"
              size={36}
            />
            <AppLogo name="Jira" logoUrl="/brands/apps/jira.svg" darkLogoUrl="/brands/apps/jira-dark.svg" size={44} />
            <AppLogo name={t("loc.g75.fallback")} logoUrl="/brands/apps/does-not-exist.svg" size={36} />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  IDENTITY                                                     */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.agentPersonas")}>
        {uiRefresh && (
          <SubSection title={t("loc.g75.compact3d")}>
            <div className="flex flex-wrap gap-3">
              {AGENT_PALETTE_IDS.map(palette => (
                <AgentAvatar key={palette} agent={{ appearance: appearanceForPalette(palette) }} size={32} label={palette} />
              ))}
            </div>
          </SubSection>
        )}
        <SubSection title={t("loc.g75.stablePalette")}>
          <div className="flex flex-wrap gap-3">{AGENT_PALETTE_IDS.map(palette => <AgentAvatar key={palette} appearance={appearanceForPalette(palette)} size={48} label={palette} />)}</div>
        </SubSection>
        <SubSection title={t("loc.g75.onboardingLiveCharacter")}>
          <p className="text-sm text-muted-foreground">{t("loc.g75.agentCharacterDesc")} {uiRefresh
            ? t("loc.g75.agentCharacterDescRefresh")
            : t("loc.g75.agentCharacterDescLegacy")} {t("loc.g75.agentCharacterDescStorybook")}</p>
          <div className="flex gap-4"><AgentCharacter muted state="sleepy" motion="still" size={128} /><AgentCharacter size={128} /></div>
        </SubSection>
      </Section>
      <Section title={t("loc.g75.humanIdentity")}>
        <SubSection title={t("loc.g75.sizes")}>
          <div className="flex items-center gap-6">
            <Identity name="Alex Morgan" size="sm" />
            <Identity name="Alex Morgan" />
            <Identity name="Alex Morgan" size="lg" />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.initialsDerivation")}>
          <div className="flex flex-col gap-2">
            <Identity name="Casey Jordan" size="sm" />
            <Identity name="Alpha" size="sm" />
            <Identity name="Quinn Lee" size="sm" />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.customInitials")}>
          <Identity name={t("loc.g75.backendService")} initials="BS" size="sm" />
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  TOOLTIPS                                                     */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.tooltips")}>
        <div className="flex items-center gap-4">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm">{t("loc.g75.hoverMe")}</Button>
            </TooltipTrigger>
            <TooltipContent>{t("loc.g75.thisIsTooltip")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm"><Settings /></Button>
            </TooltipTrigger>
            <TooltipContent>{t("loc.g75.settings")}</TooltipContent>
          </Tooltip>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  DIALOG                                                       */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.dialog")}>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">{t("loc.g75.openDialog")}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("loc.g75.dialogTitle")}</DialogTitle>
              <DialogDescription>
                {t("loc.g75.dialogDesc")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>{t("loc.g75.name")}</Label>
                <Input placeholder={t("loc.g75.enterName")} className="mt-1.5" />
              </div>
              <div>
                <Label>{t("loc.g75.description")}</Label>
                <Textarea placeholder={t("loc.g75.describePlaceholder")} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline">{t("loc.g75.cancel")}</Button>
              <Button>{t("loc.g75.save")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Section>

      {/* ============================================================ */}
      {/*  EMPTY STATE                                                  */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.emptyStateTitle")}>
        <div className="border border-border rounded-md">
          <EmptyState
            icon={Inbox}
            message={t("loc.g75.noItemsMessage")}
            action={t("loc.g75.createItem")}
            onAction={() => {}}
          />
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  PROGRESS BARS                                                */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.progressBarsBudget")}>
        <div className="space-y-3">
          {[
            { get label() { return t("loc.g75.underBudget40"); }, pct: 40, color: "bg-green-400" },
            { get label() { return t("loc.g75.warning75"); }, pct: 75, color: "bg-yellow-400" },
            { get label() { return t("loc.g75.overBudget95"); }, pct: 95, color: "bg-red-400" },
          ].map(({ label, pct, color }) => (
            <div key={label} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="text-xs font-mono">{pct}%</span>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-(--tp-width-background-color) duration-150 ${color}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  LOG VIEWER                                                   */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.logViewer")}>
        <div className="bg-neutral-950 rounded-lg p-3 font-mono text-xs max-h-80 overflow-y-auto">
          <div className="text-foreground">{t("loc.g75.logAgentStarted")}</div>
          <div className="text-foreground">{t("loc.g75.logProcessingTask")}</div>
          <div className="text-yellow-400">{t("loc.g75.logRateLimit")}</div>
          <div className="text-foreground">{t("loc.g75.logTaskCompleted")}</div>
          <div className="text-red-400">{t("loc.g75.logTimeout")}</div>
          <div className="text-blue-300">{t("loc.g75.logRetrying")}</div>
          <div className="text-foreground">{t("loc.g75.logReconnected")}</div>
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-blue-400 animate-pulse" />
              <span className="inline-flex h-full w-full rounded-full bg-blue-500" />
            </span>
            <span className="text-blue-600 dark:text-blue-400">{t("loc.g75.live")}</span>
          </div>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  PROPERTY ROW PATTERN                                         */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.propertyRowPattern")}>
        <div className="border border-border rounded-md p-4 space-y-1 max-w-sm">
          <div className="flex items-center justify-between py-1.5">
            <span className="text-xs text-muted-foreground">{t("loc.g75.status")}</span>
            <StatusBadge status="active" />
          </div>
          {/* PAP-411: priority metadata row hidden behind SHOW_TASK_PRIORITY_UI. */}
          {SHOW_TASK_PRIORITY_UI && (
            <div className="flex items-center justify-between py-1.5">
              <span className="text-xs text-muted-foreground">{t("loc.g75.priority")}</span>
              <PriorityIcon priority="high" />
            </div>
          )}
          <div className="flex items-center justify-between py-1.5">
            <span className="text-xs text-muted-foreground">{t("loc.g75.responsible")}</span>
            <div className="flex items-center gap-1.5">
              <Avatar size="sm"><AvatarFallback>A</AvatarFallback></Avatar>
              <span className="text-xs">{t("loc.g75.agentAlpha")}</span>
            </div>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-xs text-muted-foreground">{t("loc.g75.created")}</span>
            <span className="text-xs">{t("loc.g75.dateJan15")}</span>
          </div>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  NAVIGATION PATTERNS                                          */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.navigationPatterns")}>
        <SubSection title={t("loc.g75.independentMcp")}>
          <p className="text-sm text-muted-foreground">{t("loc.g75.independentMcpDesc")}</p>
          <RemoteMcpDesignExample />
        </SubSection>
        <SubSection title={t("loc.g75.setupWizard")}>
          <p className="text-sm text-muted-foreground">{t("loc.g75.setupWizardDesc")}</p>
          <div className="max-w-sm space-y-6">
            <SetupWizardNavigation inline labels={[t("loc.g75.chooseTrigger"), t("loc.g75.configure"), t("loc.g75.reviewStep")]} step={wizardStep} availableStep={2} onSelect={setWizardStep} />
            <SetupWizardFooter onSaveExit={() => setWizardStep(0)}><Button onClick={() => setWizardStep((wizardStep + 1) % 3)}>{t("loc.g75.continue")}</Button></SetupWizardFooter>
          </div>
        </SubSection>
        <SubSection title={t("loc.g75.agentChatPicker")}>
          <AgentChatPickerExample />
          <SubSection title={t("loc.g75.agentConversationSidebar")}>
            <div className="flex flex-wrap gap-4">
              <div className="h-96 w-60"><AgentConversationSidebar agents={[]} onSelect={() => {}} onBrowse={() => {}} /></div>
              <div className="h-96 w-60"><AgentConversationSidebar agents={[]} loading /></div>
              <div className="h-96 w-60"><AgentConversationSidebar agents={[]} error={new Error(t("loc.g75.unavailable"))} onRetry={() => {}} /></div>
            </div>
          </SubSection>
        </SubSection>
        <SubSection title={t("loc.g75.sidebarNavItems")}>
          <p className="text-sm text-muted-foreground">
            {t("loc.g75.sidebarNavDesc")}
          </p>
          <Card className="block w-60 p-3 space-y-0.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-accent text-accent-foreground">
              <LayoutDashboard className="h-4 w-4" />
              {t("loc.g75.dashboard")}
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground cursor-pointer">
              <CircleDot className="h-4 w-4" />
              {t("loc.g75.issues")}
              <Badge variant="ghost" className="ml-auto bg-primary text-primary-foreground px-1.5">
                12
              </Badge>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground cursor-pointer">
              <Bot className="h-4 w-4" />
              {t("loc.g75.agentLabel")}
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground cursor-pointer">
              <Hexagon className="h-4 w-4" />
              {t("loc.g75.projects")}
            </div>
          </Card>
        </SubSection>

        <SubSection title={t("loc.g75.viewToggle")}>
          <div className="flex items-center border border-border rounded-md w-fit">
            <button className="px-3 py-1.5 text-xs font-medium bg-accent text-foreground rounded-l-md">
              <ListTodo className="h-3.5 w-3.5 inline mr-1" />
              {t("loc.g75.list")}
            </button>
            <button className="px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent/50 rounded-r-md">
              <Target className="h-3.5 w-3.5 inline mr-1" />
              {t("loc.g75.org")}
            </button>
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  GROUPED LIST (Issues pattern)                                */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.groupedListIssues")}>
        <div>
          <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 rounded-t-md">
            <StatusIcon status="in_progress" />
            <span className="text-sm font-medium">{t("loc.g75.statusInProgress")}</span>
            <span className="text-xs text-muted-foreground ml-1">2</span>
          </div>
          <div className="border border-border rounded-b-md">
            {/* PAP-411: leading PriorityIcon hidden behind SHOW_TASK_PRIORITY_UI. */}
            <EntityRow
              leading={SHOW_TASK_PRIORITY_UI ? <PriorityIcon priority="high" /> : undefined}
              identifier="PAP-101"
              title={t("loc.g75.taskBuildHeartbeat")}
              onClick={() => {}}
            />
            <EntityRow
              leading={SHOW_TASK_PRIORITY_UI ? <PriorityIcon priority="medium" /> : undefined}
              identifier="PAP-102"
              title={t("loc.g75.taskAddCostDashboard")}
              onClick={() => {}}
            />
          </div>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  COMMENT THREAD PATTERN                                       */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.commentThreadPattern")}>
        <div className="space-y-3 max-w-2xl">
          <h3 className="text-sm font-semibold">{t("loc.g75.commentsCount2")}</h3>
          <div className="space-y-3">
            <div className="rounded-md border border-border p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-muted-foreground">{t("loc.g75.agentLabel")}</span>
                <span className="text-xs text-muted-foreground">{t("loc.g75.dateJan15")}</span>
              </div>
              <p className="text-sm">{t("loc.g75.commentAgentBody")}</p>
            </div>
            <div className="rounded-md border border-border p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-muted-foreground">{t("loc.g75.humanLabel")}</span>
                <span className="text-xs text-muted-foreground">{t("loc.g75.dateJan16")}</span>
              </div>
              <p className="text-sm">{t("loc.g75.commentHumanBody")}</p>
            </div>
          </div>
          <div className="space-y-2">
            <Textarea placeholder={t("loc.g75.leaveComment")} rows={3} />
            <Button size="sm">{t("loc.g75.commentAction")}</Button>
          </div>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  COST TABLE PATTERN                                           */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.costTablePattern")}>
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-xs">
            <thead className="border-b border-border bg-accent/20">
              <tr>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">{t("loc.g75.model")}</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">{t("loc.g75.tokens")}</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">{t("loc.g75.cost")}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border">
                <td className="px-3 py-2">claude-sonnet-4-20250514</td>
                <td className="px-3 py-2 font-mono">1.2M</td>
                <td className="px-3 py-2 font-mono">$18.00</td>
              </tr>
              <tr className="border-b border-border">
                <td className="px-3 py-2">claude-haiku-4-20250506</td>
                <td className="px-3 py-2 font-mono">500k</td>
                <td className="px-3 py-2 font-mono">$1.25</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-medium">{t("loc.g75.total")}</td>
                <td className="px-3 py-2 font-mono">1.7M</td>
                <td className="px-3 py-2 font-mono font-medium">$19.25</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  SKELETONS                                                    */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.skeletons")}>
        <SubSection title={t("loc.g75.individual")}>
          <div className="space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-8 w-full max-w-sm" />
            <Skeleton className="h-20 w-full" />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.pageSkeletonList")}>
          <div className="border border-border rounded-md p-4">
            <PageSkeleton variant="list" />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.pageSkeletonDetail")}>
          <div className="border border-border rounded-md p-4">
            <PageSkeleton variant="detail" />
          </div>
        </SubSection>
        <SubSection title={t("loc.g75.taskConversationLoading")}>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="relative h-96 overflow-hidden rounded-md border border-border">
              <TaskChatLoadingShell mobile={false} streamlined coordinator={false} />
            </div>
            <div className="coordinator-workspace relative h-96 overflow-hidden rounded-md border border-border">
              <TaskChatLoadingShell mobile streamlined coordinator />
            </div>
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  SEPARATOR                                                    */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.separator")}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("loc.g75.horizontal")}</p>
          <Separator />
          <div className="flex items-center gap-4 h-8">
            <span className="text-sm">{t("loc.g75.left")}</span>
            <Separator orientation="vertical" />
            <span className="text-sm">{t("loc.g75.right")}</span>
          </div>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  ICON REFERENCE                                               */}
      {/* ============================================================ */}
      {/*  TEAM CATALOG                                                 */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.teamCatalog")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.teamCatalogDesc1")}<code className="font-mono text-xs">/teams-catalog</code>{t("loc.g75.teamCatalogDesc2")}
        </p>

        <SubSection title={t("loc.g75.teamRowBrowseList")}>
          <div className="w-(--sz-28rem) rounded-md border border-border">
            <div className="px-3 py-2 text-(length:--text-micro) font-semibold uppercase tracking-wide text-muted-foreground">
              {t("loc.g75.bundled1")}
            </div>
            <TeamRow team={sampleTeam} selected onSelect={() => {}} />
            <div className="px-3 py-2 text-(length:--text-micro) font-semibold uppercase tracking-wide text-muted-foreground">
              {t("loc.g75.optional2")}
            </div>
            <TeamRow team={optionalTeam} selected={false} onSelect={() => {}} />
            <div className="px-3 py-2 text-(length:--text-micro) font-semibold uppercase tracking-wide text-muted-foreground">
              {t("loc.g75.installed2")}
            </div>
            <TeamRow team={sampleTeam} selected={false} onSelect={() => {}} installed={outOfDateInstalledState} />
            <TeamRow team={warnTeam} selected={false} onSelect={() => {}} installed={currentInstalledState} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.teamRowDesc1")}<code className="font-mono">INSTALLED · N</code>{t("loc.g75.teamRowDesc2")}<code className="font-mono">originHash</code>{t("loc.g75.teamRowDesc3")}<code className="font-mono">contentHash</code>{t("loc.g75.teamRowDesc4")}<code className="font-mono">↑</code>{t("loc.g75.teamRowDesc5")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.teamCardOnboardingGrid")}>
          <p className="text-xs text-muted-foreground">
            {t("loc.g75.teamCardDesc1")}<code className="font-mono">ring-2 ring-ring</code>{t("loc.g75.teamCardDesc2")}<code className="font-mono">useInstallTeamCatalogEntry</code>{t("loc.g75.teamCardDesc3")}
          </p>
          <TeamCardShowcase />
        </SubSection>

        <SubSection title="TeamHierarchyPreview">
          <div className="max-w-md">
            <TeamHierarchyPreview team={sampleTeam} />
          </div>
        </SubSection>

        <SubSection title="RequiredSkillsList">
          <div className="max-w-xl">
            <RequiredSkillsList skills={sampleTeam.requiredSkills} />
          </div>
        </SubSection>

        <SubSection title="EnvInputsList">
          <div className="max-w-xl">
            <EnvInputsList inputs={sampleTeam.envInputs} />
          </div>
        </SubSection>

        <SubSection title="ExternalSourcesList">
          <div className="max-w-xl">
            <ExternalSourcesList sources={sampleTeam.sourceRefs} />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.sourcePolicyStep")}>
          <div className="max-w-xl rounded-md border border-border p-4">
            <StepSourcePolicy
              team={warnTeam}
              allowExternalSources={allowExternal}
              allowUnpinnedOptionalSources={allowUnpinned}
              allowLocalPathSources={allowLocalPath}
              onChange={(key, value) => {
                if (key === "external") setAllowExternal(value);
                if (key === "unpinned") setAllowUnpinned(value);
                if (key === "localPath") setAllowLocalPath(value);
              }}
            />
          </div>
        </SubSection>

        <SubSection title={t("loc.g75.skillPlanStep")}>
          <div className="max-w-xl rounded-md border border-border p-4">
            <StepSkillPlan team={sampleTeam} preparations={sampleSkillPreparations} />
          </div>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      <Section title={t("loc.g75.commonIcons")}>
        <div className="grid grid-cols-4 md:grid-cols-6 gap-4">
          {[
            ["Inbox", Inbox],
            ["ListTodo", ListTodo],
            ["CircleDot", CircleDot],
            ["Hexagon", Hexagon],
            ["Target", Target],
            ["LayoutDashboard", LayoutDashboard],
            ["Bot", Bot],
            ["DollarSign", DollarSign],
            ["History", History],
            ["Search", Search],
            ["Plus", Plus],
            ["Trash2", Trash2],
            ["Settings", Settings],
            ["User", User],
            ["Mail", Mail],
            ["Upload", Upload],
            ["Zap", Zap],
          ].map(([name, Icon]) => {
            const LucideIcon = Icon as React.FC<{ className?: string }>;
            return (
              <div key={name as string} className="flex flex-col items-center gap-1.5 p-2">
                <LucideIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-(length:--text-nano) text-muted-foreground font-mono">{name as string}</span>
              </div>
            );
          })}
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  KEYBOARD SHORTCUTS                                           */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.keyboardShortcuts")}>
        <div className="border border-border rounded-md divide-y divide-border text-sm">
          {[
            ["Cmd+K / Ctrl+K", t("loc.g75.shortcutOpenCommandPalette")],
            ["C", t("loc.g75.shortcutNewIssue")],
            ["[", t("loc.g75.shortcutToggleSidebar")],
            ["]", t("loc.g75.shortcutToggleProperties")],

            ["Enter / Shift+Enter", t("loc.g75.shortcutSubmitMessage")],
          ].map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between px-4 py-2">
              <span className="text-muted-foreground">{desc}</span>
              <kbd className="px-2 py-0.5 text-xs font-mono bg-muted rounded border border-border">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </Section>

      <Section title={t("loc.g75.issueOutputSurface")}>
        <SubSection title={t("loc.g75.multipleOutputs")}>
          <IssueOutputSection workProducts={DESIGN_GUIDE_OUTPUTS} />
        </SubSection>
        <SubSection title={t("loc.g75.degradedOutput")}>
          <IssueOutputSection workProducts={DESIGN_GUIDE_DEGRADED_OUTPUTS} />
        </SubSection>
        <SubSection title={t("loc.g75.emptyStateLower")}>
          <p className="text-xs text-muted-foreground">
            {t("loc.g75.outputEmptyDesc")}
          </p>
        </SubSection>
      </Section>

      {/* ============================================================ */}
      {/*  TOOLS & ACCESS (PAP-10389)                                   */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.toolsAccess")}>
        <SubSection title={t("loc.g75.enforcementBannerDefault")}>
          <div className="space-y-3">
            <EnforcementBanner companyId="" forceVariant="default" recentDenialCount={0} />
            <EnforcementBanner companyId="" forceVariant="denied-detected" recentDenialCount={3} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.enforcementBannerDesc1")}<code>denied-detected</code>{t("loc.g75.enforcementBannerDesc2")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.enforcementBannerTones")}>
          <div className="space-y-3">
            <EnforcementBanner
              tone="info"
              title={t("loc.g75.bannerEffectiveTitle")}
              body={t("loc.g75.bannerEffectiveBody")}
            />
            <EnforcementBanner
              tone="warning"
              title={t("loc.g75.bannerLocalStdioTitle")}
              body={t("loc.g75.bannerLocalStdioBody")}
            />
            <EnforcementBanner
              tone="error"
              title={t("loc.g75.bannerRuntimeFailedTitle")}
              body={t("loc.g75.bannerRuntimeFailedBody")}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.enforcementBannerCopyDesc1")}<code>title</code>/<code>body</code>{t("loc.g75.enforcementBannerCopyDesc2")}<code>icon</code>{t("loc.g75.enforcementBannerCopyDesc3")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.actionApprovalPendingStale")}>
          <div className="grid gap-4 lg:grid-cols-2">
            <ActionCard
              toolName="slack.post_message"
              risk="medium"
              isWrite
              binding={{
                application: "Slack",
                manifestVersion: "2.4.1",
                connection: "https://slack.com/api · acme-workspace",
                catalogSha256: "sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
                payloadSha256: "sha256:2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae",
              }}
              input={{ channel: "#launch", get text() { return t("loc.g75.deployV2Live"); }, unfurl_links: false }}
              reason={t("loc.g75.actionApprovalReason")}
              policyNumber={7}
              expiresInLabel={t("loc.g75.expiresIn23h51m")}
            />
            <ActionCard
              variant="stale"
              toolName="slack.post_message"
              risk="medium"
              isWrite
              binding={{
                application: "Slack",
                manifestVersion: "2.4.1",
                connection: "https://slack.com/api · acme-workspace",
                catalogSha256: "sha256:7d793037a0760186574b0282f2f435e7a4b1b2b0b822cd15d6c15b0f00a0e3f1",
                previousCatalogSha256: "sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
                payloadSha256: "sha256:2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae",
              }}
              input={{ channel: "#launch", get text() { return t("loc.g75.deployV2Live"); }, unfurl_links: false }}
              reason={t("loc.g75.actionApprovalReason")}
              policyNumber={7}
              expiresInLabel={t("loc.g75.expiresIn18h02m")}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.actionApprovalDesc1")}<code>stale</code>{t("loc.g75.actionApprovalDesc2")}<code>Approve</code>{t("loc.g75.actionApprovalDesc3")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.actionApprovalMobile")}>
          <div className="w-(--sz-390px) max-w-full rounded-xl border border-border bg-background p-3">
            <ActionCardMobile
              toolName="slack.post_message"
              risk="medium"
              isWrite
              binding={{
                application: "Slack",
                manifestVersion: "2.4.1",
                connection: "https://slack.com/api · acme-workspace",
                catalogSha256: "sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
                payloadSha256: "sha256:2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae",
              }}
              input={{ channel: "#launch", get text() { return t("loc.g75.deployV2Live"); } }}
              reason={t("loc.g75.actionApprovalReason")}
              policyNumber={7}
              expiresInLabel={t("loc.g75.expiresIn23h51m")}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.actionApprovalMobileDesc")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.bindingsTableTitle")}>
          <BindingsTable
            rows={[
              { get label() { return t("loc.g75.application"); }, value: "Slack · manifest v2.4.1" },
              { get label() { return t("loc.g75.connection"); }, value: "https://slack.com/api · acme-workspace", mono: true },
              { get label() { return t("loc.g75.catalog"); }, value: "sha256:9f86d081…f00a08", mono: true },
              { get label() { return t("loc.g75.payload"); }, value: "sha256:2c26b46b…66e7ae", mono: true },
            ]}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.bindingsTableDesc1")}<code>ActionCard</code>{t("loc.g75.bindingsTableDesc2")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.toolAccessStatusKeys")}>
          <div className="flex flex-wrap items-center gap-2">
            {[
              "allowed", "denied", "block", "require-approval", "redacted", "rate-limit",
              "deferred", "hidden", "quarantined", "healthy", "degraded", "runtime-error", "unchecked",
            ].map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("loc.g75.toolAccessStatusDesc1")}<code>StatusBadge</code>{t("loc.g75.toolAccessStatusDesc2")}<code>lib/status-colors</code>{t("loc.g75.toolAccessStatusDesc3")}
          </p>
        </SubSection>

        <SubSection title={t("loc.g75.emptyStateCanonical")}>
          <EmptyState
            icon={Inbox}
            message={t("loc.g75.noConnectionsYet")}
            description={t("loc.g75.noConnectionsDesc")}
            action={t("loc.g75.newConnection")}
            onAction={() => {}}
          />
        </SubSection>
      </Section>

      <Section title={t("loc.g75.githubSkillSources")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.githubSkillSourcesDesc")}</p>
        <SkillSourceTreeShowcase />
        <SkillBinaryFile file={{ skillId: "example", path: "assets/example.bin", kind: "asset", content: "AAECAw==", encoding: "base64", language: null, markdown: false, editable: false }} />
      </Section>

      <Section title={t("loc.g75.sourceRepositories")}>
        <SubSection title={t("loc.g75.emptyAndDisconnected")}>
          <RepositoryEditor selected={[]} onChange={() => {}} state="disconnected" onConnect={() => {}} onRetry={() => {}} />
        </SubSection>
        <SubSection title={t("loc.g75.selectedAndSearchable")}>
          <RepositoryEditor selected={[{ id: "1", fullName: "paperclipai/paperclip", url: "https://github.com/paperclipai/paperclip", connections: [t("loc.g75.yourGithub")] }]}
            available={[{ id: "2", fullName: "paperclipai/docs", url: "https://github.com/paperclipai/docs", connections: [t("loc.g75.companyGithub")] }]}
            onChange={() => {}} onConnect={() => {}} onRetry={() => {}} />
        </SubSection>
        <p className="text-sm text-muted-foreground">{t("loc.g75.sourceReposDesc")}</p>
      </Section>

      <Section title={t("loc.g75.envVarEditor")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.envVarEditorDesc1")}<span className="font-mono">Product/Environment Variables Editor</span>{t("loc.g75.envVarEditorDesc2")}
        </p>
        <EnvironmentVariablesEditorShowcase />
      </Section>

      <Section title={t("loc.g75.tasksCreatedFromTask")}>
        <SubSection title={t("loc.g75.subtasksIndependent")}>
          <div className="max-w-xl">
            <TaskDetailTasksPanel
              subtasks={[DESIGN_GUIDE_TASK]}
              createdTasks={[
                { ...DESIGN_GUIDE_TASK, projectId: "design-board", project: { id: "design-board", get name() { return t("loc.g75.webApp"); } } as Issue["project"] },
                { ...DESIGN_GUIDE_TASK, id: "design-followup", identifier: "PAP-428", get title() { return t("loc.g75.writeReleaseNotes"); }, status: "todo", projectId: null },
              ]}
              projects={[]}
            />
          </div>
        </SubSection>
        <SubSection title={t("loc.g75.emptyLoadingFailed")}>
          <TaskDetailTasksPanel subtasks={[]} createdTasks={[]} projects={[]} />
          <TaskDetailTasksPanel subtasks={[]} createdTasks={[]} projects={[]} isLoading />
          <TaskDetailTasksPanel subtasks={[]} createdTasks={[]} projects={[]} hasError onRetry={() => {}} />
        </SubSection>
      </Section>

      <Section title={t("loc.g75.dispositionRecoveryNotice")}>
        <SubSection title={t("loc.g75.needsAttentionDetails")}>
          <DispositionRecoveryNotice snapshot={{ kind: "disposition_repair_escalated", actionId: "design-recovery", attemptCount: 2, maxAttempts: 2, reason: "unchanged_source_state_exhausted", assigneeAgentId: null }} defaultExpanded />
        </SubSection>
        <p className="text-sm text-muted-foreground">{t("loc.g75.dispositionDesc")}</p>
      </Section>

      <Section title={t("loc.g75.pendingTaskInput")}>
        <p className="mb-3 text-sm text-muted-foreground">{t("loc.g75.pendingTaskInputDesc")}</p>
        <TaskPendingInputExample />
      </Section>

      <Section title={t("loc.g75.executionRecovery")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.executionRecoveryDesc1")}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.executionRecoveryDesc2")}
        </p>
      </Section>

      <Section title={t("loc.g75.cloudSignInUnavailable")}>
        <CloudSignIn cloud={{ managed: true, managedBy: "paperclip-cloud", cloudBaseUrl: null, stackSlug: null }} returnTo="/" />
      </Section>

      <Section title={t("loc.g75.savedProviderApiKeys")}>
        <SavedProviderKeySelect options={[{ id: "example", get label() { return t("loc.g75.claudeApiKeyYourKey"); }, binding: { type: "user_secret_ref", key: "ANTHROPIC_API_KEY", version: "latest" } }]} value="example" onChange={() => {}} loading={false} error={false} />
        <SavedProviderKeySelect options={[]} value="" onChange={() => {}} loading error={false} />
        <SavedProviderKeySelect options={[]} value="" onChange={() => {}} loading={false} error />
      </Section>

      <Section title={t("loc.g75.voiceConversations")}>
        <div className="flex flex-col gap-6">
          <VoiceControls state="working" agentName={t("loc.g75.companyPhoneAgent")} onStart={() => {}} onMute={() => {}} onEnd={() => {}} onResumeAudio={() => {}} />
          <VoiceControls state="failed" agentName={t("loc.g75.companyPhoneAgent")} error={t("loc.g75.micDeniedError")} onStart={() => {}} onMute={() => {}} onEnd={() => {}} onResumeAudio={() => {}} />
          <VoiceTranscript agentName={t("loc.g75.companyPhoneAgent")} entries={[
            { id: "ack", source: "agent", get text() { return t("loc.g75.voiceChecking"); }, final: true },
            { id: "followup", source: "user", get text() { return t("loc.g75.voiceIncludeAddress"); }, final: true },
          ]} />
        </div>
      </Section>

      <Section title={t("loc.g75.spekoProviderSetup")}>
        <SpekoPhoneCallbackForm onSave={() => {}} />
        <SpekoCallHistoryView onRetry={() => {}} />
        <div className="divide-y divide-border border-y border-border">
          <SpekoCallActivityItem presentation="activity" entry={{session: {id: "demo-call", companyId: "demo", endpointId: "demo", issueId: "demo-task", assignedAgentId: "demo-agent", state: "ended", mode: "browser", generation: 1, callerAuthority: "member", replyCursor: 0, createdAt: "2026-10-07T17:00:00Z", expiresAt: "2026-10-07T17:10:00Z", endedAt: "2026-10-07T17:02:00Z", errorCode: null}, report: {status: "pending", costMicroUsd: null, durationSeconds: null, updatedAt: null, transcript: []}}} />
          <SpekoUnapprovedCallActivityItem presentation="activity" call={{id: "demo-missed", state: "expired", createdAt: "2026-10-07T17:00:00Z", updatedAt: "2026-10-07T17:02:00Z"}} />
        </div>
        <SpekoPhoneLineForm onRefresh={() => {}} onSave={() => {}} />
        <SpekoIncomingCallCard call={{id: "demo", state: "awaiting_approval", approvalCode: "123456", createdAt: "2026-10-07T17:00:00Z", expiresAt: "2026-10-07T17:02:00Z", sessionId: null}} onDecide={() => {}} />
        <SpekoProviderSetup agentName={t("loc.g75.companyPhoneAgent")} callbackUrl="https://paperclip.example/api/voice-webhooks/example/tools" credentials={{}} onChange={() => {}} onConnect={() => {}} />
      </Section>

      <Section title={t("loc.g75.externalAgentInvitation")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.externalAgentDesc")}</p>
        <ExternalAgentPresetPicker onSelect={() => {}} />
        <DotConnectionChecks state={{ phase: "testing" }} />
        <ExternalAgentPresetPicker museEnabled onSelect={() => {}} />
        <MuseConnectionChecks state={{ paired: true, receiverDetected: true, backgroundReplyVerified: false, ready: false }} />
        <MuseConnectionChecks state={{ paired: true, receiverDetected: true, backgroundReplyVerified: true, ready: false, problem: "agent_unavailable" }} />
        <MuseConnectionChecks state={{ paired: true, receiverDetected: true, backgroundReplyVerified: true, ready: true }} />
        <MuseConnectionDetails connection={{ enabled: false, publicOrigin: null, agentStatus: "idle", agentLifecycleState: "ready", canConfigureConnection: true, binding: null, usage: null, cost: null }} onTest={() => {}} onRepair={() => {}} onPause={() => {}} onDisconnect={() => {}} onRefresh={() => {}} onAttest={() => {}} />
        <Dialog><DialogTrigger asChild><Button variant="outline">{t("loc.g75.previewInvitationModal")}</Button></DialogTrigger>
          <AnimatedDialogContent><div className="space-y-4 p-6"><DialogTitle>{t("loc.g75.inviteExternalAgent")}</DialogTitle><DialogDescription>{t("loc.g75.chooseExistingAgent")}</DialogDescription><ExternalAgentPresetPicker onSelect={() => {}} /></div></AnimatedDialogContent>
        </Dialog>
      </Section>

      <Section title={t("loc.g75.browserSetupPrompt")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.browserSetupPromptDesc1")}</p>
        <SetupPrompt prompt={t("loc.g75.setupPromptExample1")} />
        <p className="text-sm text-muted-foreground">{t("loc.g75.browserSetupPromptDesc2")}</p>
        <SetupPrompt prompt={t("loc.g75.setupPromptExample2")} label={t("loc.g75.copySetupPrompt")} title={t("loc.g75.connectYourDot")} agent={{ name: "Dot", src: "/brands/adapters/openai-dot.svg" }} />
      </Section>

      <Section title={t("loc.g75.connectionIntent")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.connectionIntentDesc")}
        </p>
        <div className="grid gap-4 xl:grid-cols-3">
          <IssueThreadInteractionCard
            interaction={pendingConnectionIntentInteraction}
            currentUserId={issueThreadInteractionFixtureMeta.currentUserId}
          />
          <IssueThreadInteractionCard
            interaction={retryConnectionIntentInteraction}
            currentUserId={issueThreadInteractionFixtureMeta.currentUserId}
          />
          <IssueThreadInteractionCard
            interaction={connectedConnectionIntentInteraction}
            currentUserId={issueThreadInteractionFixtureMeta.currentUserId}
          />
        </div>
      </Section>

      <Section title={t("loc.g75.agentmailApiKey")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.agentmailDesc1")}</p>
        <p className="text-sm text-muted-foreground">{t("loc.g75.agentmailDesc2")}</p>
        <div className="max-w-md">
          <AgentMailApiKeyField value={agentmailDemoKey} onChange={setAgentmailDemoKey} />
        </div>
      </Section>

      <Section title={t("loc.g75.resizablePanels")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.resizableDesc1")}<span className="font-mono">react-resizable-panels</span>{t("loc.g75.resizableDesc2")}<span className="font-mono">minSize="240px"</span>{t("loc.g75.resizableDesc3")}
        </p>
        <div className="h-48 max-w-2xl overflow-hidden rounded-md border border-border">
          <ResizablePanelGroup>
            <ResizablePanel id="a" minSize="120px" className="bg-muted/30">
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                {t("loc.g75.panelA")}
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="b" minSize="120px" collapsible collapsedSize="40px" className="bg-muted/10">
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                {t("loc.g75.panelBCollapsible")}
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="c" minSize="120px" className="bg-muted/30">
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                {t("loc.g75.panelC")}
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </Section>

      {/* ============================================================ */}
      {/*  INLINE BANNER + BUILT-IN AGENTS                              */}
      {/* ============================================================ */}
      <Section title={t("loc.g75.webhookUrlWarnings")}>
        <div className="space-y-3">
          {["http://localhost:3100", "https://paperclip.internal", "https://paperclip.example-tailnet.ts.net", "http://paperclip.example.com", "not-a-url"].map((url) => <WebhookUrlWarning key={url} url={url} />)}
        </div>
      </Section>

      <Section title={t("loc.g75.inlineBanner")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.inlineBannerDesc1")}<span className="font-mono">brandBanner</span>{t("loc.g75.inlineBannerDesc2")}<span className="font-mono">info</span>{t("loc.g75.inlineBannerDesc3")}<span className="font-mono">warning</span>{t("loc.g75.inlineBannerDesc4")}<span className="font-mono">bg-yellow-*</span>/<span className="font-mono">bg-blue-*</span>{t("loc.g75.inlineBannerDesc5")}
        </p>
        <div className="space-y-3">
          <InlineBanner
            tone="info"
            title={t("loc.g75.builtInAgent")}
            actions={<Button variant="outline" size="sm">{t("loc.g75.resetToDefaults")}</Button>}
          >
            {t("loc.g75.inlineBannerBuiltInBody1")}<strong>Briefs</strong>{t("loc.g75.inlineBannerBuiltInBody2")}
          </InlineBanner>
          <InlineBanner
            tone="warning"
            title={t("loc.g75.briefsPausedTitle")}
            actions={
              <>
                <Button variant="ghost" size="sm">{t("loc.g75.viewAgent")}</Button>
                <Button size="sm">{t("loc.g75.resumeAgent")}</Button>
              </>
            }
          >
            {t("loc.g75.briefsPausedBody")}
          </InlineBanner>
          <InlineBanner
            tone="danger"
            title={t("loc.g75.summaryFailedTitle")}
            actions={<Button size="sm">{t("loc.g75.retry")}</Button>}
          >
            {t("loc.g75.summaryFailedBody")}
          </InlineBanner>
          <InlineBanner tone="info" compact>
            {t("loc.g75.compactVariantDesc")}
          </InlineBanner>
          <RecoveredRetryDisclosure count={1} expanded={false} onToggle={() => {}} />
          <RecoveredAttemptNotice winnerRunId="8f4a21c9-0000-0000-0000-000000000000" agentRouteId="codie" />
        </div>
      </Section>

      <Section title={t("loc.g75.textAttachmentTabs")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.textAttachmentDesc")}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <TextAttachmentPreview title="README.md" text={t("loc.g75.sampleMarkdownText")} markdown downloadUrl="data:text/markdown,%23%20Project%20notes" />
          <TextAttachmentPreview title="notes.txt" text={t("loc.g75.plainTextSample")} markdown={false} downloadUrl="data:text/plain,Plain%20text" />
        </div>
      </Section>

      <Section title={t("loc.g75.connectionRecovery")}>
        <SubSection title={t("loc.g75.waitingForServer")}>
          <CloudAccessError temporary retrying={false} onRetry={() => undefined} />
        </SubSection>
        <SubSection title={t("loc.g75.checkingConnection")}>
          <CloudAccessError temporary retrying onRetry={() => undefined} />
        </SubSection>
        <SubSection title={t("loc.g75.accessCheckFailed")}>
          <CloudAccessError temporary={false} retrying={false} onRetry={() => undefined} />
        </SubSection>
      </Section>

      <Section title={t("loc.g75.browserSessionFooter")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.browserSessionFooterDesc")}</p>
        {(["running", "idle", "closing-soon", "closed"] as const).map((state) => (
          <SubSection key={state} title={state === "closing-soon" ? t("loc.g75.closingSoon") : state}>
            <TaskBrowserFooter
              browser={{
                id: "design-browser", sessionId: "design-session", issueId: "design-task",
                status: state === "closing-soon" ? "idle" : state,
                runStatus: "completed", progress: null, error: null, costCents: 15,
                idleDeadline: new Date(state === "closing-soon" ? 282000 : 600000).toISOString(),
                expiresAt: null, createdAt: new Date(0).toISOString(),
              } satisfies TaskBrowser}
              now={0}
              onControl={() => {}}
              onReconnect={() => {}}
              onResize={() => {}}
            />
          </SubSection>
        ))}
      </Section>

      <Section title={t("loc.g75.browserActivityFeed")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.browserActivityFeedDesc")}</p>
        {(["starting", "running", "idle", "closed", "failed"] as const).map((status) => (
          <SubSection key={status} title={status}>
            <TaskBrowserActivity browser={{
              id: `design-${status}`, sessionId: `design-${status}`, issueId: "design-task", status,
              runStatus: "completed", progress: null, error: null, costCents: 0,
              idleDeadline: null, expiresAt: null, createdAt: new Date(0).toISOString(),
            }} onOpen={() => {}} />
          </SubSection>
        ))}
      </Section>

      <Section title={t("loc.g75.mediaArtifacts")}>
        <p className="text-sm text-muted-foreground">{t("loc.g75.mediaArtifactsDesc")}</p>
        <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          <MediaArtifactCard id="design-image" title={t("loc.g75.launchArtwork")} contentPath="/announcement-preview.svg" contentType="image/svg+xml" originalFilename="launch.svg" detail={t("loc.g75.imageDetail")} />
          <MediaArtifactCard id="design-video" title={t("loc.g75.videoPreviewUnavailable")} contentPath="" contentType="video/mp4" originalFilename="preview.mp4" detail={t("loc.g75.videoDetail")} />
        </div>
      </Section>

      <Section title={t("loc.g75.aiConnections")}>
        <AiConnectionDesignExamples />
      </Section>

      <Section title={t("loc.g75.unifiedLabelsAsana")}>
        <UnifiedLabelsDesignShowcase />
      </Section>

      <Section title={t("loc.g75.builtInLifecycleChips")}>
        <p className="text-sm text-muted-foreground">
          {t("loc.g75.lifecycleChipsDesc1")}<span className="font-mono">needs_setup</span> / <span className="font-mono">pending_approval</span>{t("loc.g75.lifecycleChipsDesc3")}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <BuiltInLifecycleChip status="needs_setup" />
          <BuiltInLifecycleChip status="pending_approval" />
          <BuiltInLifecycleChip status="needs_setup" compact />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          <span className="font-mono">&lt;BuiltInAgentGate agentKey&gt;</span>{t("loc.g75.builtInGateComposes")}<span className="font-mono">PageSkeleton</span> + <span className="font-mono">EmptyState</span>{" "}
          + <span className="font-mono">InlineBanner</span>{t("loc.g75.builtInGateRenders")}
        </p>
      </Section>
    </div>
  );
}

function SkillSourceTreeShowcase() {
  const candidates = [
    { path: ".agents/review/SKILL.md", get name() { return t("loc.g75.skillReview"); }, description: t("loc.g75.skillReviewDesc"), error: null, inspection: { requirements: null, references: [], warnings: [], files: [
      { path: "SKILL.md", kind: "skill", sizeBytes: 120, encoding: "utf8" as const, executable: false },
      { path: "scripts/check.sh", kind: "script", sizeBytes: 45, encoding: "utf8" as const, executable: true },
    ] } },
    { path: ".agents/review/nested/SKILL.md", get name() { return t("loc.g75.nestedSkill"); }, description: t("loc.g75.nestedSkillDesc"), error: null, get note() { return t("loc.g75.newSkill"); } },
    { path: "broken/SKILL.md", get name() { return t("loc.g75.needsAttention"); }, description: null, get error() { return t("loc.g75.missingDescription"); } },
  ];
  const [selected, setSelected] = useState(new Set(candidates.map(skill => skill.path)));
  const [excluded, setExcluded] = useState<string[]>([]);
  return <SkillSourceTree candidates={candidates} selected={selected} excludedFolders={excluded} onChange={(paths, folders) => { setSelected(paths); setExcluded(folders); }} />;
}

function UnifiedLabelsDesignShowcase() {
  const [swatch, setSwatch] = useState<AsanaLabelSwatchId>("emerald");
  const sampleCatalog: IssueLabel[] = [
    { id: "dg-bug", companyId: "dg", get name() { return t("loc.g75.bugLabel"); }, labelKey: "bug", labelValue: null, color: "coral", createdAt: new Date(0), updatedAt: new Date(0) },
    { id: "dg-review", companyId: "dg", get name() { return t("loc.g75.needsReviewLabel"); }, labelKey: "needs-review", labelValue: null, color: "amber", createdAt: new Date(0), updatedAt: new Date(0) },
    { id: "dg-stage", companyId: "dg", name: "stage=verified", labelKey: "stage", labelValue: "verified", color: swatch, createdAt: new Date(0), updatedAt: new Date(0) },
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t("loc.g75.unifiedLabelsDesc1")}<span className="font-mono">issues.kv_labels</span>{t("loc.g75.unifiedLabelsDesc2")}<span className="font-mono">key=value</span>{t("loc.g75.unifiedLabelsDesc3")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <UnifiedLabelPill labelKey="bug" value="" catalog={sampleCatalog} />
        <UnifiedLabelPill labelKey="needs-review" value="" catalog={sampleCatalog} />
        <UnifiedLabelPill labelKey="smoke-tested" value="" catalog={sampleCatalog} />
        <UnifiedLabelPill labelKey="stage" value="verified" catalog={sampleCatalog} />
        <UnifiedLabelPill labelKey="worker" value="codex-2" catalog={sampleCatalog} />
        <UnifiedLabelPill labelKey="paperclip.source" value="sentry" catalog={sampleCatalog} />
        <UnifiedLabelPill labelKey="stage" value="verified" catalog={sampleCatalog} size="compact" />
      </div>
      <div className="max-w-xs rounded-md border border-border bg-popover p-3">
        <AsanaLabelSwatchPicker value={swatch} onChange={setSwatch} targetLabel="stage=verified" scopeHint={t("loc.g75.optionColor")} />
      </div>
    </div>
  );
}
