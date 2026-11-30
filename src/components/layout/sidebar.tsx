"use client";
import { NAV, PASTOR_NAV } from "@/lib/nav";
import type { Role } from "@/lib/utils";
import { NavLinks } from "./nav-links";

export function Sidebar({ role, isPastor }: { role: Role; isPastor?: boolean }) {
  return (
    <aside className="hidden w-60 shrink-0 border-r border-line bg-surface lg:block">
      <nav aria-label="Main" className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto p-4 pt-5">
        <NavLinks items={[...NAV[role], ...(isPastor ? [PASTOR_NAV] : [])]} />
      </nav>
    </aside>
  );
}
