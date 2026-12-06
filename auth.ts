import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter } from "next-auth/adapters";
import authConfig from "./auth.config";
import { prisma } from "./lib/prisma";

const base = PrismaAdapter(prisma);

const adapter: Adapter = {
  ...base,
  linkAccount: (account) =>
    base.linkAccount!({
      userId: account.userId,
      type: account.type,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
    }),
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter,
  session: { strategy: "jwt" },
  callbacks: {
    // No database query here. `user` exists only at sign-in.
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.login = user.login;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.login = token.login;
      return session;
    },
  },
});