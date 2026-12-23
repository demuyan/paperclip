import { useEffect } from "react";
import { useTranslation } from "@/i18n";
import { ArrowLeft, RadioTower } from "lucide-react";
import { Link } from "@/lib/router";
import { ActiveAgentsPanel } from "../components/ActiveAgentsPanel";
import { EmptyState } from "../components/EmptyState";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { useCompany } from "../context/CompanyContext";

const DASHBOARD_LIVE_RUN_LIMIT = 50;

export function DashboardLive() {
  const { t } = useTranslation();
  const { selectedCompanyId, companies } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();

  useEffect(() => {
    setBreadcrumbs([
      { label: t("nav.dashboard"), href: "/dashboard" },
      { label: "ライブ実行" },
    ]);
  }, [setBreadcrumbs, t]);

  if (!selectedCompanyId) {
    return (
      <EmptyState
        icon={RadioTower}
        message={companies.length === 0 ? "ライブ実行を表示するには組織を作成してください。" : "ライブ実行を表示するには組織を選択してください。"}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("nav.dashboard")}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground">実行中のエージェント</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            実行中のタスクを先頭に、最近完了したタスクを表示します。
          </p>
        </div>
        <div className="text-sm text-muted-foreground">最大 {DASHBOARD_LIVE_RUN_LIMIT} 件を表示</div>
      </div>

      <ActiveAgentsPanel
        companyId={selectedCompanyId}
        title="実行中 / 最近"
        minRunCount={DASHBOARD_LIVE_RUN_LIMIT}
        fetchLimit={DASHBOARD_LIVE_RUN_LIMIT}
        cardLimit={DASHBOARD_LIVE_RUN_LIMIT}
        emptyMessage="実行中または最近のエージェント実行はありません。"
        queryScope="dashboard-live"
        showMoreLink={false}
      />
    </div>
  );
}
