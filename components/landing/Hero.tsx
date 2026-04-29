import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { CodeBlock } from "../CodeBlock";

const heroSnippet = `curl -X POST https://extrapify.vercel.app/api/v1/create-key \\
  -H "x-api-key: sk_live_..." \\
  -H "content-type: application/json" \\
  -d '{
    "url": "https://news.ycombinator.com",
    "schema": {
      "stories": [{
        "title": "string",
        "url": "string",
        "points": "number"
      }]
    }
  }'`;

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-grid" aria-hidden />
      <div className="absolute inset-0 bg-gradient-hero" aria-hidden />

      <div className="container relative pt-20 pb-24 md:pt-28 md:pb-32">
        <div className="mx-auto max-w-3xl text-center">
          

          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl md:text-6xl">
            Extract structured data from any webpage with{" "}
            <span className="text-gradient">one API call</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-balance text-lg leading-relaxed text-muted-foreground">
            Define a JSON schema, send a URL, get clean structured data back.
            No HTML parsing. No prompt engineering. No flaky scrapers.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="#cta"
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-md bg-gradient-accent px-5 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-90"
            >
              Get API access
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </a>
            <Link
              href="/docs"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-secondary/40 px-5 text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
            >
              <BookOpen className="h-4 w-4" />
              View docs
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-16 max-w-3xl">
          <CodeBlock code={heroSnippet} lang="bash" filename="terminal" />
        </div>
      </div>
    </section>
  );
}
