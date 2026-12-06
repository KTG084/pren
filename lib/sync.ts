import { prisma } from "@/lib/prisma";
import { githubApp } from "@/lib/github";

type SyncUser = { id: string; login: string | null };

// v1: only installations on the user's personal account.
export async function syncInstallations(user: SyncUser) {
  if (!user.login) throw new Error("user has no GitHub login");
  const login = user.login.toLowerCase();
  const app = githubApp();
  let repoCount = 0;

  for await (const { installation } of app.eachInstallation.iterator()) {
    const account = installation.account;
    const accountLogin = account && "login" in account ? account.login : null;
    if (!accountLogin || accountLogin.toLowerCase() !== login) continue;

    const inst = await prisma.installation.upsert({
      where: { installationId: BigInt(installation.id) },
      create: { userId: user.id, installationId: BigInt(installation.id), accountLogin },
      update: { accountLogin },
    });

    const octokit = await app.getInstallationOctokit(installation.id);
    const repos = await octokit.paginate("GET /installation/repositories", { per_page: 100 });

    for (const r of repos) {
      const data = {
        owner: r.owner.login,
        name: r.name,
        fullName: r.full_name,
        defaultBranch: r.default_branch,
      };
      await prisma.repository.upsert({
        where: {
          installationId_githubRepoId: { installationId: inst.id, githubRepoId: BigInt(r.id) },
        },
        create: { installationId: inst.id, githubRepoId: BigInt(r.id), ...data },
        update: data,
      });
      repoCount++;
    }
  }
  return repoCount;
}