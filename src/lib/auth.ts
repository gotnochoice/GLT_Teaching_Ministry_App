import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { loginAttempts, users } from "./schema";

const WINDOW_MINUTES = 15;
const MAX_PER_ACCOUNT = 5; // wrong passwords for one email/phone in the window
const MAX_PER_IP = 30; // wrong passwords from one network address in the window
// Compared against when no account matches, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8.3H0QNGYNdqR3Qr0A3C3xWZcSZpWa";

async function tooManyAttempts(identifier: string, ip: string | null) {
  const since = sql`now() - make_interval(mins => ${WINDOW_MINUTES})`;
  const [{ mine }] = await db.select({ mine: sql<number>`count(*)::int` }).from(loginAttempts)
    .where(and(eq(loginAttempts.identifier, identifier), gt(loginAttempts.createdAt, since)));
  if (mine >= MAX_PER_ACCOUNT) return true;
  if (!ip) return false;
  const [{ fromIp }] = await db.select({ fromIp: sql<number>`count(*)::int` }).from(loginAttempts)
    .where(and(eq(loginAttempts.ip, ip), gt(loginAttempts.createdAt, since)));
  return fromIp >= MAX_PER_IP;
}

async function recordFailure(identifier: string, ip: string | null) {
  await db.insert(loginAttempts).values({ id: randomUUID(), identifier, ip });
  if (Math.random() < 0.05) await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, sql`now() - interval '1 day'`));
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email or phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null;
        const raw = String(credentials.email).trim().slice(0, 200);
        const phone = raw.replace(/[\s\-().]/g, "");
        const identifier = raw.toLowerCase();
        const ip = request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
        // Too many wrong passwords recently: refuse without even checking (the form shows the usual message).
        // If the rate-limit table is missing or unreachable (for example the SQL for it has not been run yet), sign-in must
        // still work: log the problem and carry on rather than locking everyone out.
        const limited = await tooManyAttempts(identifier, ip).catch((e) => { console.error("login rate limit check failed (is the login_attempts table created?)", e); return false; });
        if (limited) return null;
        const [user] = await db
          .select()
          .from(users)
          .where(or(eq(users.email, identifier), eq(users.phone, phone)));
        const ok = await bcrypt.compare(String(credentials.password).slice(0, 200), user?.passwordHash ?? DUMMY_HASH);
        if (!user?.passwordHash || !ok) {
          await recordFailure(identifier, ip).catch((e) => console.error("could not record failed login", e));
          return null;
        }
        await db.delete(loginAttempts).where(eq(loginAttempts.identifier, identifier)).catch(() => {});
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: string }).role;
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        Object.assign(session.user, { role: token.role, id: token.id, iat: token.iat });
      }
      return session;
    },
  },
});
