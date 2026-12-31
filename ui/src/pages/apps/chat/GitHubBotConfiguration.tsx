import { copyTextToClipboard } from "@/lib/clipboard";
import { t } from "@/i18n";
import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import {
  DEFAULT_GITHUB_REVIEW_CHECK_NAME,
  GITHUB_REVIEW_EVENTS,
  resolveGitHubReviewCheckName,
  type GitHubChatConfiguration,
  type GitHubReviewPolicy,
  type GitHubAllowedPerson,
} from "@paperclipai/shared";
import { accessApi } from "@/api/access";
import { queryKeys } from "@/lib/queryKeys";
import { GitHubSponsorSelect } from "./GitHubSponsorSelect";
import { chatEndpointsApi } from "@/api/chatEndpoints";
import { githubChatApi } from "@/api/githubChat";
import { useOptionalCompany } from "@/context/CompanyContext";
import { Button } from "@/components/ui/button";
import {
  AtSign,
  Check,
  Copy,
  HelpCircle,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GitHubSettingsDisclosure } from "./GitHubSettingsDisclosure";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LazyMarkdownEditor as MarkdownEditor } from "@/components/LazyMarkdownEditor";
import { Label } from "@/components/ui/label";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { Link } from "@/lib/router";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { describeError } from "@/api/errors";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";

