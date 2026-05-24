import { ArrowRight, FileJson, Globe, Sparkles } from "lucide-react";

const steps = [
  { icon: FileJson, label: "Define schema", sub: "Plain JSON. Any shape." },
  { icon: Globe, label: "Send URL", sub: "Any public webpage." },
  { icon: Sparkles, label: "Get JSON", sub: "Validated. Typed. Done." },
];

export function Solution() {
  return (
    <section className="container py-24 md:py-32">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">The solution</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          One endpoint. Schema in, JSON out.
        </h2>
        <p className="mt-4 text-muted-foreground">
          Extrapify handles fetching, rendering, normalization, and validation so
          your application only sees the fields it asked for.
        </p>
      </div>

      <div className="mx-auto mt-16 max-w-5xl">
        <div className="border-gradient flex flex-col items-stretch gap-4 rounded-2xl bg-gradient-card p-6 shadow-card md:flex-row md:items-center md:gap-2 md:p-8">
          {steps.map((step, index) => (
            <div key={step.label} className="flex flex-1 items-center gap-4 md:flex-col md:gap-3 md:text-center">
              <div className="flex flex-1 items-center gap-4 md:flex-col md:gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-primary shadow-glow">
                  <step.icon className="h-5 w-5" />
                </div>
                <div className="md:text-center">
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Step {index + 1}
                  </div>
                  <div className="mt-1 font-semibold">{step.label}</div>
                  <div className="mt-0.5 text-sm text-muted-foreground">{step.sub}</div>
                </div>
              </div>
              {index < steps.length - 1 && (
                <ArrowRight className="hidden h-5 w-5 shrink-0 text-muted-foreground md:block" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
