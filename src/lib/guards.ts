import { and, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { classSessions, cohorts, students } from "./schema";
import type { SessionUser } from "./session";

/**
 * Server-side ownership checks for staff actions. The pages already only show a teacher their own
 * cohorts, but form fields (student ids, session ids) can be edited, so every action checks again here.
 * Admins may act on everything; a teacher only on cohorts where they are the teacher.
 */
export class Forbidden extends Error {
  constructor() { super("You can only change students in your own cohort."); }
}

async function cohortTeacher(cohortId: string | null | undefined): Promise<string | null> {
  if (!cohortId) return null;
  const [c] = await db.select({ t: cohorts.teacherId }).from(cohorts).where(eq(cohorts.id, cohortId));
  return c?.t ?? null;
}

export async function assertCanManageCohort(user: SessionUser, cohortId: string | null | undefined) {
  if (user.role === "ADMIN") return;
  if (!cohortId || (await cohortTeacher(cohortId)) !== user.id) throw new Forbidden();
}

export async function assertCanManageStudent(user: SessionUser, studentId: string) {
  if (user.role === "ADMIN") return;
  const [s] = await db.select({ cohortId: students.cohortId }).from(students).where(eq(students.id, studentId));
  if (!s) throw new Forbidden();
  await assertCanManageCohort(user, s.cohortId);
}

/** Returns the session's cohort id after checking the caller may manage it. */
export async function assertCanManageSession(user: SessionUser, sessionId: string): Promise<string> {
  const [s] = await db.select({ cohortId: classSessions.cohortId }).from(classSessions).where(eq(classSessions.id, sessionId));
  if (!s) throw new Forbidden();
  await assertCanManageCohort(user, s.cohortId);
  return s.cohortId;
}

/** Which of these student ids really belong to the cohort (used to ignore injected attendance rows). */
export async function studentsInCohort(cohortId: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await db.select({ id: students.id }).from(students)
    .where(and(eq(students.cohortId, cohortId), inArray(students.id, ids)));
  return new Set(rows.map((r) => r.id));
}

/** Only plain web links: blocks javascript:, data: and other schemes that would run code when clicked. */
export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
