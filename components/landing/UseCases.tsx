import { Bot, LineChart, Newspaper, Search } from "lucide-react";

const cases = [
  {
    icon: Bot,
    title: "AI agents",
    body: "Give agents reliable structured web context without bespoke parsing layers or browser orchestration.",
  },
  {
    icon: Newspaper,
    title: "News aggregators",
    body: "Pull headlines, authors, and timestamps in one consistent shape across sources.",
  },
  {
    icon: LineChart,
    title: "Financial pipelines",
    body: "Extract prices, filings, and metrics for ETLs that don't break on layout changes.",
  },
  {
    icon: Search,
    title: "Competitive intel",
    body: "Track pricing, launches, and content changes with a stable JSON contract for downstream analysis.",
  },
];

export function UseCases() {
  return (
    <section id="use-cases" className="container py-24 md:py-32">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">Use cases</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Built for production workloads
        </h2>
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cases.map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="group rounded-xl border border-border/80 bg-gradient-card p-6 transition hover:border-primary/40 hover:shadow-glow"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-secondary/60 text-primary transition group-hover:scale-105">
              <Icon className="h-4 w-4" />
            </div>
            <h3 className="mt-5 font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
