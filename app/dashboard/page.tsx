import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import Link from "next/link";
import { Footer } from "@/components/landing/Footer";
import { SupportSection } from "@/components/landing/SupportSection";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "View your Extrapify API usage, credits, and recent extractions.",
};

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/70 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          
          <span className="font-semibold tracking-tight">Extrapify</span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <Link href="/#example" className="text-sm text-muted-foreground transition hover:text-foreground">Example</Link>
          <Link href="/#use-cases" className="text-sm text-muted-foreground transition hover:text-foreground">Use cases</Link>
          <Link href="/#pricing" className="text-sm text-muted-foreground transition hover:text-foreground">Pricing</Link>
          <Link href="/docs" className="text-sm text-muted-foreground transition hover:text-foreground">Docs</Link>
        </nav>

        <div className="flex items-center gap-2">
          
          
        </div>
      </div>
    </header>
      <main className="container py-12 md:py-16">
        <DashboardClient />
      </main>
      <SupportSection />
      <Footer />
    </div>
  );
}
