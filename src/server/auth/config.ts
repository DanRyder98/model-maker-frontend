import { timingSafeEqual } from "crypto";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { type DefaultSession, type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import DiscordProvider from "next-auth/providers/discord";
import GoogleProvider from "next-auth/providers/google";

import { env } from "~/env";
import { db } from "~/server/db";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

function passwordMatches(password: string) {
  const provided = Buffer.from(password);
  const expected = Buffer.from(env.APP_PASSWORD);
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}

const providers: NextAuthConfig["providers"] = [
  Credentials({
    credentials: {
      password: { label: "Password", type: "password" },
    },
    authorize(credentials) {
      const password = credentials?.password;
      if (typeof password !== "string" || !passwordMatches(password)) {
        return null;
      }

      return {
        id: "local-user",
        name: "Local user",
        email: "local@model-maker",
      };
    },
  }),
];

if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
    }),
  );
}

if (env.AUTH_DISCORD_ID && env.AUTH_DISCORD_SECRET) {
  providers.push(
    DiscordProvider({
      clientId: env.AUTH_DISCORD_ID,
      clientSecret: env.AUTH_DISCORD_SECRET,
    }),
  );
}

export const authConfig = {
  trustHost: true,
  providers,
  adapter: PrismaAdapter(db),
  session: { strategy: "jwt" },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          id: typeof token.id === "string" ? token.id : "",
        },
      };
    },
  },
} satisfies NextAuthConfig;
