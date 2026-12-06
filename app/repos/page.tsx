import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api";
import { syncInstallations } from "@/lib/sync";

async function syncRepos() {
  "use server";
  const user = await requireUser();
  await syncInstallations(user);
  revalidatePath("/repos");
}

export default async function ReposPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  // userId in the query: only repos from this user's installations.
  const repos = await prisma.repository.findMany({
    where: { installation: { userId: session.user.id } },
    orderBy: { fullName: "asc" },
  });

  return (
    <main className="p-8">
      <p>Logged in as {session.user.login ?? session.user.name}</p>

      <form action={syncRepos}>
        <button type="submit" className="mt-4 rounded bg-black px-4 py-2 text-white">
          Sync repos
        </button>
      </form>

      {repos.length === 0 ? (
        <p className="mt-4">No repos yet. Install the app, then click Sync repos.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {repos.map((r) => (
            <li key={r.id}>
              <Link href={`/repos/${r.id}`} className="underline">{r.fullName}</Link>
            </li>
          ))}
        </ul>
      )}

      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button type="submit" className="mt-8 underline">Log out</button>
      </form>
    </main>
  );
}