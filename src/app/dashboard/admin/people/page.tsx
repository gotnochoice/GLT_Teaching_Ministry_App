import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { requireRole } from "@/lib/session";
import { createUser, setPastor } from "@/lib/actions/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/misc";
import { ConfirmButton } from "@/components/ui/confirm-button";

export default async function AdminPeople() {
  await requireRole("ADMIN");
  const staff = await db.select().from(users).where(inArray(users.role, ["TEACHER", "ADMIN"])).orderBy(users.role, users.name);
  return (
    <>
      <PageHeader title="Teachers & Admins" description="Pastors can read private pastoral-care requests; nobody else can, including admins. Granting or removing this is recorded in the audit log." action={<a href="#add" className="btn-primary inline-flex h-10 items-center rounded-[0.625rem] px-3 text-sm font-medium lg:hidden">+ Add</a>} />
      <div className="flex flex-col">
      <Card id="add" className="order-2 mt-8 scroll-mt-20 lg:order-1 lg:mt-0 mb-8">
        <CardHeader><CardTitle className="text-base">Add a teacher or admin</CardTitle></CardHeader>
        <CardContent>
          <form action={createUser} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5"><Label>Full name</Label><Input name="name" required /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input name="email" type="email" required /></div>
            <div className="space-y-1.5"><Label>Phone (optional)</Label><Input name="phone" /></div>
            <div className="space-y-1.5"><Label htmlFor="new-password">Temporary password (8 to 72 characters)</Label><PasswordInput id="new-password" name="password" autoComplete="new-password" minLength={8} maxLength={72} required /></div>
            <div className="space-y-1.5"><Label>Role</Label><select name="role" className="flex h-10 w-full field px-3 text-sm"><option value="TEACHER">Teacher</option><option value="ADMIN">Admin</option></select></div>
            <div className="flex items-end"><Button type="submit">Add</Button></div>
          </form>
        </CardContent>
      </Card>
      <Card className="order-1 lg:order-2"><CardContent className="divide-y p-0">
        {staff.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm sm:px-5">
            <span className="min-w-0 flex-1 basis-40 font-medium">{u.name}</span><span className="min-w-0 break-all text-gray-500">{u.email}</span>
            <Badge variant={u.role === "ADMIN" ? "orange" : "default"}>{u.role.toLowerCase()}</Badge>
            {u.isPastor && <Badge variant="success">pastor</Badge>}
            <form action={setPastor}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="value" value={u.isPastor ? "false" : "true"} /><ConfirmButton size="sm" variant="outline" danger={u.isPastor} title={u.isPastor ? `Remove ${u.name}'s pastor access?` : `Make ${u.name} a pastor?`} message={u.isPastor ? "They will no longer see private pastoral-care requests." : "Pastors can read every private pastoral-care request. This is recorded in the audit log."} confirmLabel={u.isPastor ? "Remove access" : "Make pastor"}>{u.isPastor ? "Remove pastor access" : "Make pastor"}</ConfirmButton></form>
          </div>
        ))}
      </CardContent></Card>
      </div>
    </>
  );
}
