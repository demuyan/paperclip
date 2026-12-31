import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Project } from "@paperclipai/shared";
import { projectsApi } from "@/api/projects";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { useProjectRepositoryOptions } from "./ProjectRepositoryInput";
import { t } from "@/i18n";

function repositoryUrlKey(url: string) {
  return url.toLowerCase().replace(/\/$/, "").replace(/\.git$/, "");
}

export function ProjectGitAuthorization({ project }: { project: Project }) {
  const repositories = useProjectRepositoryOptions(project.companyId).data?.repositories;
  const visibilityByUrl = useMemo(
    () => new Map(repositories?.map((repo) => [repositoryUrlKey(repo.url), repo.private])),
    [repositories],
  );
  const hasPrivateRepo = project.workspaces.some(({ repoUrl, metadata }) => {
    if (!repoUrl) return false;
    const url = repositoryUrlKey(repoUrl);
    return visibilityByUrl.get(url) ?? (
      metadata?.githubRepositoryPrivate === true &&
      typeof metadata.githubRepositoryUrl === "string" &&
      repositoryUrlKey(metadata.githubRepositoryUrl) === url
    );
  });
  return hasPrivateRepo ? <GitAuthorizationForm project={project} /> : null;
}

function GitAuthorizationForm({ project }: { project: Project }) {
  const client = useQueryClient();
  const key = ["project-git-authorization", project.companyId, project.id];
  const authorization = useQuery({
    queryKey: key,
    queryFn: () => projectsApi.gitAuthorization(project.id),
  });
  const [selected, setSelected] = useState<string>("");
  const save = useMutation({
    mutationFn: (grantId: string | null) => projectsApi.setGitAuthorization(project.id, grantId),
    onSuccess: (data) => {
      client.setQueryData(key, data);
      setSelected("");
    },
  });
  const data = authorization.data;
  return (
    <section aria-label={t("loc.g30.backgroundGitHubAuthorization")} className="flex flex-col gap-3 py-4">
      <h3 className="text-sm font-medium">{t("loc.g30.backgroundGitHubAuthorization")}</h3>
      <p className="text-sm text-muted-foreground">
        {t("loc.g30.backgroundGitHubAuthorizationDescription")}
      </p>
      {data?.grantId && (
        <p role="status" className={cn("text-sm", ANALYTICS_MASK_CLASS)}>
          {t("loc.g30.authorizedLabel")}{" "}
          {data.options.find((option) => option.grantId === data.grantId)?.login ??
            t("loc.g30.selectedGrantUnavailable")}
        </p>
      )}
      {data && (
        <div className="flex flex-wrap gap-2">
          <Select value={selected} onValueChange={setSelected} disabled={save.isPending}>
            <SelectTrigger aria-label={t("loc.g30.yourGitHubAuthorization")} className={ANALYTICS_MASK_CLASS}>
              <SelectValue placeholder={t("loc.g30.selectYourGitHubAccount")} />
            </SelectTrigger>
            <SelectContent>
              {data.options.map((option) => (
                <SelectItem key={option.grantId} value={option.grantId} className={ANALYTICS_MASK_CLASS}>
                  {option.login} · {option.connectionName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button disabled={!selected || save.isPending} onClick={() => save.mutate(selected)}>
            {t("loc.g30.authorizeProject")}
          </Button>
          {data.grantId && (
            <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate(null)}>
              {t("loc.g30.revokeAuthorization")}
            </Button>
          )}
        </div>
      )}
      {data && !data.options.length && (
        <p className="text-sm text-muted-foreground">
          {t("loc.g30.connectGitHubAccountToAuthorize")}
        </p>
      )}
      {(authorization.error || save.error) && (
        <p role="alert" className="text-sm text-destructive">
          {(authorization.error || save.error)?.message}
        </p>
      )}
    </section>
  );
}
