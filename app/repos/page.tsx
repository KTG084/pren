import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

export default async function ReposPage() {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  return (
    <main className="p-8">
      <p>Logged in as {session.user.login ?? session.user.name}</p>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button type="submit" className="mt-4 underline">Log out</button>
      </form>
    </main>
  );
}