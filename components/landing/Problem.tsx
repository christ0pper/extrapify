import { AlertTriangle, Code2, Zap } from "lucide-react";

const problems = [
  {
    icon: Code2,
    title: "Parsing HTML is messy",
    body: "Selectors break the moment a site ships a redesign. Every target demands its own brittle parsing logic.",
  },
  {
    icon: Zap,
    title: "Raw HTML in LLMs is expensive",
    body: "Stuffing 200KB of markup into a prompt burns tokens, latency, and your budget for inconsistent results.",
  },
  {
    icon: AlertTriangle,
    title: "JSON output keeps breaking",
    body: "Models hallucinate fields, drop keys, and return malformed JSON your pipeline has to defensively parse.",
  },
];

export function Problem() {
  return (
    <section className="container py-24 md:py-32">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">The problem</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Web data extraction is still painful
        </h2>
        <p className="mt-4 text-muted-foreground">
          You shouldn&apos;t need a maintenance-heavy parsing layer or a custom
          model workflow just to turn a webpage into structured JSON.
        </p>
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl gap-px overflow-hidden rounded-xl border border-border/80 bg-border/60 sm:grid-cols-3">
        {problems.map(({ icon: Icon, title, body }) => (
          <div key={title} className="bg-card p-7">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-secondary/60 text-primary">
              <Icon className="h-4 w-4" />
            </div>
            <h3 className="mt-5 text-base font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
