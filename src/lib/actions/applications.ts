"use server";
import { and, eq, sql } from "drizzle-orm";
import { randomInt, randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../db";
import { applications, students, users } from "../schema";
import { requireRole } from "../session";
import { audit } from "../audit";
import { notify } from "../notify";
import { APP_NAME, todayISO } from "../utils";
import { nextMatricNo } from "../matric";
import { phoneInUse } from "../phone-use";

export type JoinState = { ok?: boolean; error?: string };

const Join = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().max(30).optional(),
  location: z.string().trim().max(100).optional(),
  preferredMode: z.enum(["in-person", "online"]),
  message: z.string().trim().max(1000).optional(),
});

/** PUBLIC (no login). Always answers the same on success paths so it cannot be used to discover who has an account. */
export async function submitApplication(_prev: JoinState, formData: FormData): Promise<JoinState> {
  if (String(formData.get("website") ?? "")) return { ok: true }; // honeypot: bots fill this, humans never see it
  const parsed = Join.safeParse({
    name: formData.get("name"), email: formData.get("email"), phone: formData.get("phone") || undefined,
    location: formData.get("location") || undefined, preferredMode: formData.get("preferredMode"), message: formData.get("message") || undefined,
  });
  if (!parsed.success) return { error: "Please check your details: name and a valid email are required." };
  const d = parsed.data;

  // Global throttle: at most 40 new requests per hour across the whole site.
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(applications).where(sql`${applications.createdAt}::timestamp > (now() at time zone 'utc') - interval '1 hour'`);
  if (n >= 40) return { error: "We are receiving a lot of requests right now. Please try again later." };

  const [existingUser] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
  const [pending] = await db.select({ id: applications.id }).from(applications).where(and(eq(applications.email, d.email), eq(applications.status, "pending")));
  if (!existingUser && !pending) {
    await db.insert(applications).values({
      id: randomUUID(), name: d.name, email: d.email, phone: d.phone?.replace(/[\s\-().]/g, "") || null,
      location: d.location || null, preferredMode: d.preferredMode, message: d.message || null,
    });
    revalidatePath("/dashboard/admin/applications");
  }
  return { ok: true };
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no look-alike characters
const tempPassword = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export type ApproveState = { ok?: boolean; error?: string; phoneNote?: string; matricNo?: string; name?: string; email?: string; phone?: string | null; password?: string; emailed?: string };

export async function approveApplication(_prev: ApproveState, formData: FormData): Promise<ApproveState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id"));
  const cohortId = String(formData.get("cohortId") ?? "") || null;
  const [app] = await db.select().from(applications).where(eq(applications.id, id));
  if (!app || app.status !== "pending") return { error: "This request was already handled." };
  const [dupe] = await db.select({ id: users.id }).from(users).where(eq(users.email, app.email));
  if (dupe) return { error: "An account with this email already exists." };

  const password = tempPassword();
  const userId = randomUUID();
  const passwordHash = await bcrypt.hash(password, 10);
  // The applicant typed this number themselves: only keep it if it does not already belong to another account.
  const phoneTaken = await phoneInUse(app.phone);
  const phone = phoneTaken ? null : app.phone;
  // One transaction: the account, the student record and the approval all happen, or none of them do
  // (no half-made accounts, no lost matric numbers, and a double click cannot approve twice).
  let matricNo: string;
  try {
    matricNo = await db.transaction(async (tx) => {
      // 1) Claim the request first. A second click (or a second admin) blocks here until this one finishes, then
      //    finds it is no longer pending and stops, so nobody can approve the same request twice.
      //    (Do NOT set user_id yet: it is a foreign key to users, and that user does not exist until step 2.)
      const claimed = await tx.update(applications)
        .set({ status: "approved", reviewedBy: admin.id, reviewedAt: new Date().toISOString() })
        .where(and(eq(applications.id, id), eq(applications.status, "pending"))).returning({ id: applications.id });
      if (!claimed.length) throw new Error("already-handled");
      // 2) Create the account and the student record (with the next matric number).
      await tx.insert(users).values({
        id: userId, name: app.name, email: app.email, phone, role: "STUDENT", passwordHash, mustChangePassword: true,
      });
      const no = await nextMatricNo(new Date(), tx);
      await tx.insert(students).values({ id: randomUUID(), userId, cohortId, currentClass: 1, enrolledAt: todayISO(), matricNo: no });
      // 3) Now that the user exists, link the request to it.
      await tx.update(applications).set({ userId }).where(eq(applications.id, id));
      return no;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "already-handled") return { error: "This request was already handled." };
    console.error("approveApplication failed (nothing was saved):", e); // keep the real cause in the server logs
    return { error: "Could not create the account. Nothing was saved; please try again." };
  }
  await audit(admin, "application.approved", "application", id, { name: app.name, cohortId, matricNo });

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const sent = await notify(
    { id: userId, email: app.email, notifyEmail: true },
    null,
    `Welcome to ${APP_NAME}`,
    `Hello ${app.name}, your request to join has been approved.\n\nYour matric number: ${matricNo}\nLogin: ${site}/login\nEmail: ${app.email}\nTemporary password: ${password}\n\nYou will be asked to choose a new password the first time you log in.`
  );
  // No revalidatePath here on purpose: re-rendering would drop this request from the pending list and
  // unmount the form that shows the one-time password. The admin dismisses the panel ("Done"), which refreshes.
  return { ok: true, matricNo, name: app.name, email: app.email, phone, password, emailed: sent.email, phoneNote: phoneTaken ? "The phone number on the request already belongs to another account, so it was not saved for this student. Ask them for their own number." : undefined };
}

export async function rejectApplication(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id"));
  const [app] = await db.select().from(applications).where(eq(applications.id, id));
  if (!app || app.status !== "pending") return;
  await db.update(applications).set({ status: "rejected", reviewedBy: admin.id, reviewedAt: new Date().toISOString() }).where(eq(applications.id, id));
  await audit(admin, "application.rejected", "application", id, { name: app.name });
  revalidatePath("/dashboard", "layout");
}
