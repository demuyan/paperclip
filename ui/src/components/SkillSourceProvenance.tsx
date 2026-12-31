import type { CompanySkill } from '@paperclipai/shared';
import { Link } from '@/lib/router';
import { t } from '@/i18n';
export function SkillSourceProvenance({ skill }: { skill: CompanySkill }) {
  const id = skill.metadata?.skillSourceId ?? skill.metadata?.legacySkillSourceId;
  if (typeof id !== 'string') return null;
  const state = skill.metadata?.skillSourceState;
  const label = !skill.metadata?.skillSourceId ? t("loc.g43.refreshSourceToSync") : state === 'removed' ? t("loc.g43.removedFromSource")
    : state === 'not_syncing' ? t("loc.g43.notSyncing")
    : state === 'update_failed' ? t("loc.g43.updateFailed") : t("loc.g43.syncedFromGitHub");
  return <div className="flex flex-col gap-1 py-3 text-xs text-muted-foreground">
    <span>{label}</span>
    <span className="break-all font-mono">{String(skill.metadata?.skillSourcePath ?? '')}{skill.sourceRef ? ` · ${skill.sourceRef.slice(0, 8)}` : ''}</span>
    <Link to={`/skills/sources/${id}`} className="text-foreground underline">{t("loc.g43.manageSource")}</Link>
  </div>;
}
