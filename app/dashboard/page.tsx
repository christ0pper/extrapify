import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import Link from "next/link";
import { Footer } from "@/components/landing/Footer";
import { SupportSection } from "@/components/landing/SupportSection";
import { parseCheckoutState } from "@/lib/checkout-state";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "View your Extrapify API usage, credits, and recent extractions.",
};

type DashboardPageProps = {
  searchParams: Promise<{
    purchase?: string | string[];
    state?: string | string[];
  }>;
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const query = await searchParams;
  const purchase = firstValue(query.purchase);
  const stateParam = firstValue(query.state);
  const checkoutState = parseCheckoutState(stateParam);
  const initialApiKey =
    checkoutState?.source === "dashboard" ? checkoutState.rawKey : null;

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
        <DashboardClient
          initialApiKey={initialApiKey}
          purchaseStatus={
            purchase === "success" || purchase === "pending" || purchase === "cancelled"
              ? purchase
              : null
          }
        />
      </main>
      <SupportSection />
      <Footer />
    </div>
  );
}
