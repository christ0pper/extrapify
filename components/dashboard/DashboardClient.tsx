"use client";

import {
  useEffect,
  useEffectEvent,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { Copy, ExternalLink, Loader2 } from "lucide-react";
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
  key_suffix: string;
  month: { extractions: number; cost_usd: number; tokens_used: number };
  extractions: Extraction[];
};

type DashboardClientProps = {
  purchaseStatus?: "success" | "pending" | "cancelled" | null;
};

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function maskKey(keySuffix: string, hasRawKey: boolean) {
  return hasRawKey
    ? `sk_live_****************${keySuffix}`
    : `sk_live_(hidden-in-session)****${keySuffix}`;
}

export function DashboardClient({
  purchaseStatus = null,
}: DashboardClientProps) {
  const [keyInput, setKeyInput] = useState("");
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [extractions, setExtractions] = useState<Extraction[]>([]);

  const [copied, setCopied] = useState(false);
  const [avgConfidence, setAvgConfidence] = useState<number | null>(null);

  function applyDashboardData(dashboard: DashboardData) {
    setData(dashboard);
    setExtractions(dashboard.extractions);

    const successWithConf = dashboard.extractions.filter(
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
  }

  const restoreSession = useEffectEvent(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/v1/dashboard/session", {
        credentials: "same-origin",
      });

      if (response.status === 401) {
        setData(null);
        setExtractions([]);
        setApiKey(null);
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to restore dashboard session");
      }

      const payload = (await response.json()) as {
        authenticated: boolean;
        dashboard?: DashboardData;
      };

      if (!payload.authenticated || !payload.dashboard) {
        setData(null);
        setExtractions([]);
        setApiKey(null);
        return;
      }

      applyDashboardData(payload.dashboard);
    } catch (sessionError: unknown) {
      setError(getErrorMessage(sessionError, "Something went wrong"));
    } finally {
      setLoading(false);
      setSessionChecked(true);
    }
  });

  useEffect(() => {
    if (sessionChecked) {
      return;
    }

    const timer = window.setTimeout(() => {
      void restoreSession();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [sessionChecked]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const normalizedKey = keyInput.trim();

    if (!normalizedKey) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/v1/dashboard/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ key: normalizedKey }),
      });

      if (response.status === 404) {
        setError("API key not found.");
        setApiKey(null);
        setData(null);
        setExtractions([]);
        return;
      }

      if (response.status === 429) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error ?? "Too many login attempts. Please try again later.");
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to load dashboard");
      }

      const payload = (await response.json()) as {
        authenticated: boolean;
        dashboard?: DashboardData;
      };

      if (!payload.authenticated || !payload.dashboard) {
        throw new Error("Dashboard session could not be created");
      }

      setApiKey(normalizedKey);
      setKeyInput("");
      applyDashboardData(payload.dashboard);
    } catch (loadError: unknown) {
      setError(getErrorMessage(loadError, "Something went wrong"));
    } finally {
      setLoading(false);
      setSessionChecked(true);
    }
  }

  async function handleCopy() {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleSignOut() {
    setLoading(true);
    setError(null);

    try {
      await fetch("/api/v1/dashboard/session", {
        method: "DELETE",
        credentials: "same-origin",
      });
    } catch {
      // Best-effort session teardown.
    } finally {
      setApiKey(null);
      setData(null);
      setExtractions([]);
      setKeyInput("");
      setLoading(false);
      setSessionChecked(true);
    }
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Dashboard
        </h1>
        <p className="mt-3 text-muted-foreground">
          Enter your API key once to create a secure dashboard session for usage,
          credits, and billing activity.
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
            Don&apos;t have a key?{" "}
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
          onClick={() => void handleSignOut()}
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
            {maskKey(data.key_suffix, Boolean(apiKey))}
          </code>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              onClick={handleCopy}
              disabled={!apiKey}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied" : "Copy"}
            </button>
            <p className="max-w-[240px] text-right text-[11px] text-muted-foreground">
              {apiKey
                ? "Raw key copy stays available in this tab only."
                : "For safety, the raw key is not restored from the server after sign-in."}
            </p>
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
            Buy another credit pack and we&apos;ll attach it to the API key in
            your authenticated dashboard session.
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
                <input type="hidden" name="checkoutSource" value="dashboard" />
                <button type="submit" className="h-full w-full">
                  Add credits
                </button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
