import { useMemo, useState } from "react";
import { AlertCircle, Plus, Trash2, Sparkles, ArrowUpRight } from "lucide-react";
import { CodeBlock } from "./CodeBlock";
import { cn } from "@/lib/utils";

type Lang = "curl" | "javascript" | "python";
type Mode = "single" | "list";

const BASE_URL = "https://your-api.vercel.app";
const MAX_URL = 2048;
const MAX_SCHEMA = 4000;

// Supported leaf types
const SUPPORTED_TYPES = [
  "string",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "datetime",
  "url",
] as const;
type LeafType = (typeof SUPPORTED_TYPES)[number];

const KEY_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_DEPTH = 5;
const MAX_FIELDS = 50;

// Generate a mock value for a given normalized leaf type
function mockLeaf(type: LeafType): unknown {
  switch (type) {
    case "string":
      return "example value";
    case "number":
    case "integer":
    case "float":
      return 42;
    case "boolean":
      return true;
    case "date":
    case "datetime":
      return "2025-01-01T00:00:00Z";
    case "url":
      return "https://example.com";
  }
}

// Build a mock value from a raw schema node (already structurally validated)
function mockValue(node: unknown): unknown {
  if (typeof node === "string") {
    const t = node.trim().toLowerCase();
    if (t.endsWith("[]")) {
      const inner = t.slice(0, -2) as LeafType;
      const v = mockLeaf(inner);
      return [v, v];
    }
    return mockLeaf(t as LeafType);
  }
  if (node && typeof node === "object" && !Array.isArray(node))
    return buildMockExtracted(node as Record<string, unknown>);
  return null;
}

function buildMockExtracted(schema: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) out[k] = mockValue(v);
  return out;
}

// ---- Structural validation -------------------------------------------------

interface SchemaIssue {
  path: string;
  message: string;
}

function pathLabel(path: string[]): string {
  return path.length === 0 ? "(root)" : path.join(".");
}

function validateSchemaStructure(node: unknown, path: string[], issues: SchemaIssue[]): number {
  // returns number of leaf fields found in this subtree
  if (path.length > MAX_DEPTH) {
    issues.push({
      path: pathLabel(path),
      message: `Maximum nesting depth (${MAX_DEPTH}) exceeded.`,
    });
    return 0;
  }

  if (Array.isArray(node)) {
    issues.push({
      path: pathLabel(path),
      message: `Arrays are not valid schema nodes. Use a string type like "string[]" instead.`,
    });
    return 0;
  }

  if (node === null) {
    issues.push({ path: pathLabel(path), message: "Value cannot be null." });
    return 0;
  }

  if (typeof node === "string") {
    const raw = node.trim();
    if (raw === "") {
      issues.push({ path: pathLabel(path), message: "Type string cannot be empty." });
      return 1;
    }
    // Detect mismatched / malformed array syntax
    const openCount = (raw.match(/\[/g) ?? []).length;
    const closeCount = (raw.match(/\]/g) ?? []).length;
    if (openCount !== closeCount) {
      issues.push({
        path: pathLabel(path),
        message: `Mismatched brackets in "${raw}". Use the form "type[]".`,
      });
      return 1;
    }
    if (openCount > 1) {
      issues.push({
        path: pathLabel(path),
        message: `Nested arrays are not supported ("${raw}"). Use a single "type[]".`,
      });
      return 1;
    }
    if (raw.includes("[") && !raw.endsWith("[]")) {
      issues.push({
        path: pathLabel(path),
        message: `Invalid array syntax in "${raw}". Brackets must be at the end: "type[]".`,
      });
      return 1;
    }
    const base = raw.toLowerCase().replace(/\[\]$/, "");
    if (!(SUPPORTED_TYPES as readonly string[]).includes(base)) {
      issues.push({
        path: pathLabel(path),
        message: `Unsupported type "${raw}". Allowed: ${SUPPORTED_TYPES.join(", ")} (with optional "[]").`,
      });
    }
    return 1;
  }

  if (typeof node === "object") {
    const entries = Object.entries(node as Record<string, unknown>);
    if (entries.length === 0) {
      issues.push({ path: pathLabel(path), message: "Object must have at least one field." });
      return 0;
    }
    let count = 0;
    for (const [k, v] of entries) {
      if (!KEY_REGEX.test(k)) {
        issues.push({
          path: pathLabel([...path, k]),
          message: `Invalid key "${k}". Keys must match /^[A-Za-z_][A-Za-z0-9_]*$/.`,
        });
      }
      count += validateSchemaStructure(v, [...path, k], issues);
    }
    return count;
  }

  // number, boolean, etc.
  issues.push({
    path: pathLabel(path),
    message: `Expected a type string or object, got ${typeof node}.`,
  });
  return 0;
}

