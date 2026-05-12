import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CodeBlock } from "@/components/CodeBlock";
import { cn } from "@/lib/utils";
import { DocsCodeExamples } from "./DocsCodeExamples";
import { DocsPlayground } from "./DocsPlayground";
import { SupportSection } from "./SupportSection";

const sections = [
  { id: "quick-start", label: "Quick start" },
  { id: "playground", label: "Try it" },
  { id: "reference", label: "API reference" },
  { id: "examples", label: "Code examples" },
  { id: "errors", label: "Error handling" },
  { id: "notes", label: "Notes & limits" },
];

const createKey = `curl -X POST https://extrapify.com/api/v1/create-key`;

const createKeyResp = `{
  "api_key": "sk_live_a1b2c3d4e5f6g7h8i9j0",
  "message": "Store this key securely. It will not be shown again."
}`;

const extractCurl = `curl -X POST https://extrapify.com/api/v1/extract \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: sk_live_..." \\
  -d '{
    "url": "https://example.com",
    "schema": { "title": "string" }
  }'`;

const extractResp = `{
  "extracted": {
    "title": "Example Domain"
  },
  "confidence": 1,
  "tokens_used": 104
}`;

const schemaExample = `{
  "title": "string",
  "author": "string",
  "published_at": "string",
  "tags": "string[]"
}`;

const jsExample = `const res = await fetch("https://extrapify.com/api/v1/extract", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": process.env.EXTRACT_API_KEY,
  },
  body: JSON.stringify({
    url: "https://example.com",
    schema: { title: "string", author: "string" },
  }),
});

const data = await res.json();
console.log(data.extracted);`;

const pyExample = `import os, requests

res = requests.post(
    "https://extrapify.com/api/v1/extract",
    headers={
        "Content-Type": "application/json",
        "x-api-key": os.environ["EXTRACT_API_KEY"],
    },
    json={
        "url": "https://example.com",
        "schema": {"title": "string", "author": "string"},
    },
)

print(res.json()["extracted"])`;

const errors: { code: string; name: string; desc: string }[] = [
  {
    code: "401",
    name: "Invalid API key",
    desc: "Missing or malformed x-api-key header.",
  },
  {
    code: "402",
    name: "Credits exhausted",
    desc: "Your plan has no remaining extractions.",
  },
  {
    code: "422",
    name: "Invalid schema",
    desc: "Schema is not a valid JSON object of typed fields.",
  },
  {
    code: "429",
    name: "Too many requests",
    desc: "You exceeded the per-minute rate limit.",
  },
  {
    code: "500",
    name: "Internal server error",
    desc: "Something went wrong on our side. Retry with backoff.",
  },
];

