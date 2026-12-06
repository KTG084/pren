import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { installationOctokit } from "@/lib/github";

export default async function RepoPage({
  params,
}: {
  params: Promise<{ repoId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");
  const { repoId } = await params;

  // userId in the query: a user can open only repos from their own installations.
  const repo = await prisma.repository.findFirst({
    where: { id: repoId, installation: { userId: session.user.id } },
    include: { installation: true },
  });
  if (!repo) notFound();

  const octokit = await installationOctokit(repo.installation.installationId);
  const items = await octokit.paginate("GET /repos/{owner}/{repo}/issues", {
    owner: repo.owner,
    repo: repo.name,
    state: "open",
    per_page: 100,
  });
  // The issues API also returns pull requests. Drop them.
  const issues = items.filter((i) => !i.pull_request);

  return (
    <main className="p-8">
      <Link href="/repos" className="underline">Back</Link>
      <h1 className="mt-4 text-xl font-semibold">{repo.fullName}</h1>
      {issues.length === 0 ? (
        <p className="mt-4">No open issues.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {issues.map((i) => (
            <li key={i.id}>
              #{i.number} {i.title}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}