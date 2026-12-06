
import Link from "next/link";
export default function Home() {
  return (

    <main className="p-8">
      <p>RepoPilot: from GitHub issue to tested pull request.</p>
      <Link href="/auth/login" className="underline">Login</Link>
    </main>
   
  );
}
