"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/nav";

/** One list of links for both the desktop sidebar and the phone drawer, so they never drift apart. */
export function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-0.5">
      {items.map(({ href, label, icon: Icon, group }) => {
        const active = pathname === href;
        return (
          <div key={href}>
            {group && <p className="mb-1 mt-4 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{group}</p>}
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-[0.625rem] px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-brand-tint font-semibold text-brand-deep shadow-[inset_3px_0_0_var(--color-brand)]" : "text-gray-600 hover:bg-surface-2 hover:text-ink"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-brand")} />
              <span className="flex-1">{label}</span>
            </Link>
          </div>
        );
      })}
    </div>
  );
}