// Extract a line/column hint from a JSON.parse error, when available
function jsonParseError(text: string, err: Error): string {
  const msg = err.message;
  const posMatch = msg.match(/position (\d+)/i);
  if (!posMatch) return msg;
  const pos = Number(posMatch[1]);
  const before = text.slice(0, pos);
  const line = before.split("\n").length;
  const column = pos - before.lastIndexOf("\n");
  return `${msg.replace(/\s*at position \d+/i, "")} (line ${line}, column ${column}).`;
}

// Pretty-print JSON with 2-space indent, then re-indent for nested code blocks
function indent(json: string, spaces: number): string {
  const pad = " ".repeat(spaces);
  return json
    .split("\n")
    .map((line, i) => (i === 0 ? line : pad + line))
    .join("\n");
}

interface Built {
  curl: string;
  js: string;
  py: string;
  response: string;
}

function buildSnippets(url: string, schemaText: string, mode: Mode, parsed: object): Built {
  const schemaPretty = JSON.stringify(parsed, null, 2);
  const bodyObj: Record<string, unknown> = { url, schema: parsed };
  if (mode === "list") bodyObj.mode = "list";
  const bodyPretty = JSON.stringify(bodyObj, null, 2);

  const curl = `curl -X POST ${BASE_URL}/api/v1/extract \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: sk_live_..." \\
  -d '${indent(bodyPretty, 2)}'`;

  const js = `const res = await fetch("${BASE_URL}/api/v1/extract", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": process.env.EXTRACT_API_KEY,
  },
  body: JSON.stringify(${indent(bodyPretty, 2)}),
});

const data = await res.json();
console.log(data.extracted);`;

  const py = `import os, requests

res = requests.post(
    "${BASE_URL}/api/v1/extract",
    headers={
        "Content-Type": "application/json",
        "x-api-key": os.environ["EXTRACT_API_KEY"],
    },
    json=${indent(bodyPretty, 4)},
)

print(res.json()["extracted"])`;

  // Mock response
  const extracted = buildMockExtracted(parsed as Record<string, unknown>);
  const responseObj = {
    extracted: mode === "list" ? [extracted, extracted] : extracted,
    confidence: 0.97,
    tokens_used: 128,
  };
  const response = JSON.stringify(responseObj, null, 2);

  return { curl, js, py, response };
}

// ---- Templates -------------------------------------------------------------

interface Template {
  id: string;
  label: string;
  description: string;
  url: string;
  mode: Mode;
  schema: Record<string, string>;
}

const TEMPLATES: Template[] = [
  {
    id: "article",
    label: "Blog article",
    description: "Title, author, body, publish date.",
    url: "https://example.com/blog/article",
    mode: "single",
    schema: {
      title: "string",
      author: "string",
      published_at: "date",
      tags: "string[]",
    },
  },
  {
    id: "product",
    label: "E-commerce product",
    description: "Name, price, stock, image gallery.",
    url: "https://example.com/products/widget",
    mode: "single",
    schema: {
      name: "string",
      price: "number",
      currency: "string",
      in_stock: "boolean",
      images: "url[]",
    },
  },
  {
    id: "listing",
    label: "Search results",
    description: "Array of items with title and link.",
    url: "https://example.com/search?q=laptops",
    mode: "list",
    schema: {
      title: "string",
      url: "url",
      price: "number",
    },
  },
  {
    id: "job",
    label: "Job posting",
    description: "Role, company, location, salary.",
    url: "https://example.com/jobs/123",
    mode: "single",
    schema: {
      title: "string",
      company: "string",
      location: "string",
      remote: "boolean",
      salary_min: "number",
      salary_max: "number",
      posted_at: "date",
    },
  },
];

