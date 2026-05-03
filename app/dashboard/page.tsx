import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/Footer";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "View your Extrapify API usage, credits, and recent extractions.",
};

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <main className="container py-12 md:py-16">
        <DashboardClient />
      </main>
      <Footer />
    </div>
  );
}