export const githubSelectClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const eventLabels = {
  opened: "新しいプルリクエスト",
  synchronize: "コミットの更新",
  reopened: "再開",
  ready_for_review: "レビュー準備完了",
  mention: "メンション",
  comment: "フォローアップコメント",
};
function GitHubHelp({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${label} について`}
          className="inline-flex shrink-0 items-center text-muted-foreground hover:text-foreground"
          onClick={() => setOpen(true)}
        >
          <HelpCircle className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className={cn("max-w-xs", ANALYTICS_MASK_CLASS)}>{children}</TooltipContent>
    </Tooltip>
  );
}

export function GitHubToggle({
  label,
  description,
  help,
  checked,
  onChange,
  ariaLabel,
  disabled,
}: {
  label: string;
  description?: string;
  help?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="break-words text-sm font-medium">{label}</p>
          {help && <GitHubHelp label={label}>{help}</GitHubHelp>}
        </div>
        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <ToggleSwitch
        aria-label={ariaLabel ?? label}
        disabled={disabled}
        checked={checked}
        onCheckedChange={onChange}
      />
    </div>
  );
}
/** Keep separators while typing; the saved policy still contains normalized lists. */
function GitHubListInput({
  id,
  values,
  separator = "\n",
  onChange,
}: {
  id: string;
  values: string[];
  separator?: "\n" | ",";
  onChange: (values: string[]) => void;
}) {
  const joiner = separator === "," ? ", " : "\n";
  const [text, setText] = useState(values.join(joiner));
  const parse = (value: string) =>
    value
      .split(separator)
      .map((item) => item.trim())
      .filter(Boolean);
  useEffect(() => {
    setText((current) =>
      JSON.stringify(parse(current)) === JSON.stringify(values)
        ? current
        : values.join(joiner),
    );
  }, [values, separator]);
  const props = {
    id,
    value: text,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      setText(event.target.value);
      onChange(parse(event.target.value));
    },
  };
  return separator === "\n" ? <Textarea {...props} /> : <Input {...props} />;
}

function GitHubPassingScore({
  value,
  onChange,
  onValidityChange,
  text: controlledText,
  onTextChange,
  checkName,
}: {
  text?: string;
  onTextChange?: (text: string) => void;
  value: GitHubReviewPolicy["ratingThreshold"];
  onChange: (value: GitHubReviewPolicy["ratingThreshold"]) => void;
  onValidityChange?: (valid: boolean) => void;
  checkName?: string;
}) {
  const id = useId();
  const effectiveCheckName = resolveGitHubReviewCheckName(checkName);
  const [localText, setLocalText] = useState(String(value ?? 5));
  const text = controlledText ?? localText;
  const setText = onTextChange ?? setLocalText;
  const number = Number(text);
  const valid = value === null || (text.trim() !== "" && Number.isInteger(number) && number >= 1 && number <= 5);
  useEffect(() => setLocalText(String(value ?? 5)), [value]);
  useEffect(() => { onValidityChange?.(valid); }, [valid, onValidityChange]);
  return (
    <div className="space-y-3 py-3">
      <Label htmlFor={id}>合格スコア</Label>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Input id={id} type="number" min={1} max={5} step={1} required
            className="w-20" value={text} disabled={value === null}
            aria-invalid={!valid} aria-describedby={`${id}-help${valid ? "" : ` ${id}-error`}`}
            onChange={(event) => {
              const next = event.target.value;
              setText(next);
              const score = Number(next);
              if (next.trim() && Number.isInteger(score) && score >= 1 && score <= 5)
                onChange(score as 1 | 2 | 3 | 4 | 5);
            }} />
          <span className="text-sm text-muted-foreground">/ 5 点</span>
        </div>
        <Label className="flex items-center gap-2 text-sm font-normal">
          <Checkbox aria-label="レポートのみ" checked={value === null}
            onCheckedChange={(checked) => { setText("5"); onChange(checked === true ? null : 5); }} />
          レポートのみ
        </Label>
      </div>
      {!valid && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">1 〜 5 の整数を入力してください。</p>}
      <p id={`${id}-help`} className="text-xs text-muted-foreground">
        {value === null
          ? "スコア要件なしで中立 (neutral) チェックを公開します。GitHub では中立チェックでもマージを許可できます。"
          : "最新コミットの完全なレビューがこのスコアを満たすと、Paperclip はチェックを合格にします。それ未満のスコアは失敗になります。これは PR を承認 (Approve) するものではありません。"}
      </p>
      <p className="text-xs text-muted-foreground">
        マージをブロックするには、GitHub のブランチ保護ルールでこの App の <strong>{effectiveCheckName}</strong> チェックを必須にしてください。{" "}
        <a className="underline hover:text-foreground"
          href="https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository"
          target="_blank" rel="noreferrer">GitHub で設定</a>
      </p>
    </div>
  );
}

export function GitHubPolicyEditor({
  policy,
  onChange,
  accessHref,
  onValidityChange,
  scoreText,
  onScoreTextChange,
  rememberedAutomaticMode,
  readOnly = false,
}: {
  accessHref?: string;
  readOnly?: boolean;
  scoreText?: string;
  onScoreTextChange?: (text: string) => void;
  rememberedAutomaticMode?: "linked_authors" | "allowed_authors";
  policy: GitHubReviewPolicy;
  onChange: (policy: GitHubReviewPolicy) => void;
  onValidityChange?: (valid: boolean) => void;
}) {
  const id = useId();
  const automaticMode = useRef<"linked_authors" | "allowed_authors">(
    "linked_authors",
  );
  if (policy.invocation !== "mentions_only")
    automaticMode.current = policy.invocation;
  const filterField = (
    key:
      | "includeAuthors"
      | "excludeAuthors"
      | "targetBranches"
      | "excludedBranches"
      | "requiredLabels"
      | "excludedLabels"
      | "ignoredPaths",
    label: string,
    help: string,
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`${id}-github-${key}`}>{label}</Label>
      <GitHubListInput
        id={`${id}-github-${key}`}
        values={policy[key]}
        onChange={(values) => set(key, values)}
      />
      <p className="text-xs text-muted-foreground">{help}</p>
    </div>
  );
  const [prompt, setPrompt] = useState<
    (typeof GITHUB_REVIEW_EVENTS)[number] | "issue_opened"
  >("opened");
  const set = <K extends keyof GitHubReviewPolicy>(
    key: K,
    value: GitHubReviewPolicy[K],
  ) => onChange({ ...policy, [key]: value });
  return (
    <div className="space-y-8">
      <section
        className="space-y-3"
        aria-labelledby={`${id}-github-instructions-heading`}
      >
        <h2
          id={`${id}-github-instructions-heading`}
          className="text-base font-semibold"
        >
          指示
        </h2>
        <MarkdownEditor
          readOnly={readOnly}
          ariaLabel="エージェントの指示"
          contentClassName="min-h-32"
          value={policy.instructions}
          placeholder="GitHub でこのエージェントに何をさせますか？"
          onChange={(value) => set("instructions", value)}
        />
        <p className="text-xs text-muted-foreground">
          すべての GitHub タスクに含まれます。/ を入力してエージェントが使用するスキルを選択できます。
        </p>
        <GitHubSettingsDisclosure title="イベント固有の指示">
          <div className="grid gap-3 pt-3">
            <Label htmlFor={`${id}-github-prompt-event`} className="sr-only">
              イベント
            </Label>
            <select
              id={`${id}-github-prompt-event`}
              className={githubSelectClass}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value as typeof prompt)}
            >
              {GITHUB_REVIEW_EVENTS.map((event) => (
                <option key={event} value={event}>
                  {eventLabels[event]}
                </option>
              ))}
              <option value="issue_opened">新しい Issue</option>
            </select>
            <MarkdownEditor
              key={prompt}
              readOnly={readOnly}
              ariaLabel={`${prompt === "issue_opened" ? "新しい Issue" : eventLabels[prompt]} の指示`}
              contentClassName="min-h-32"
              value={
                prompt === "issue_opened"
                  ? (policy.issueOpenedInstructions ?? "")
                  : policy.prompts[prompt]
              }
              onChange={(value) =>
                prompt === "issue_opened"
                  ? set("issueOpenedInstructions", value)
                  : set("prompts", {
                      ...policy.prompts,
                      [prompt]: value,
                    })
              }
            />
            <p className="text-xs text-muted-foreground">
              このイベントのメインの指示に追加されます。/ を入力してエージェントが使用するスキルを選択できます。
            </p>
          </div>
        </GitHubSettingsDisclosure>
      </section>
      <section
        className="space-y-3"
        aria-labelledby={`${id}-github-triggers-heading`}
      >
        <h2
          id={`${id}-github-triggers-heading`}
          className="text-base font-semibold"
        >
          実行タイミング
        </h2>
        <div className="flex items-start gap-3 py-2">
          <AtSign className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="space-y-1">
            <p className="text-sm font-medium">メンション時</p>
            <p className="text-xs text-muted-foreground">
              認可されたユーザーはいつでもこのボットを @メンションできます。{" "}
              {accessHref && (
                <Link className="underline underline-offset-4" to={accessHref}>
                  アクセス設定でユーザーを管理
                </Link>
              )}
            </p>
          </div>
        </div>
        <GitHubToggle
          label="自動実行"
          description="許可されたユーザーが Issue を作成またはプルリクエストを更新したときに、メンションなしで作業を開始します。"
          checked={policy.invocation !== "mentions_only"}
          onChange={(enabled) =>
            set("invocation", enabled ? (rememberedAutomaticMode ?? automaticMode.current) : "mentions_only")
          }
        />
        {policy.invocation !== "mentions_only" && (
          <div className="space-y-4">
            <div
              className="grid gap-x-6 gap-y-3 sm:grid-cols-2"
              aria-label="自動イベント"
            >
              {GITHUB_REVIEW_EVENTS.slice(0, 4).map((event) => (
                <Label
                  key={event}
                  className="flex cursor-pointer items-center gap-3 text-sm font-normal"
                >
                  <Checkbox
                    checked={policy.events.includes(event)}
                    onCheckedChange={(enabled) =>
                      set(
                        "events",
                        enabled === true
                          ? [...new Set([...policy.events, event])]
                          : policy.events.filter((value) => value !== event),
                      )
                    }
                  />
                  {eventLabels[event]}
                </Label>
              ))}
              <Label className="flex cursor-pointer items-center gap-3 text-sm font-normal">
                <Checkbox
                  checked={policy.issueOpened === true}
                  onCheckedChange={(enabled) =>
                    set("issueOpened", enabled === true)
                  }
                />
                新しい Issue
              </Label>
            </div>
            <p className="text-xs text-muted-foreground">
              アクセス設定で認可された作成者に対して実行されます。以下の作成者フィルターを使用して、作業を開始する Issue や PR の対象を絞り込めます。
            </p>
            <GitHubSettingsDisclosure title="自動レビューフィルター">
              <div>
                <GitHubToggle
                  label="ドラフト PR を含める"
                  checked={policy.reviewDrafts}
                  onChange={(value) => set("reviewDrafts", value)}
                />
                <GitHubToggle
                  label="ボット作成者を含める"
                  description="アクセス設定でスポンサーと外部コントリビューターの自動実行も有効にする必要があります。"
                  checked={policy.reviewBotAuthors}
                  onChange={(value) => set("reviewBotAuthors", value)}
                />
              </div>
              <GitHubSettingsDisclosure title="作成者">
                <div className="grid gap-4 sm:grid-cols-2">
                  {filterField(
                    "includeAuthors",
                    "含める作成者",
                    "空欄にするとすべての認可された作成者が対象になります。1 行に 1 つのユーザー名または glob パターン。",
                  )}
                  {filterField(
                    "excludeAuthors",
                    "除外する作成者",
                    "1 行に 1 つのユーザー名または glob パターン。",
                  )}
                </div>
              </GitHubSettingsDisclosure>
              <GitHubSettingsDisclosure title="ブランチ">
                <div className="grid gap-4 sm:grid-cols-2">
                  {filterField(
                    "targetBranches",
                    "対象ブランチ",
                    "空欄にするとすべてのブランチが対象になります。* と ** が使えます。",
                  )}
                  {filterField(
                    "excludedBranches",
                    "除外ブランチ",
                    "* と ** が使えます。",
                  )}
                </div>
              </GitHubSettingsDisclosure>
              <GitHubSettingsDisclosure title="ラベル">
                <div className="grid gap-4 sm:grid-cols-2">
                  {filterField(
                    "requiredLabels",
                    "必須ラベル",
                    "記載されたすべてのラベルが付いている必要があります。",
                  )}
                  {filterField(
                    "excludedLabels",
                    "除外ラベル",
                    "記載されたいずれかのラベルが付いている場合、自動レビューを行いません。",
                  )}
                </div>
              </GitHubSettingsDisclosure>
              <p className="text-xs text-muted-foreground">
                @メンションでリクエストされたレビューはこれらのスケジュールフィルターを回避します。リポジトリアクセスと無視するファイルは引き続き適用されます。
              </p>
            </GitHubSettingsDisclosure>
          </div>
        )}
      </section>
      <section
        className="space-y-3"
        aria-labelledby={`${id}-github-results-heading`}
      >
        <h2
          id={`${id}-github-results-heading`}
          className="text-base font-semibold"
        >
          レビュー結果
        </h2>
        <div className="grid gap-x-8 sm:grid-cols-2">
          <GitHubToggle
            label="レビューサマリーを投稿"
            checked={policy.publishSummary}
            onChange={(value) => set("publishSummary", value)}
          />
          <GitHubToggle
            label="インライン指摘を投稿"
            checked={policy.publishInline}
            onChange={(value) => set("publishInline", value)}
          />
        </div>
        <div className="space-y-2 py-2">
          <Label htmlFor={`${id}-github-check-name`}>チェック名</Label>
          <Input
            id={`${id}-github-check-name`}
            className="max-w-sm"
            maxLength={100}
            placeholder={DEFAULT_GITHUB_REVIEW_CHECK_NAME}
            value={policy.checkName ?? ""}
            onChange={(event) => {
              const next = event.target.value;
              set("checkName", next ? next : undefined);
            }}
          />
          <p className="text-xs text-muted-foreground">
            GitHub の PR チェック一覧に表示されます。空欄にすると{" "}
            <strong>{DEFAULT_GITHUB_REVIEW_CHECK_NAME}</strong> が使用されます。同じリポジトリで複数のレビューボットを実行する場合は別の名前を指定してください。
          </p>
        </div>
        <GitHubPassingScore value={policy.ratingThreshold} text={scoreText} onTextChange={onScoreTextChange}
          checkName={policy.checkName}
          onChange={(value) => set("ratingThreshold", value)} onValidityChange={onValidityChange} />
      </section>
      <div className="divide-y divide-border">
        <GitHubSettingsDisclosure title="無視するファイル">
          {filterField(
            "ignoredPaths",
            "ファイルパターン",
            "@メンションを含むすべてのレビューから除外されます。1 行に 1 パターン、* と ** が使えます。",
          )}
        </GitHubSettingsDisclosure>
        <GitHubSettingsDisclosure title="インラインコメントオプション">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${id}-github-categories`}>
                指摘カテゴリ
              </Label>
              <GitHubListInput
                id={`${id}-github-categories`}
                values={policy.findingCategories}
                separator=","
                onChange={(values) => set("findingCategories", values)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-github-severity`}>
                最小インライン重要度
              </Label>
              <select
                id={`${id}-github-severity`}
                className={githubSelectClass}
                value={policy.minimumCommentSeverity}
                onChange={(e) =>
                  set(
                    "minimumCommentSeverity",
                    e.target
                      .value as GitHubReviewPolicy["minimumCommentSeverity"],
                  )
                }
              >
                <option value="info">{t("loc.g65.severityInfo")}</option>
                <option value="warning">{t("loc.g65.severityWarning")}</option>
                <option value="error">{t("loc.g65.severityError")}</option>
              </select>
              <p className="text-xs text-muted-foreground">
                非表示の指摘も評価には含まれます。
              </p>
            </div>
          </div>
        </GitHubSettingsDisclosure>
        <GitHubSettingsDisclosure title="承認と変更リクエスト">
          <p className="text-xs text-muted-foreground">
            GitHub 上での任意の正式なレビュー判断です。これらがオフでも、スコア、コメント、チェックは機能します。
          </p>
          <div>
            <GitHubToggle
              label="承認 (Approve) を許可"
              help="完全な評価後にエージェントが GitHub で Approve レビューを送信できるようにします。エージェントが明示的に選択する必要があり、5/5 のスコアやチェック合格だけでは PR は承認されません。オフでもスコア、コメント、チェックは機能します。"
              checked={policy.allowApprove}
              onChange={(value) => set("allowApprove", value)}
            />
            <GitHubToggle
              label="変更リクエスト (Request changes) を許可"
              help="完全な評価後にエージェントが GitHub で Request changes レビューを送信できるようにします。これは正式なレビュー判断であり、リポジトリのルールによってはマージがブロックされる場合があります。オフでも指摘、コメント、失敗チェックは機能します。"
              checked={policy.allowRequestChanges}
              onChange={(value) => set("allowRequestChanges", value)}
            />
          </div>
        </GitHubSettingsDisclosure>
      </div>
    </div>
  );
}

export function GitHubAccessEditor({
  endpointId,
  companyId,
  configuration,
  onChange,
}: {
  endpointId: string;
  companyId: string;
  configuration: GitHubChatConfiguration;
  onChange: (configuration: GitHubChatConfiguration) => void;
}) {
  const company = useOptionalCompany()?.companies.find((item) => item.id === companyId);
  const accountLink = useRef<HTMLAnchorElement>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [dialog, setDialog] = useState<"member" | "guest" | null>(null);
  const members = useQuery({
    queryKey: ["github-members", companyId],
    queryFn: () => accessApi.listMembers(companyId),
  });
  const boardAccess = useQuery({
    queryKey: queryKeys.access.currentBoardAccess,
    queryFn: () => accessApi.getCurrentBoardAccess(),
  });
  const links = useQuery({
    queryKey: ["github-linked-members", endpointId],
    queryFn: () => chatEndpointsApi.listPrincipals(endpointId),
  });
  const membersView = useQueryView(members);
  const linksView = useQueryView(links);
  const boardAccessView = useQueryView(boardAccess);
  const linksLoaded = linksView.kind === "ready" || linksView.kind === "stale";
  const [login, setLogin] = useState("");
  const [sponsor, setSponsor] = useState("");
  const guestSponsor = sponsor || boardAccess.data?.userId || "";
  const [candidate, setCandidate] = useState<{
    githubUserId: string;
    login: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [busy, setBusy] = useState(false);
  const activeMembers = (members.data?.members ?? []).filter(
    (member) =>
      member.status === "active" && member.membershipRole !== "viewer",
  );
  const linkedAccounts = (links.data ?? []).filter(
    (link) => link.status === "linked",
  );
  const responsible = activeMembers.find(
    (member) => member.principalId === configuration.responsibleUserId,
  );
  const memberName = (userId: string) =>
    activeMembers.find((member) => member.principalId === userId)?.user?.name ??
    userId;
  const automatic = configuration.defaults.invocation !== "mentions_only";
  const guestsAutomatic =
    configuration.defaults.invocation === "allowed_authors";
  const guests = configuration.people.filter(
    (person) => person.kind === "guest",
  );
  // Preserve configured members whose identity link was revoked; show why they cannot run.
  const memberRows = [
    ...configuration.people.filter((person) => person.kind === "member"),
    ...linkedAccounts
      .filter(
        (link) =>
          link.githubUserId &&
          link.paperclipUserId &&
          !configuration.people.some(
            (person) => person.githubUserId === link.githubUserId,
          ),
      )
      .map((link): GitHubAllowedPerson => ({
        kind: "member",
        userId: link.paperclipUserId!,
        githubUserId: link.githubUserId!,
        login: link.githubLogin ?? link.externalLabel,
      })),
  ];
  const updatePerson = (person: GitHubAllowedPerson) =>
    onChange({
      ...configuration,
      people: configuration.people.some(
        (p) => p.githubUserId === person.githubUserId,
      )
        ? configuration.people.map((p) =>
            p.githubUserId === person.githubUserId ? person : p,
          )
        : [...configuration.people, person],
    });
  const removePerson = (person: GitHubAllowedPerson) =>
    onChange({
      ...configuration,
      people: configuration.people.filter(
        (p) => p.githubUserId !== person.githubUserId,
      ),
    });
  const unlink = async (principalId: string) => {
    setBusy(true);
    setError("");
    try {
      await chatEndpointsApi.revokeLink(endpointId, principalId);
      await links.refetch();
    } catch (e) {
      setError(
        describeError(e).body,
      );
    } finally {
      setBusy(false);
    }
  };
  const peopleRows = (people: GitHubAllowedPerson[]) => (
    <div className="divide-y divide-border">
      {people.map((person) => {
        const identity = linkedAccounts.find(
          (link) => link.githubUserId === person.githubUserId,
        );
        const linked = person.kind === "guest" || Boolean(identity);
        const explicit = configuration.people.some(
          (p) => p.githubUserId === person.githubUserId,
        );
        const mentions =
          person.kind === "guest" ||
          configuration.memberAccess === "all_linked" ||
          explicit;
        const removable = explicit && (person.kind === "guest" || configuration.memberAccess === "selected");
        return (
          <div
            key={person.githubUserId}
            className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4"
          >
            <div className="min-w-0 flex-1 basis-32">
              <p className={cn("break-words text-sm font-medium", ANALYTICS_MASK_CLASS)}>@{person.login}</p>
              <p className="text-xs text-muted-foreground">
                {person.kind === "guest"
                  ? `${memberName(person.sponsorUserId)} がスポンサー`
                  : (identity?.paperclipUserLabel ?? "会社メンバー")}
              </p>
              {!linked && (
                <p className="mt-1 text-xs text-destructive">
                  GitHub アカウントのリンクが必要です。
                </p>
              )}
            </div>
            <div className="flex items-center gap-5">
              <div className="flex flex-col items-center gap-2">
                <span className="text-xs text-muted-foreground">メンション</span>
                {person.kind === "guest" ||
                configuration.memberAccess === "all_linked" ? (
                  <span
                    className="flex h-5 items-center gap-1 text-xs"
                    aria-label={`@${person.login} のメンションは${linked ? "許可済み" : "利用不可"}`}
                  >
                    {linked && (
                      <Check className="size-3.5 text-muted-foreground" />
                    )}
                    {linked ? "許可" : "未リンク"}
                  </span>
                ) : (
                  <ToggleSwitch
                    aria-label={`@${person.login} からのメンションを許可`}
                    checked={mentions}
                    disabled={!linked}
                    onCheckedChange={(enabled) =>
                      enabled ? updatePerson(person) : removePerson(person)
                    }
                  />
                )}
              </div>
              {(identity || removable) && <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`@${person.login} を管理`}
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className={ANALYTICS_MASK_CLASS} align="end">
                  {removable && (
                    <DropdownMenuItem onClick={() => removePerson(person)}>
                      アクセスを削除
                    </DropdownMenuItem>
                  )}
                  {identity && (
                    <DropdownMenuItem
                      disabled={busy}
                      onClick={() => void unlink(identity.principalId)}
                    >
                      GitHub アカウントのリンクを解除
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>}
            </div>
          </div>
        );
      })}
    </div>
  );
  return (
    <section className="space-y-6" aria-label="ユーザー">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">ユーザー</h2>
        <p className="text-sm text-muted-foreground">
          このボットをメンションできるユーザーと、そのアクティビティによって自動的に作業を開始できるユーザーを選択します。
        </p>
      </div>
      <section className="space-y-2" aria-label="会社メンバー">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">会社メンバー</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDialog("member");
              setLinkCopied(false);
              setError("");
            }}
          >
            <Plus className="size-4" />
            メンバーをリンク
          </Button>
        </div>
        <GitHubToggle
          label="リンク済みのすべてのメンバーからのメンションを許可"
          description={
            configuration.memberAccess === "all_linked"
              ? `後で GitHub アカウントをリンクした ${company?.name ?? "この会社"} のメンバーも含まれます。`
              : "以下で有効にしたメンバーのみがこのボットをメンションできます。"
          }
          checked={configuration.memberAccess === "all_linked"}
          onChange={(enabled) =>
            onChange({
              ...configuration,
              memberAccess: enabled ? "all_linked" : "selected",
            })
          }
        />
        {peopleRows(memberRows)}
        {(links.isPending || linksView.kind === "reconnecting") && (
          <p role="status" className="py-4 text-sm text-muted-foreground">
            リンク済みアカウントを読み込み中…
          </p>
        )}
        {linksLoaded && memberRows.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">
            まだリンクされたメンバーがいません。アカウントをリンクして開始してください。
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {automatic ? (
            <>
              自動実行には{" "}
              <Link
                className="underline underline-offset-4"
                to={`/apps/chat/${endpointId}/settings`}
              >
                設定
              </Link>
              のイベントおよび作成者フィルターが使用されます。
            </>
          ) : (
            <>
              自動実行は{" "}
              <Link
                className="underline underline-offset-4"
                to={`/apps/chat/${endpointId}/settings`}
              >
                設定
              </Link>
              でオフになっています。認可された @メンションは引き続き機能します。
            </>
          )}
        </p>
      </section>
      <section
        className="space-y-2 border-t border-border pt-6"
        aria-label="外部コントリビューター"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">外部コントリビューター</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSponsor(boardAccess.data?.userId ?? "");
              setDialog("guest");
              setLookupError("");
            }}
          >
            <Plus className="size-4" />
            外部コントリビューターを追加
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          メンバーをスポンサーとして特定の GitHub ユーザーを許可します。会社メンバーシップやスポンサーの個人認証情報なしで、制限されたアクセスが付与されます。
        </p>
        {peopleRows(guests)}
        {guests.length > 0 && (
          <GitHubToggle
            label="外部コントリビューターの自動実行を許可"
            description={
              automatic
                ? "認可されたコントリビューターは、設定で構成されたイベントおよび作成者フィルターをトリガーできます。"
                : "先に設定で自動実行をオンにしてください。メンションは引き続き利用できます。"
            }
            checked={guestsAutomatic}
            disabled={!automatic}
            onChange={(enabled) =>
              onChange({
                ...configuration,
                defaults: {
                  ...configuration.defaults,
                  invocation: enabled ? "allowed_authors" : "linked_authors",
                },
              })
            }
          />
        )}
      </section>
      <GitHubSettingsDisclosure title="自動タスクの責任者">
        <div className="space-y-2">
          {activeMembers.length === 1 && responsible ? (
            <p className="text-sm">
              責任メンバー: {memberName(configuration.responsibleUserId)}
            </p>
          ) : (
            <>
              <Label>責任メンバー</Label>
              <GitHubSponsorSelect
                label="責任メンバー"
                companyId={companyId}
                members={activeMembers}
                access={boardAccess.data}
                value={configuration.responsibleUserId}
                onChange={(userId) =>
                  onChange({
                    ...configuration,
                    responsibleUserId: userId,
                  })
                }
              />
            </>
          )}
          <p className="text-xs text-muted-foreground">
            自動的に作成された Paperclip タスクの責任者となるメンバーです。GitHub の作成者は別途記録されます。これによりメンバーの個人認証情報へのアクセスが付与されることはありません。会社オーナー、会社管理者、およびインスタンス管理者のみが他の人をスポンサーまたは責任メンバーとして選択できます。
          </p>
        </div>
      </GitHubSettingsDisclosure>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {(membersView.kind === "error" || linksView.kind === "error" || boardAccessView.kind === "error") && (
        <QueryErrorState
          error={membersView.kind === "error" ? members.error : linksView.kind === "error" ? links.error : boardAccess.error}
          action="メンバー、リンク済みアカウント、および権限の読み込み"
          onRetry={() => {
            membersView.retry();
            linksView.retry();
            boardAccessView.retry();
          }}
          retrying={members.isFetching || links.isFetching || boardAccess.isFetching}
        />
      )}
      <Dialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
      >
        <DialogContent className={ANALYTICS_MASK_CLASS}>
          <DialogHeader>
            <DialogTitle>
              {dialog === "member"
                ? "会社メンバーをリンク"
                : "外部コントリビューターを追加"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "member"
                ? "各メンバーが自身の GitHub ID を確認します。既存の会社メンバーにこのリンクを共有するか、ご自身のアカウントをリンクしてください。"
                : "GitHub ユーザーがこのボットをメンションできるようにします。会社メンバーが制限付きアクセスのスポンサーになる必要があります。"}
            </DialogDescription>
          </DialogHeader>
          {dialog === "member" ? (
            <>
              <Button
                variant="outline"
                aria-label="アカウントリンク URL をコピー"
                onClick={() => {
                  if (accountLink.current)
                    void copyTextToClipboard(accountLink.current.href).then(
                      () => setLinkCopied(true),
                      () =>
                        setError(
                          "リンクをコピーできませんでした。アカウントリンクを開いてアドレスをコピーしてください。",
                        ),
                    );
                }}
              >
                <Copy className="size-4" />
                {linkCopied ? "コピーしました" : "招待リンクをコピー"}
              </Button>
              <Link
                ref={accountLink}
                to={`/apps/chat/connect?provider=github&resume=${endpointId}&stage=identity`}
                className="text-sm underline underline-offset-4"
              >
                自分のアカウントをリンク
              </Link>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="github-guest-login">GitHub ユーザー名</Label>
                <div className="flex gap-2">
                  <Input
                    id="github-guest-login"
                    value={login}
                    placeholder="octocat"
                    disabled={busy}
                    onChange={(e) => {
                      setLogin(e.target.value);
                      setCandidate(null);
                      setLookupError("");
                    }}
                  />
                  <Button
                    variant="outline"
                    disabled={busy || !login.trim()}
                    onClick={async () => {
                      setBusy(true);
                      setLookupError("");
                      setCandidate(null);
                      try {
                        setCandidate(
                          await githubChatApi.lookup(endpointId, login),
                        );
                      } catch (e) {
                        setLookupError(
                          describeError(e).body,
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy ? "検索中…" : "検索"}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>スポンサー</Label>
                <GitHubSponsorSelect
                  label="スポンサー"
                  companyId={companyId}
                  members={activeMembers}
                  access={boardAccess.data}
                  value={guestSponsor}
                  onChange={setSponsor}
                />
              </div>
              {candidate && (
                <p role="status" className={cn("text-sm", ANALYTICS_MASK_CLASS)}>
                  {configuration.people.some(
                    (p) => p.githubUserId === candidate.githubUserId,
                  ) ||
                  linkedAccounts.some(
                    (link) => link.githubUserId === candidate.githubUserId,
                  )
                    ? `@${candidate.login} はすでにユーザー一覧に登録されています。`
                    : `@${candidate.login} が見つかりました。保存後にボットをメンションできるようになります。`}
                </p>
              )}
              {lookupError && (
                <p role="alert" className="text-sm text-destructive">
                  {lookupError}
                </p>
              )}
              <DialogFooter className="flex-row justify-between sm:justify-between">
                <Button variant="ghost" onClick={() => setDialog(null)}>
                  キャンセル
                </Button>
                <Button
                  disabled={
                    !candidate ||
                    !activeMembers.some(
                      (member) => member.principalId === guestSponsor,
                    ) ||
                    configuration.people.some(
                      (p) => p.githubUserId === candidate.githubUserId,
                    ) ||
                    linkedAccounts.some(
                      (link) => link.githubUserId === candidate.githubUserId,
                    )
                  }
                  onClick={() => {
                    if (candidate) {
                      updatePerson({
                        ...candidate,
                        kind: "guest",
                        sponsorUserId: guestSponsor,
                        permissionProfile: "restricted",
                      });
                      setDialog(null);
                      setCandidate(null);
                      setLogin("");
                    }
                  }}
                >
                  コントリビューターを追加
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