export function DocsPageClient() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="font-semibold tracking-tight">Extrapify</span>
            <span className="ml-2 rounded-md border border-border/60 bg-secondary/50 px-2 py-0.5 font-mono text-xs text-muted-foreground">
              docs
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to site
          </Link>
        </div>
      </header>

      <div className="container grid gap-10 py-12 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14 lg:py-16">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 space-y-1">
            <p className="px-3 pb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
              On this page
            </p>
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="block rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-secondary/50 hover:text-foreground"
              >
                {section.label}
              </a>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-20">
          <section>
            <p className="font-mono text-xs uppercase tracking-wider text-primary">
              Documentation
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
              Extrapify Docs
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              Extract structured JSON from any webpage using a schema. One
              endpoint, predictable output, no parsing logic.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="rounded-md border border-border/60 bg-secondary/50 px-2 py-1 text-muted-foreground">
                v1
              </span>
              <span className="rounded-md border border-border/60 bg-secondary/50 px-2 py-1 text-muted-foreground">
                Base URL: https://extrapify.com
              </span>
            </div>
          </section>

          <section id="quick-start" className="scroll-mt-24 space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Quick start
              </h2>
              <p className="mt-2 text-muted-foreground">
                Two requests and you have structured data. No SDK required.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 font-mono text-xs text-primary ring-1 ring-primary/30">
                  1
                </span>
                <h3 className="text-base font-medium">
                  Get an API key{" "}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">
                    POST /api/v1/create-key
                  </span>
                </h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <CodeBlock code={createKey} lang="bash" filename="request.sh" />
                <CodeBlock
                  code={createKeyResp}
                  lang="json"
                  filename="response.json"
                />
              </div>
            </div>

            <div className="space-y-4 pt-4">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 font-mono text-xs text-primary ring-1 ring-primary/30">
                  2
                </span>
                <h3 className="text-base font-medium">
                  Extract data{" "}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">
                    POST /api/v1/extract
                  </span>
                </h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <CodeBlock
                  code={extractCurl}
                  lang="bash"
                  filename="extract.sh"
                />
                <CodeBlock
                  code={extractResp}
                  lang="json"
                  filename="response.json"
                />
              </div>
            </div>
          </section>

          <section id="playground" className="scroll-mt-24 space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Try it</h2>
              <p className="mt-2 text-muted-foreground">
                Edit the URL and schema - we&apos;ll generate the matching
                request and a mock response shape.
              </p>
            </div>
            <DocsPlayground />
          </section>

          <section id="reference" className="scroll-mt-24 space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                API reference
              </h2>
              <p className="mt-2 text-muted-foreground">
                A single endpoint to learn.
              </p>
            </div>

            <div
              id="ref-endpoint"
              className="scroll-mt-24 rounded-xl border border-border/60 bg-gradient-card p-5 shadow-card"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary/15 px-2 py-1 font-mono text-xs font-semibold text-primary">
                  POST
                </span>
                <code className="font-mono text-sm">/api/v1/extract</code>
              </div>
            </div>

            <ParamsTable
              title="Headers"
              rows={[
                {
                  name: "x-api-key",
                  type: "string",
                  required: true,
                  desc: "Your secret API key.",
                },
                {
                  name: "Content-Type",
                  type: "string",
                  required: true,
                  desc: "Must be application/json.",
                },
              ]}
            />

            <ParamsTable
              title="Body"
              rows={[
                {
                  name: "url",
                  type: "string",
                  required: true,
                  desc: "The page to extract from.",
                },
                {
                  name: "schema",
                  type: "object",
                  required: true,
                  desc: "Map of field names to types (string, number, boolean, string[], ...).",
                },
                {
                  name: "mode",
                  type: '"single" | "list"',
                  required: false,
                  desc: "Return one object or a list of objects. Defaults to single.",
                },
              ]}
            />

            <div className="space-y-3">
              <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Example schema
              </h3>
              <CodeBlock
                code={schemaExample}
                lang="json"
                filename="schema.json"
              />
            </div>
          </section>

          <section id="examples" className="scroll-mt-24 space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Code examples
              </h2>
              <p className="mt-2 text-muted-foreground">
                Drop-in snippets for the basics.
              </p>
            </div>

            <DocsCodeExamples
              curl={extractCurl}
              js={jsExample}
              py={pyExample}
            />
          </section>

          <section id="errors" className="scroll-mt-24 space-y-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Error handling
              </h2>
              <p className="mt-2 text-muted-foreground">
                Standard HTTP status codes. The body always includes{" "}
                <code className="font-mono text-xs text-foreground">
                  {"{ error: string }"}
                </code>
                .
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-border/60 bg-gradient-card shadow-card">
              <div className="grid grid-cols-[80px_minmax(140px,200px)_1fr] border-b border-border/60 bg-secondary/40 px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <span>Code</span>
                <span>Name</span>
                <span>Description</span>
              </div>
              {errors.map((error, index) => (
                <div
                  key={error.code}
                  className={cn(
                    "grid grid-cols-[80px_minmax(140px,200px)_1fr] items-start px-5 py-3 text-sm",
                    index !== errors.length - 1 && "border-b border-border/40",
                  )}
                >
                  <span className="font-mono text-destructive">
                    {error.code}
                  </span>
                  <span className="font-medium">{error.name}</span>
                  <span className="text-muted-foreground">{error.desc}</span>
                </div>
              ))}
            </div>
          </section>

          <section id="notes" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">
              Notes & limitations
            </h2>
            <ul className="space-y-2 text-muted-foreground">
              <li className="flex gap-3">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Works best on static HTML pages and server-rendered content.
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Some JavaScript-heavy sites may not render fully yet - headless
                rendering is on the roadmap.
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Responses are generated using an LLM. Use the{" "}
                <code className="font-mono text-xs text-foreground">
                  confidence
                </code>{" "}
                field to gate downstream logic.
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                Default rate limit: 60 requests per minute per API key.
              </li>
            </ul>
          </section>

          <div className="pt-8">
            <SupportSection compact />
          </div>

          <footer className="border-t border-border/40 pt-8">
            <p className="mt-6 text-sm text-muted-foreground">
              Need something else? Review our{" "}
              <Link
                href="/terms"
                className="text-foreground underline-offset-4 hover:underline"
              >
                Terms and Conditions
              </Link>{" "}
              or email{" "}
              <a
                href="mailto:contact@extrapify.com"
                className="text-foreground underline-offset-4 hover:underline"
              >
                contact@extrapify.com
              </a>
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}

interface Row {
  name: string;
  type: string;
  required: boolean;
  desc: string;
}

function ParamsTable({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="space-y-3">
      <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      <div className="overflow-hidden rounded-xl border border-border/60 bg-gradient-card shadow-card">
        {rows.map((row, index) => (
          <div
            key={row.name}
            id={`ref-${row.name}`}
            className={cn(
              "group grid scroll-mt-24 gap-1 px-5 py-3.5 sm:grid-cols-[minmax(140px,200px)_1fr] sm:gap-6",
              index !== rows.length - 1 && "border-b border-border/40",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`#ref-${row.name}`}
                className="font-mono text-sm text-foreground transition hover:text-primary"
              >
                {row.name}
              </a>
              <a
                href={`#ref-${row.name}`}
                aria-label={`Anchor link to ${row.name}`}
                className="font-mono text-xs text-muted-foreground/40 opacity-0 transition group-hover:opacity-100 hover:text-primary"
              >
                #
              </a>
              <span className="font-mono text-xs text-[hsl(var(--code-property))]">
                {row.type}
              </span>
              {row.required ? (
                <span className="rounded-sm bg-destructive/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-destructive">
                  required
                </span>
              ) : (
                <span className="rounded-sm bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  optional
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{row.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
