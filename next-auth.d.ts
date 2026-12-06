import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: { id: string; login?: string | null } & DefaultSession["user"];
  }
  interface User {
    login?: string | null;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    login?: string | null;
  }
}