"use server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "../db";
import { users } from "../schema";
import { getUser } from "../session";
import { audit } from "../audit";
import { phoneInUse } from "../phone-use";

export type AccountState = { ok?: boolean; error?: string; identifier?: string };

export async function changePassword(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const user = await getUser();
  if (!user) return { error: "Please log in again." };
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next.length > 72) return { error: "That password is too long (72 characters at most)." };
  if (next !== confirm) return { error: "The new passwords do not match." };
  if (next === current) return { error: "Choose a password different from the current one." };
  const [u] = await db.select().from(users).where(eq(users.id, user.id));
  if (!u?.passwordHash || !(await bcrypt.compare(current, u.passwordHash))) return { error: "Current password is incorrect." };
  // passwordChangedAt signs out every other device that was logged in with the old password.
  await db.update(users).set({ passwordHash: await bcrypt.hash(next, 10), mustChangePassword: false, passwordChangedAt: new Date().toISOString() }).where(eq(users.id, user.id));
  await audit(user, "password.changed", "user", user.id);
  // This device must get a fresh session, but NOT from here: setting a cookie inside a server action makes the page
  // redraw while it still holds the old (now invalid) cookie, which signs the person out. The form signs them back in
  // from the browser instead, using this identifier and the new password they just typed.
  return { ok: true, identifier: u.email ?? u.phone ?? "" };
}

export async function savePreferences(formData: FormData) {
  const user = await getUser();
  if (!user) return;
  const phone = String(formData.get("phone") ?? "").replace(/[\s\-().]/g, "").slice(0, 20) || null;
  // Phone numbers sign people in, so two accounts must never share one.
  if (phone && (phone.includes("@") || (await phoneInUse(phone, user.id)))) return;
  await db.update(users).set({ notifyEmail: formData.get("notifyEmail") === "on", phone }).where(eq(users.id, user.id));
}