const DEFAULT_SCHEMA = JSON.stringify(TEMPLATES[0].schema, null, 2);

// ---- Field builder helpers -------------------------------------------------

interface BuilderField {
  key: string;
  base: LeafType;
  isArray: boolean;
}

// Try to convert the JSON text into a flat list of fields. Returns null if
// the schema contains nested objects (in that case, builder is hidden and
// users edit JSON directly).
function schemaTextToFields(text: string): BuilderField[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const out: BuilderField[] = [];
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v !== "string") return null; // nested objects → bail
    const raw = v.trim().toLowerCase();
    const isArray = raw.endsWith("[]");
    const base = (isArray ? raw.slice(0, -2) : raw) as LeafType;
    if (!(SUPPORTED_TYPES as readonly string[]).includes(base)) return null;
    out.push({ key: k, base, isArray });
  }
  return out;
}

function fieldsToSchemaText(fields: BuilderField[]): string {
  const obj: Record<string, string> = {};
  for (const f of fields) {
    if (!f.key.trim()) continue;
    obj[f.key] = f.isArray ? `${f.base}[]` : f.base;
  }
  return JSON.stringify(obj, null, 2);
}

export function Playground() {
  const [url, setUrl] = useState("https://example.com/blog/article");
  const [schemaText, setSchemaText] = useState(DEFAULT_SCHEMA);
  const [mode, setMode] = useState<Mode>("single");
  const [tab, setTab] = useState<Lang>("curl");
  const [activeTemplate, setActiveTemplate] = useState<string | null>("article");

  // Derived: try to represent the current schema as a flat field list.
  // null = schema has nested objects or invalid JSON → builder is disabled.
  const builderFields = useMemo(() => schemaTextToFields(schemaText), [schemaText]);

  function applyTemplate(t: Template) {
    setUrl(t.url);
    setMode(t.mode);
    setSchemaText(JSON.stringify(t.schema, null, 2));
    setActiveTemplate(t.id);
  }

  function updateFields(next: BuilderField[]) {
    setSchemaText(fieldsToSchemaText(next));
    setActiveTemplate(null);
  }

  function addField() {
    if (!builderFields) return;
    const used = new Set(builderFields.map((f) => f.key));
    let i = builderFields.length + 1;
    let key = `field_${i}`;
    while (used.has(key)) {
      i += 1;
      key = `field_${i}`;
    }
    updateFields([...builderFields, { key, base: "string", isArray: false }]);
  }

  function removeField(index: number) {
    if (!builderFields) return;
    updateFields(builderFields.filter((_, i) => i !== index));
  }

  function patchField(index: number, patch: Partial<BuilderField>) {
    if (!builderFields) return;
    updateFields(builderFields.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  // Validate URL
  const urlError = useMemo(() => {
    const v = url.trim();
    if (!v) return "URL is required.";
    if (v.length > MAX_URL) return `URL must be under ${MAX_URL} characters.`;
    try {
      const u = new URL(v);
      if (u.protocol !== "http:" && u.protocol !== "https:")
        return "URL must use http or https.";
    } catch {
      return "Invalid URL.";
    }
    return null;
  }, [url]);

  // Validate + parse schema
  const { parsed, schemaIssues } = useMemo(() => {
    const issues: SchemaIssue[] = [];
    if (schemaText.trim() === "") {
      issues.push({ path: "(root)", message: "Schema is required." });
      return { parsed: null, schemaIssues: issues };
    }
    if (schemaText.length > MAX_SCHEMA) {
      issues.push({
        path: "(root)",
        message: `Schema must be under ${MAX_SCHEMA} characters.`,
      });
      return { parsed: null, schemaIssues: issues };
    }
    let p: unknown;
    try {
      p = JSON.parse(schemaText);
    } catch (e) {
      issues.push({ path: "(root)", message: jsonParseError(schemaText, e as Error) });
      return { parsed: null, schemaIssues: issues };
    }
    if (!p || typeof p !== "object" || Array.isArray(p)) {
      issues.push({ path: "(root)", message: "Schema must be a JSON object." });
      return { parsed: null, schemaIssues: issues };
    }
    const totalFields = validateSchemaStructure(p, [], issues);
    if (totalFields > MAX_FIELDS) {
      issues.push({
        path: "(root)",
        message: `Schema has ${totalFields} fields. Max ${MAX_FIELDS}.`,
      });
    }
    return {
      parsed: issues.length === 0 ? (p as object) : null,
      schemaIssues: issues,
    };
  }, [schemaText]);

  const built = useMemo(() => {
    if (urlError || schemaIssues.length > 0 || !parsed) return null;
    return buildSnippets(url.trim(), schemaText, mode, parsed);
  }, [url, schemaText, mode, parsed, urlError, schemaIssues]);

  return (
    <div className="space-y-6">
      {/* Templates */}
      <div className="rounded-xl border border-border/60 bg-gradient-card p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Templates
          </span>
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t)}
              title={t.description}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs transition",
                activeTemplate === t.id
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "border-border/60 bg-secondary/40 text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inputs */}
      <div className="rounded-xl border border-border/60 bg-gradient-card p-5 shadow-card">
        <div className="grid gap-5 md:grid-cols-2">
          {/* URL + mode */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="pg-url"
                className="mb-1.5 block font-mono text-xs uppercase tracking-wider text-muted-foreground"
              >
                URL
              </label>
              <input
                id="pg-url"
                type="url"
                value={url}
                maxLength={MAX_URL}
                onChange={(e) => setUrl(e.target.value)}
                spellCheck={false}
                className={cn(
                  "w-full rounded-md border bg-background/60 px-3 py-2 font-mono text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:ring-2",
                  urlError
                    ? "border-destructive/60 focus:ring-destructive/40"
                    : "border-border/60 focus:border-primary/50 focus:ring-primary/20",
                )}
                placeholder="https://example.com"
              />
              {urlError && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {urlError}
                </p>
              )}
            </div>

            <div>
              <span className="mb-1.5 block font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Mode
              </span>
              <div className="inline-flex rounded-lg border border-border/60 bg-secondary/40 p-1">
                {(["single", "list"] as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={cn(
                      "rounded-md px-3 py-1.5 font-mono text-xs transition",
                      mode === m
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {mode === "single"
                  ? "Returns one object matching the schema."
                  : "Returns an array of objects (e.g. for listings)."}
              </p>
            </div>
          </div>

          {/* Schema */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Fields
              </span>
              {builderFields && (
                <button
                  type="button"
                  onClick={addField}
                  disabled={builderFields.length >= MAX_FIELDS}
                  className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-1 text-xs text-muted-foreground transition hover:border-primary/50 hover:text-foreground disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                  Add field
                </button>
              )}
            </div>

            {builderFields ? (
              <div className="space-y-2">
                {builderFields.length === 0 && (
                  <p className="rounded-md border border-dashed border-border/60 bg-secondary/20 p-3 text-center text-xs text-muted-foreground">
                    No fields. Add one or pick a template above.
                  </p>
                )}
                {builderFields.map((f, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-[minmax(0,1fr)_120px_auto_auto] items-center gap-2"
                  >
                    <input
                      value={f.key}
                      onChange={(e) => patchField(i, { key: e.target.value })}
                      placeholder="field_name"
                      spellCheck={false}
                      className="w-full rounded-md border border-border/60 bg-background/60 px-2.5 py-1.5 font-mono text-xs text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
                    />
                    <select
                      value={f.base}
                      onChange={(e) =>
                        patchField(i, { base: e.target.value as LeafType })
                      }
                      className="w-full rounded-md border border-border/60 bg-background/60 px-2 py-1.5 font-mono text-xs text-foreground outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
                    >
                      {SUPPORTED_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background/60 px-2 py-1.5 font-mono text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={f.isArray}
                        onChange={(e) => patchField(i, { isArray: e.target.checked })}
                        className="h-3 w-3 accent-primary"
                      />
                      array
                    </label>
                    <button
                      type="button"
                      onClick={() => removeField(i)}
                      aria-label={`Remove ${f.key}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/60 bg-background/60 text-muted-foreground transition hover:border-destructive/60 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-border/60 bg-secondary/20 p-3 text-xs text-muted-foreground">
                Field builder is disabled while the schema contains nested objects or
                invalid JSON. Edit the JSON below directly.
              </p>
            )}

            <label
              htmlFor="pg-schema"
              className="mt-2 block font-mono text-xs uppercase tracking-wider text-muted-foreground"
            >
              Schema (JSON)
            </label>
            <textarea
              id="pg-schema"
              value={schemaText}
              maxLength={MAX_SCHEMA}
              onChange={(e) => {
                setSchemaText(e.target.value);
                setActiveTemplate(null);
              }}
              spellCheck={false}
              rows={8}
              className={cn(
                "w-full resize-y rounded-md border bg-background/60 px-3 py-2 font-mono text-[13px] leading-relaxed text-foreground outline-none transition focus:ring-2",
                schemaIssues.length > 0
                  ? "border-destructive/60 focus:ring-destructive/40"
                  : "border-border/60 focus:border-primary/50 focus:ring-primary/20",
              )}
            />
            {schemaIssues.length > 0 ? (
              <ul className="mt-1.5 space-y-1">
                {schemaIssues.map((issue, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-1.5 text-xs text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <code className="font-mono text-destructive/80">{issue.path}</code>
                      <span className="mx-1.5 text-destructive/50">·</span>
                      <span>{issue.message}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Field types: <code className="font-mono text-foreground">string</code>,{" "}
                <code className="font-mono text-foreground">number</code>,{" "}
                <code className="font-mono text-foreground">boolean</code>,{" "}
                <code className="font-mono text-foreground">date</code>,{" "}
                <code className="font-mono text-foreground">url</code>, or array variants like{" "}
                <code className="font-mono text-foreground">string[]</code>. Nest objects up to{" "}
                {MAX_DEPTH} levels.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Deep links into API reference */}
      <div className="rounded-xl border border-border/60 bg-secondary/30 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
          <span className="font-mono uppercase tracking-wider text-muted-foreground">
            Reference
          </span>
          <RefLink href="#ref-endpoint">
            <span className="font-mono text-[hsl(var(--code-method))]">POST</span>
            <span className="font-mono">/api/v1/extract</span>
          </RefLink>
          <span className="text-border">·</span>
          <RefLink href="#ref-x-api-key">x-api-key</RefLink>
          <RefLink href="#ref-Content-Type">Content-Type</RefLink>
          <span className="text-border">·</span>
          <RefLink href="#ref-url">url</RefLink>
          <RefLink href="#ref-schema">schema</RefLink>
          {mode === "list" && <RefLink href="#ref-mode">mode</RefLink>}
        </div>
      </div>

      {/* Output */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Request
            </h3>
            <div className="inline-flex rounded-lg border border-border/60 bg-secondary/40 p-1">
              {(["curl", "javascript", "python"] as Lang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setTab(l)}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-mono text-xs transition",
                    tab === l
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          {built ? (
            <>
              {tab === "curl" && (
                <CodeBlock code={built.curl} lang="bash" filename="extract.sh" />
              )}
              {tab === "javascript" && (
                <CodeBlock code={built.js} lang="ts" filename="extract.ts" />
              )}
              {tab === "python" && (
                <CodeBlock code={built.py} lang="ts" filename="extract.py" />
              )}
            </>
          ) : (
            <EmptyState message="Fix the input errors above to generate a request." />
          )}
        </div>

        <div className="space-y-3">
          <div className="flex h-[34px] items-center">
            <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Mock response
            </h3>
          </div>
          {built ? (
            <CodeBlock code={built.response} lang="json" filename="response.json" />
          ) : (
            <EmptyState message="The response shape will appear here." />
          )}
        </div>
      </div>
    </div>
  );
}

function RefLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-1 font-mono text-xs text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
    >
      <span className="inline-flex items-center gap-1">{children}</span>
      <ArrowUpRight className="h-3 w-3 opacity-60" />
    </a>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-border/60 bg-secondary/20 p-6 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
