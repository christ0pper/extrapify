import type { Metadata } from 'next';
import Link from 'next/link';
import { hasCapitalAccess, isCapitalAccessConfigured } from '@/lib/capital-auth';

export const metadata: Metadata = {
  title: 'Capital',
  description: 'Private business metrics and operating dashboard.',
};

type CapitalPageProps = {
  searchParams: Promise<{
    error?: string | string[];
  }>;
};

function formatNumber(value: number) {
  return value.toLocaleString();
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function shortId(value: string | null) {
  if (!value) {
    return 'guest';
  }

  return `${value.slice(0, 8)}...`;
}

function StatCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-card">
      <div className="font-mono text-[11px] uppercase tracking-[0.32em] text-muted-foreground">
        {label}
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
        {value}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-border/80 bg-card/90 p-6 shadow-card">
      <div className="flex flex-col gap-2 border-b border-border/60 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
            {title}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function CapitalPage({ searchParams }: CapitalPageProps) {
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const isConfigured = isCapitalAccessConfigured();
  const isAuthorized = await hasCapitalAccess();

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="bg-grid absolute inset-x-0 top-0 h-[40vh] opacity-40" />
        <main className="container relative flex min-h-screen items-center justify-center py-16">
          <div className="w-full max-w-md rounded-[28px] border border-border/80 bg-card/95 p-8 shadow-card backdrop-blur">
            <div className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
              Capital
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight">
              Private operating room
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              This route is hidden behind a server-side password and an
              `httpOnly` session cookie.
            </p>

            <form action="/capital/login" method="post" className="mt-8 space-y-4">
              <div>
                <label
                  htmlFor="capital-password"
                  className="font-mono text-[11px] uppercase tracking-[0.28em] text-muted-foreground"
                >
                  Access password
                </label>
                <input
                  id="capital-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your private password"
                  className="mt-2 w-full rounded-xl border border-border bg-secondary/50 px-4 py-3 text-sm outline-none transition focus:border-primary/40"
                />
              </div>

              {error === 'invalid-password' ? (
                <p className="text-sm text-destructive">
                  The password was not accepted.
                </p>
              ) : null}

              {!isConfigured || error === 'missing-config' ? (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                  Set `CAPITAL_ACCESS_PASSWORD` in your environment before using
                  this page.
                </div>
              ) : null}

              <button
                type="submit"
                disabled={!isConfigured}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-accent text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Unlock capital
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-muted-foreground">
              <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
                Back to site
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { getCapitalMetrics } = await import('@/lib/capital-metrics');
  const metrics = await getCapitalMetrics();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-grid absolute inset-x-0 top-0 h-[46vh] opacity-35" />
      <main className="container relative py-10 md:py-14">
        <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
              Capital
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight">
              Operating dashboard
            </h1>
            <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
              A private view of customers, usage, credits, and spend. The paid
              customer count is the closest match to subscribed users because the
              product currently runs on one-time credit packs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl border border-border bg-secondary/40 px-4 text-sm text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
            >
              Public site
            </Link>
            <form action="/capital/logout" method="post">
              <button
                type="submit"
                className="inline-flex h-10 items-center rounded-xl border border-border bg-secondary/40 px-4 text-sm text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
              >
                Lock
              </button>
            </form>
          </div>
        </header>

        <Section
          title="Business snapshot"
          description="Top-line customer and revenue signals from the data that exists today."
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Customers"
              value={formatNumber(metrics.customerCount)}
              note="API key accounts created so far."
            />
            <StatCard
              label="Auth users"
              value={
                metrics.authUserCount === null
                  ? 'Unavailable'
                  : formatNumber(metrics.authUserCount)
              }
              note="Supabase Auth users in the project."
            />
            <StatCard
              label="Paid customers"
              value={formatNumber(metrics.paidCustomerCount)}
              note="Closest live proxy for subscribed people."
            />
            <StatCard
              label="Est. revenue"
              value={formatMoney(metrics.estimatedRevenueUsd)}
              note={`Tracked for ${formatNumber(metrics.revenueTrackedCustomers)} mapped customers.`}
            />
            <StatCard
              label="Revenue this month"
              value={formatMoney(metrics.estimatedRevenueThisMonthUsd)}
              note="Estimated from newly created paid accounts."
            />
            <StatCard
              label="New customers"
              value={formatNumber(metrics.newCustomersThisMonth)}
              note="Accounts created since the first day of this month."
            />
            <StatCard
              label="Active customers"
              value={formatNumber(metrics.activeCustomersLast30Days)}
              note="Customers with at least one extraction in the last 30 days."
            />
            <StatCard
              label="Credits remaining"
              value={formatNumber(metrics.totalCreditsRemaining)}
              note="Total provisioned credits minus credits used."
            />
          </div>
        </Section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Section
            title="Usage snapshot"
            description="Request volume, token flow, and actual model spend recorded on the extraction logs."
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <StatCard
                label="Total extractions"
                value={formatNumber(metrics.totalExtractions)}
                note="All logged extraction attempts."
              />
              <StatCard
                label="Success rate"
                value={formatPercent(metrics.successRate)}
                note={`${formatNumber(metrics.successfulExtractions)} success / ${formatNumber(metrics.failedExtractions)} failed / ${formatNumber(metrics.partialExtractions)} partial.`}
              />
              <StatCard
                label="Total tokens"
                value={formatNumber(metrics.totalTokens)}
                note="Combined input and output tokens across all calls."
              />
              <StatCard
                label="Tokens this month"
                value={formatNumber(metrics.tokensThisMonth)}
                note="Usage since the first day of this month."
              />
              <StatCard
                label="LLM spend"
                value={formatMoney(metrics.totalModelCostUsd)}
                note="Sum of recorded `cost_usd` from extraction logs."
              />
              <StatCard
                label="LLM spend this month"
                value={formatMoney(metrics.modelCostThisMonthUsd)}
                note="Current month only."
              />
              <StatCard
                label="Credits issued"
                value={formatNumber(metrics.totalCreditsProvisioned)}
                note="Total credits made available to customers."
              />
              <StatCard
                label="Credits used"
                value={formatNumber(metrics.totalCreditsUsed)}
                note="Sum of requests used across all API keys."
              />
              <StatCard
                label="Avg tokens / extraction"
                value={formatNumber(Math.round(metrics.averageTokensPerExtraction))}
                note={`Average credit usage per customer: ${metrics.averageCreditsUsedPerCustomer.toFixed(1)}.`}
              />
            </div>
          </Section>

          <Section
            title="Notes"
            description="Small but important caveats so the numbers stay trustworthy."
          >
            <div className="space-y-4 text-sm text-muted-foreground">
              <div className="rounded-2xl border border-border/70 bg-secondary/30 p-4">
                <p className="font-medium text-foreground">Subscriptions</p>
                <p className="mt-2">{metrics.notes.subscriptions}</p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-secondary/30 p-4">
                <p className="font-medium text-foreground">Revenue</p>
                <p className="mt-2">{metrics.notes.revenue}</p>
              </div>
            </div>
          </Section>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Section
            title="Tier mix"
            description="Plan distribution based on stored tier values and exact credit-pack matches."
          >
            <div className="space-y-3">
              {metrics.tierBreakdown.map((tier) => (
                <div
                  key={tier.label}
                  className="flex items-center justify-between rounded-2xl border border-border/70 bg-secondary/20 px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-foreground">{tier.label}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatNumber(tier.count)} accounts
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm text-foreground">
                      {formatMoney(tier.revenueUsd)}
                    </p>
                    <p className="text-xs text-muted-foreground">est. revenue</p>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="Newest customers"
            description="The latest customer records created in the `api_keys` table."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left font-mono text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
                    <th className="px-2 py-3 font-normal">Customer</th>
                    <th className="px-2 py-3 font-normal">Plan</th>
                    <th className="px-2 py-3 text-right font-normal">Usage</th>
                    <th className="px-2 py-3 text-right font-normal">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.recentCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="border-b border-border/40 last:border-0"
                    >
                      <td className="px-2 py-3">
                        <div className="font-mono text-xs text-foreground">
                          {shortId(customer.userId ?? customer.id)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {customer.revenueUsd === null
                            ? 'unmapped revenue'
                            : formatMoney(customer.revenueUsd)}
                        </div>
                      </td>
                      <td className="px-2 py-3 text-muted-foreground">
                        {customer.tierLabel}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-muted-foreground">
                        {formatNumber(customer.requestsUsed)}/
                        {formatNumber(customer.requestsLimit)}
                      </td>
                      <td className="px-2 py-3 text-right text-muted-foreground">
                        {formatDate(customer.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        <div className="mt-6">
          <Section
            title="Recent extractions"
            description="Latest calls hitting the extraction pipeline, including token and cost traces."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left font-mono text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
                    <th className="px-3 py-3 font-normal">URL</th>
                    <th className="px-3 py-3 font-normal">Customer</th>
                    <th className="px-3 py-3 font-normal">Status</th>
                    <th className="px-3 py-3 text-right font-normal">Tokens</th>
                    <th className="px-3 py-3 text-right font-normal">Cost</th>
                    <th className="px-3 py-3 text-right font-normal">Called</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.recentExtractions.map((extraction) => (
                    <tr
                      key={extraction.id}
                      className="border-b border-border/40 last:border-0 hover:bg-secondary/20"
                    >
                      <td className="max-w-[340px] px-3 py-3">
                        <a
                          href={extraction.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="line-clamp-1 text-foreground hover:underline"
                        >
                          {extraction.url}
                        </a>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-muted-foreground">
                        {shortId(extraction.apiKeyId)}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] ${
                            extraction.status === 'success'
                              ? 'border-primary/30 bg-primary/10 text-primary'
                              : extraction.status === 'failed'
                                ? 'border-destructive/30 bg-destructive/10 text-destructive'
                                : 'border-border bg-secondary/40 text-muted-foreground'
                          }`}
                        >
                          {extraction.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                        {formatNumber(extraction.tokensUsed)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-muted-foreground">
                        {formatMoney(extraction.costUsd)}
                      </td>
                      <td className="px-3 py-3 text-right text-muted-foreground">
                        {formatDateTime(extraction.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      </main>
    </div>
  );
}
