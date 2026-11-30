import { inArray } from "drizzle-orm";
import { db } from "./db";
import { users } from "./schema";
import { phoneVariants } from "./phone";

/** Phone numbers can be used to sign in, so two accounts must never share one (in any spelling of it). */
export async function phoneInUse(phone: string | null | undefined, exceptUserId?: string): Promise<boolean> {
  if (!phone) return false;
  const rows = await db.select({ id: users.id }).from(users).where(inArray(users.phone, phoneVariants(phone)));
  return rows.some((r) => r.id !== exceptUserId);
}
