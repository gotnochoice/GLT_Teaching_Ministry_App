import type { Metadata } from "next";
import { Sora } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { APP_NAME } from "@/lib/utils";

// Sora: the shared GLT typeface (also used by GLT Ife Records).
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Discipleship classes, assessments and progress for our church family.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sora.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
