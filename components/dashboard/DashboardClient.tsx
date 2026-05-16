"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Copy, RefreshCw, Loader2, ExternalLink } from "lucide-react";
import { pricingTiers } from "@/lib/pricing";

type Extraction = {
  id: string;
  url: string;
  status: string;
  tokens_used: number | null;
  cost_usd: number | null;
  confidence: number | null;
  created_at: string;
};

type DashboardData = {
  tier: string | null;
  requests_used: number;
  requests_limit: number;
  created_at: string;
  month: { extractions: number; cost_usd: number; tokens_used: number };
  extractions: Extraction[];
};

type DashboardClientProps = {
  initialApiKey?: string | null;
  purchaseStatus?: "success" | "pending" | "cancelled" | null;
};

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function maskKey(key: string) {
  if (!key) return "";
  const tail = key.slice(-4);
  return `sk_live_••••••••••••${tail}`;
}

export function DashboardClient({
  initialApiKey = null,
  purchaseStatus = null,
}: DashboardClientProps) {
  const [keyInput, setKeyInput] = useState(initialApiKey ?? "");
  const [apiKey, setApiKey] = useState<string | null>(initialApiKey);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [data, setData] = useState<DashboardData | null>(null);
  const [extractions, setExtractions] = useState<Extraction[]>([]);

  const [copied, setCopied] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [regenLoading, setRegenLoading] = useState(false);
  const [avgConfidence, setAvgConfidence] = useState<number | null>(null);

  async function loadDashboard(keyToUse: string) {
    setLoading(true);
    setError(null);
    try {
      const dashRes = await fetch("/api/v1/dashboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: keyToUse }),
      });

      if (dashRes.status === 404) {
        setError("API key not found.");
        setApiKey(null);
        setData(null);
        setExtractions([]);
        return;
      }
      if (!dashRes.ok) {
        throw new Error("Failed to load dashboard");
      }

      const dash = (await dashRes.json()) as DashboardData;

      setApiKey(keyToUse);
      setData(dash);
      setExtractions(dash.extractions);

      const successWithConf = dash.extractions.filter(
        (extraction) =>
          extraction.status === "success" &&
          typeof extraction.confidence === "number"
      );

      setAvgConfidence(
        successWithConf.length
          ? successWithConf.reduce(
              (total, extraction) => total + (extraction.confidence ?? 0),
              0
            ) / successWithConf.length
          : null
      );
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError, "Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialApiKey || data || loading) {
      return;
    }

    void loadDashboard(initialApiKey);
  }, [data, initialApiKey, loading]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!keyInput.trim()) return;
    await loadDashboard(keyInput.trim());
  }

  async function handleCopy() {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleRegenerate() {
    if (!apiKey) return;
    setRegenLoading(true);
    try {
      const res = await fetch("/api/v1/regenerate-key", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key: apiKey }),
      });
      if (!res.ok) throw new Error("Failed to regenerate");
      const json = await res.json();
      setKeyInput(json.api_key);
      await loadDashboard(json.api_key);
      setConfirmRegen(false);
    } catch (regenError: unknown) {
      setError(getErrorMessage(regenError, "Failed to regenerate"));
    } finally {
      setRegenLoading(false);
    }
  }

  if (!apiKey || !data) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Dashboard
        </h1>
        <p className="mt-3 text-muted-foreground">
          Enter your API key to view usage, credits, and recent extractions.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 rounded-xl border border-border/80 bg-card p-6 shadow-card"
        >
          <label
            htmlFor="api-key"
            className="font-mono text-xs uppercase tracking-widest text-muted-foreground"
          >
            API key
          </label>
          <input
            id="api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk_live_..."
            value={keyInput}
            onChange={(event) => setKeyInput(event.target.value)}
            className="mt-2 w-full rounded-md border border-border bg-secondary/40 px-3 py-2 font-mono text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary/50"
          />
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={loading || !keyInput.trim()}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-gradient-accent text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-90 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Loading...
              </>
            ) : (
              "View Dashboard"
            )}
          </button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Don't have a key?{" "}
            <Link
              href="/#pricing"
              className="text-foreground underline-offset-4 hover:underline"
            >
              Get one -&gt;
            </Link>
          </p>
        </form>
      </div>
    );
  }

  const remaining = Math.max(0, data.requests_limit - data.requests_used);
  const usedPct =
    data.requests_limit > 0
      ? Math.min(100, (data.requests_used / data.requests_limit) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {purchaseStatus && (
        <section
          className={`rounded-xl border p-4 shadow-card ${
            purchaseStatus === "success"
              ? "border-primary/30 bg-primary/10"
              : purchaseStatus === "pending"
                ? "border-border/80 bg-card"
                : "border-destructive/30 bg-destructive/10"
          }`}
        >
          <p className="text-sm text-foreground">
            {purchaseStatus === "success"
              ? "Credits added successfully to your current API key."
              : purchaseStatus === "pending"
                ? "Your payment is processing. The new credits will appear here as soon as confirmation arrives."
                : "The top-up was cancelled, so your credits were unchanged."}
          </p>
        </section>
      )}

      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {data.tier ? (
              <>
                Tier:{" "}
                <span className="font-mono text-foreground">{data.tier}</span>{" "}
                ·{" "}
              </>
            ) : null}
            Member since{" "}
            <span className="font-mono text-foreground">
              {new Date(data.created_at).toLocaleDateString()}
            </span>
          </p>
        </div>
        <button
          onClick={() => {
            setApiKey(null);
            setData(null);
            setExtractions([]);
            setKeyInput("");
          }}
          className="hidden rounded-md border border-border bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground sm:inline-flex"
        >
          Sign out
        </button>
      </div>

      <section className="rounded-xl border border-border/80 bg-card p-6 shadow-card">
        <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          API Key
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <code className="break-all rounded-md border border-border bg-secondary/40 px-3 py-2 font-mono text-sm text-foreground">
            {maskKey(apiKey)}
          </code>
          <div className="flex shrink-0 gap-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={() => setConfirmRegen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-border/80 bg-card p-6 shadow-card">
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Credits
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight">
              {remaining.toLocaleString()}
            </span>
            <span className="text-sm text-muted-foreground">
              extractions remaining
            </span>
          </div>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-gradient-accent transition-all"
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-xs text-muted-foreground">
            <span>{data.requests_used.toLocaleString()} used</span>
            <span>{data.requests_limit.toLocaleString()} total</span>
          </div>
        </section>

        <section className="rounded-xl border border-border/80 bg-card p-6 shadow-card">
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Usage this month
          </div>
          <dl className="mt-3 space-y-3">
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted-foreground">Extractions</dt>
              <dd className="font-mono text-sm text-foreground">
                {data.month.extractions.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted-foreground">Estimated cost</dt>
              <dd className="font-mono text-sm text-foreground">
                ${data.month.cost_usd.toFixed(4)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-sm text-muted-foreground">Tokens used</dt>
              <dd className="font-mono text-sm text-foreground">
                {data.month.tokens_used.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-border/60 pt-3">
              <dt className="text-sm text-muted-foreground">Avg confidence</dt>
              <dd className="font-mono text-sm text-foreground">
                {avgConfidence !== null
                  ? `${(avgConfidence * 100).toFixed(0)}%`
                  : "-"}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="rounded-xl border border-border/80 bg-card shadow-card">
        <div className="flex items-center justify-between border-b border-border/60 p-6">
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Recent extractions
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            Last {extractions.length}
          </span>
        </div>
        {extractions.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            No extractions yet. Make your first call to{" "}
            <code className="font-mono text-foreground">POST /v1/extract</code>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  <th className="px-6 py-3 font-normal">URL</th>
                  <th className="px-3 py-3 font-normal">Status</th>
                  <th className="px-3 py-3 text-right font-normal">Tokens</th>
                  <th className="px-3 py-3 text-right font-normal">Conf.</th>
                  <th className="px-6 py-3 text-right font-normal">Date</th>
                </tr>
              </thead>
              <tbody>
                {extractions.map((extraction) => (
                  <tr
                    key={extraction.id}
                    className="border-b border-border/40 last:border-0 hover:bg-secondary/30"
                  >
                    <td className="max-w-[280px] truncate px-6 py-3">
                      <a
                        href={extraction.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-foreground hover:underline"
                      >
                        <span className="truncate">{extraction.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                      </a>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] ${
                          extraction.status === "success"
                            ? "border border-primary/30 bg-primary/10 text-primary"
                            : "border border-destructive/30 bg-destructive/10 text-destructive"
                        }`}
                      >
                        {extraction.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                      {extraction.tokens_used ?? "-"}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                      {typeof extraction.confidence === "number"
                        ? `${(extraction.confidence * 100).toFixed(0)}%`
                        : "-"}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-muted-foreground">
                      {new Date(extraction.created_at).toLocaleDateString(
                        undefined,
                        {
                          month: "short",
                          day: "numeric",
                        }
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-primary/25 bg-gradient-card p-6 shadow-card">
        <div className="max-w-2xl">
          <div className="font-mono text-xs uppercase tracking-widest text-primary">
            Add more credits
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">
            Top up this API key
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Buy another credit pack and we&apos;ll automatically add it to the
            API key currently loaded in your dashboard.
          </p>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {pricingTiers.map((tier) => (
            <div
              key={tier.key}
              className={`relative rounded-2xl border p-6 transition ${
                tier.featured
                  ? "border-primary/50 bg-background/70 shadow-glow"
                  : "border-border/80 bg-background/55"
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
                <span className="text-4xl font-semibold tracking-tight">
                  ${tier.priceUsd}
                </span>
                <span className="text-sm text-muted-foreground">one-time</span>
              </div>
              <div className="mt-2 text-sm text-muted-foreground">
                <span className="font-mono text-foreground">
                  {tier.credits.toLocaleString()}
                </span>{" "}
                extractions -{" "}
                <span className="font-mono">
                  ${tier.perCallUsd.toFixed(3)}
                </span>
                /call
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
                <input type="hidden" name="existingApiKey" value={apiKey} />
                <input type="hidden" name="checkoutSource" value="dashboard" />
                <button type="submit" className="h-full w-full">
                  Add credits
                </button>
              </form>
            </div>
          ))}
        </div>
      </section>

      {confirmRegen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
          onClick={() => !regenLoading && setConfirmRegen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-card"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Regenerate API key?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Your current key will stop working immediately. Any apps or
              scripts using it will need to be updated.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setConfirmRegen(false)}
                disabled={regenLoading}
                className="rounded-md border border-border bg-secondary/40 px-4 py-2 text-sm transition hover:bg-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleRegenerate}
                disabled={regenLoading}
                className="inline-flex items-center gap-2 rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                {regenLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Regenerate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
