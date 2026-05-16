 "use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { pricingTiers } from "@/lib/pricing";

export function Pricing() {
  const [existingApiKey, setExistingApiKey] = useState("");

  return (
    <section id="pricing" className="container py-24 md:py-32">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">Pricing</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Pay per extraction. No subscriptions.
        </h2>
        <p className="mt-4 text-muted-foreground">
          Buy credits as you need them. They never expire. One credit = one successful extraction.
        </p>
        <div className="mt-8 rounded-2xl border border-border/80 bg-card p-5 text-left shadow-card">
          <label
            htmlFor="existing-api-key"
            className="font-mono text-xs uppercase tracking-widest text-muted-foreground"
          >
            Already have an API key?
          </label>
          <p className="mt-2 text-sm text-muted-foreground">
            Add it here if you want this purchase to top up your existing credits instead of creating a new key.
          </p>
          <input
            id="existing-api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={existingApiKey}
            onChange={(event) => setExistingApiKey(event.target.value)}
            placeholder="Optional: paste your existing API key"
            className="mt-4 h-11 w-full rounded-xl border border-border/90 bg-secondary/20 px-4 font-mono text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary/50"
          />
        </div>
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl gap-4 lg:grid-cols-3">
        {pricingTiers.map((tier) => (
          <div
            key={tier.name}
            className={`relative rounded-2xl border p-7 transition ${
              tier.featured
                ? "border-primary/50 bg-gradient-card shadow-glow"
                : "border-border/80 bg-card hover:border-primary/30"
            }`}
          >
            {tier.featured && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-accent px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary-foreground">
                Most popular
              </div>
            )}
            <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
              {tier.name}
            </div>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-4xl font-semibold tracking-tight">${tier.priceUsd}</span>
              <span className="text-sm text-muted-foreground">one-time</span>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">
              <span className="font-mono text-foreground">{tier.credits.toLocaleString()}</span> extractions -{" "}
              <span className="font-mono">${tier.perCallUsd.toFixed(3)}</span>/call
            </div>

            <form
              action="/api/payments/checkout"
              method="post"
              className={`mt-6 inline-flex h-10 w-full items-center justify-center rounded-md text-sm font-medium transition ${
                tier.featured
                  ? "bg-gradient-accent text-primary-foreground hover:opacity-90"
                  : "border border-border bg-secondary/60 text-foreground hover:border-primary/40 hover:bg-secondary"
              }`}
            >
              <input type="hidden" name="purchaseKind" value="api_plan" />
              <input type="hidden" name="tierKey" value={tier.key} />
              <input type="hidden" name="existingApiKey" value={existingApiKey} />
              <button type="submit" className="h-full w-full">
                Buy credits
              </button>
            </form>

            <ul className="mt-6 space-y-2.5 border-t border-border/60 pt-6">
              {tier.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="text-muted-foreground">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="mt-8 text-center font-mono text-xs text-muted-foreground">
        Need higher volume? <a href="#cta" className="text-foreground underline-offset-4 hover:underline">Contact sales -&gt;</a>
      </p>
    </section>
  );
}
