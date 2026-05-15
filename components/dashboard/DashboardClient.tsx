"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Copy, RefreshCw, Loader2, ExternalLink } from "lucide-react";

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

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function maskKey(key: string) {
  if (!key) return "";
  const tail = key.slice(-4);
  return `sk_live_••••••••••••${tail}`;
}

export function DashboardClient() {
  const [keyInput, setKeyInput] = useState("");
  const [apiKey, setApiKey] = useState<string | null>(null);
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
        (e) => e.status === "success" && typeof e.confidence === "number"
      );
      setAvgConfidence(
        successWithConf.length
          ? successWithConf.reduce((a, e) => a + (e.confidence ?? 0), 0) /
              successWithConf.length
          : null
      );
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to regenerate"));
    } finally {
      setRegenLoading(false);
    }
  }

  // ---------- Lookup screen ----------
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
            onChange={(e) => setKeyInput(e.target.value)}
            className="mt-2 w-full rounded-md border border-border bg-secondary/40 px-3 py-2 font-mono text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary/50"
          />
          {error && (
            <p className="mt-3 text-sm text-destructive">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading || !keyInput.trim()}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-gradient-accent text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-90 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </>
            ) : (
              "View Dashboard"
            )}
          </button>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Don't have a key?{" "}
            <Link href="/#pricing" className="text-foreground underline-offset-4 hover:underline">
              Get one →
            </Link>
          </p>
        </form>
      </div>
    );
  }

  // ---------- Dashboard ----------
  const remaining = Math.max(0, data.requests_limit - data.requests_used);
  const usedPct =
    data.requests_limit > 0
      ? Math.min(100, (data.requests_used / data.requests_limit) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {data.tier ? (
              <>
                Tier:{" "}
                <span className="font-mono text-foreground">{data.tier}</span> ·{" "}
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

      <section className="rounded-xl border border-primary/25 bg-gradient-card p-6 shadow-card">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-primary">
              Upgrade
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Upgrade to a higher plan
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Need more credits or a lower per-call cost? Move up to a larger
              credit pack from the pricing page.
            </p>
          </div>
          <Link
            href="/#pricing"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-gradient-accent px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            View upgrade options
          </Link>
        </div>
      </section>

      {/* API Key card */}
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

      {/* Credits + Usage grid */}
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
            <span>
              {data.requests_used.toLocaleString()} used
            </span>
            <span>
              {data.requests_limit.toLocaleString()} total
            </span>
          </div>
          <Link
            href="/#pricing"
            className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-md bg-foreground text-sm font-medium text-background transition hover:bg-foreground/90"
          >
            Upgrade your plan
          </Link>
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
                  : "—"}
              </dd>
            </div>
          </dl>
          <Link
            href="/#pricing"
            className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-md border border-border bg-secondary/40 text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary"
          >
            Upgrade to a higher plan
          </Link>
        </section>
      </div>

      {/* Recent extractions */}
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
                {extractions.map((e) => (
                  <tr
                    key={e.id}
                    className="border-b border-border/40 last:border-0 hover:bg-secondary/30"
                  >
                    <td className="max-w-[280px] truncate px-6 py-3">
                      <a
                        href={e.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-foreground hover:underline"
                      >
                        <span className="truncate">{e.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                      </a>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] ${
                          e.status === "success"
                            ? "border border-primary/30 bg-primary/10 text-primary"
                            : "border border-destructive/30 bg-destructive/10 text-destructive"
                        }`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                      {e.tokens_used ?? "—"}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                      {typeof e.confidence === "number"
                        ? `${(e.confidence * 100).toFixed(0)}%`
                        : "—"}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-muted-foreground">
                      {new Date(e.created_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Regenerate confirm modal */}
      {confirmRegen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
          onClick={() => !regenLoading && setConfirmRegen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">Regenerate API key?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Your current key will stop working immediately. Any apps or scripts
              using it will need to be updated.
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
