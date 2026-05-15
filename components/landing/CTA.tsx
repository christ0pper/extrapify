import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CTA() {
  return (
    <section id="cta" className="container py-24 md:py-32">
      <div className="border-gradient relative mx-auto max-w-4xl overflow-hidden rounded-2xl bg-gradient-card p-10 text-center shadow-card md:p-16">
        <div className="absolute inset-0 bg-gradient-hero opacity-60" aria-hidden />
        <div className="relative">
          <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
            Start extracting structured data in <span className="text-gradient">minutes</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            Buy one-time credit packs and receive an API key as soon as payment clears.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="#pricing"
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-md bg-gradient-accent px-6 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-90"
            >
              Get API key
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </a>
            <Link
              href="/docs"
              className="inline-flex h-11 items-center justify-center rounded-md border border-border bg-secondary/40 px-6 text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
            >
              Read the docs
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
            <span>One-time credits</span>
            <span>Instant key delivery</span>
            <span>No subscriptions</span>
          </div>
        </div>
      </div>
    </section>
  );
}
