import { prisma } from "@/lib/prisma";
import { log } from "@/lib/log";

type GhRepo = { id: number; name: string; full_name: string };
type GhInstallation = { id: number; account?: { login?: string } | null };

type InstallationPayload = {
  action: string;
  installation: GhInstallation;
  repositories?: GhRepo[];
};

type InstallationReposPayload = {
  action: string;
  installation: GhInstallation;
  repositories_added: GhRepo[];
  repositories_removed: GhRepo[];
};

type IssuesPayload = {
  action: string;
  installation?: { id: number };
  repository: { id: number };
  issue: { id: number; number: number; title: string; body: string | null; state: string };
};

const ISSUE_ACTIONS = new Set(["opened", "edited", "closed", "reopened"]);

export async function handleGithubEvent(event: string, payload: unknown) {
  switch (event) {
    case "installation":
      return onInstallation(payload as InstallationPayload);
    case "installation_repositories":
      return onInstallationRepos(payload as InstallationReposPayload);
    case "issues":
      return onIssue(payload as IssuesPayload);
    default:
      log.info("webhook ignored", { event });
  }
}

async function upsertRepos(installationRowId: string, repos: GhRepo[]) {
  for (const r of repos) {
    const data = { owner: r.full_name.split("/")[0], name: r.name, fullName: r.full_name };
    await prisma.repository.upsert({
      where: {
        installationId_githubRepoId: { installationId: installationRowId, githubRepoId: BigInt(r.id) },
      },
      create: { installationId: installationRowId, githubRepoId: BigInt(r.id), ...data },
      update: data,
    });
  }
}

async function onInstallation(p: InstallationPayload) {
  const installationId = BigInt(p.installation.id);

  if (p.action === "deleted") {
    // Cascade rules delete its repositories, issues, and runs.
    await prisma.installation.deleteMany({ where: { installationId } });
    return;
  }
  if (p.action !== "created") return;

  const login = p.installation.account?.login;
  const user = login
    ? await prisma.user.findFirst({ where: { login: { equals: login, mode: "insensitive" } } })
    : null;
  if (!user || !login) {
    log.warn("webhook: no user for installation", { installationId: p.installation.id, login });
    return;
  }

  const inst = await prisma.installation.upsert({
    where: { installationId },
    create: { userId: user.id, installationId, accountLogin: login },
    update: { accountLogin: login },
  });
  await upsertRepos(inst.id, p.repositories ?? []);
}

async function onInstallationRepos(p: InstallationReposPayload) {
  const inst = await prisma.installation.findUnique({
    where: { installationId: BigInt(p.installation.id) },
  });
  if (!inst) {
    log.warn("webhook: unknown installation", { installationId: p.installation.id });
    return;
  }

  await upsertRepos(inst.id, p.repositories_added);

  const removed = p.repositories_removed.map((r) => BigInt(r.id));
  if (removed.length > 0) {
    await prisma.repository.deleteMany({
      where: { installationId: inst.id, githubRepoId: { in: removed } },
    });
  }
}

async function onIssue(p: IssuesPayload) {
  if (!ISSUE_ACTIONS.has(p.action) || !p.installation) return;

  // Match the repo through its installation, so one installation cannot write to another's repo.
  const repo = await prisma.repository.findFirst({
    where: {
      githubRepoId: BigInt(p.repository.id),
      installation: { installationId: BigInt(p.installation.id) },
    },
  });
  if (!repo) {
    log.warn("webhook: unknown repository", { githubRepoId: p.repository.id });
    return;
  }

  const data = {
    number: p.issue.number,
    title: p.issue.title,
    body: p.issue.body,
    state: p.issue.state,
  };
  await prisma.issue.upsert({
    where: {
      repositoryId_githubIssueId: { repositoryId: repo.id, githubIssueId: BigInt(p.issue.id) },
    },
    create: { repositoryId: repo.id, githubIssueId: BigInt(p.issue.id), ...data },
    update: data,
  });
}