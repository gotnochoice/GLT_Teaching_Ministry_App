"use client";
import { useActionState } from "react";
import { signIn } from "next-auth/react";
import { changePassword, type AccountState } from "@/lib/actions/account";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(async (prev, formData) => {
    const res = await changePassword(prev, formData);
    if (!res.ok) return res;
    // The change signed out every session that began before it (including this one), so start a fresh one here.
    const again = await signIn("credentials", { email: res.identifier, password: String(formData.get("next")), redirect: false });
    if (again?.error) return { ok: true, error: "Password changed. Please sign in again with your new password." };
    window.location.href = "/api/auth/role-redirect"; // straight on to the dashboard, signed in
    return { ok: true };
  }, {});
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5"><Label htmlFor="current">{forced ? "Temporary password" : "Current password"}</Label><PasswordInput id="current" name="current" required autoComplete="current-password" /></div>
      <div className="space-y-1.5"><Label htmlFor="next">New password (min 8 characters)</Label><PasswordInput id="next" name="next" required minLength={8} autoComplete="new-password" /></div>
      <div className="space-y-1.5"><Label htmlFor="confirm">Confirm new password</Label><PasswordInput id="confirm" name="confirm" required minLength={8} autoComplete="new-password" /></div>
      {state.error && <p className={state.ok ? "rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-800" : "rounded-md bg-red-50 px-3 py-2 text-sm text-red-600"}>{state.error}</p>}
      {state.ok && !state.error && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">Password changed. Taking you to your dashboard…</p>}
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Change password"}</Button>
    </form>
  );
}
