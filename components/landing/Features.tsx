import { DatabaseZap, FileJson, ShieldCheck } from "lucide-react";

const features = [
  {
    icon: FileJson,
    title: "Schema-first requests",
    body: "Describe the fields you want in JSON and keep extraction logic readable in code review.",
  },
  {
    icon: DatabaseZap,
    title: "Reliable integration surface",
    body: "Use one extraction contract across apps, background jobs, and agent workflows without building per-site adapters.",
  },
  {
    icon: ShieldCheck,
    title: "Response metadata included",
    body: "Use the returned confidence score and token usage to make downstream automation safer.",
  },
];

export function Features() {
  return (
    <section id="features" className="container py-24 md:py-32">
      <div className="mx-auto max-w-2xl text-center">
        <p className="section-label">Features</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Built for teams that want structured web context, not maintenance drag
        </h2>
        <p className="mt-4 text-muted-foreground">
          Extrapify fits cleanly into production systems that need reliable
          schema-guided extraction.
        </p>
      </div>

      <div className="mx-auto mt-14 grid max-w-5xl gap-4 md:grid-cols-3">
        {features.map(({ icon: Icon, title, body }) => (
          <article key={title} className="surface p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-secondary/60 text-primary">
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
