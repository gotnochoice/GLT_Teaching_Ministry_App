import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.08em] text-brand">Page not found</p>
      <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="max-w-sm text-sm text-muted">The link may be old or mistyped.</p>
      <Button asChild className="mt-2"><Link href="/">Go to the start page</Link></Button>
    </main>
  );
}
