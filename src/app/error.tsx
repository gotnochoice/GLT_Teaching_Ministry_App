"use client";
import { Button } from "@/components/ui/button";

/** Shown instead of a blank crash page when something fails while loading a page. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.08em] text-red-700">Something went wrong</p>
      <h1 className="text-2xl font-bold">That didn&apos;t work</h1>
      <p className="max-w-sm text-sm text-muted">Nothing you typed was lost on our side. Try again, and if it keeps happening, tell the school admin.</p>
      <div className="mt-2 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" onClick={() => (window.location.href = "/")}>Start page</Button>
      </div>
    </main>
  );
}
