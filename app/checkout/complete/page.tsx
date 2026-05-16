import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CheckoutKeyCard } from '@/components/checkout/CheckoutKeyCard';
import { CheckoutStatusRefresher } from '@/components/checkout/CheckoutStatusRefresher';
import {
  buildCheckoutCleanupPath,
  parseCheckoutState,
  readCheckoutStateCookie,
  serializeCheckoutState,
} from '@/lib/checkout-state';
import { getDodoClient } from '@/lib/dodo';
import { fulfillApiPlanPurchase } from '@/lib/payment-fulfillment';
import { findPricingTierByName } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';

export const metadata: Metadata = {
  title: 'Checkout Complete',
  description: 'Payment completion and API key delivery.',
};

type CompletePageProps = {
  searchParams: Promise<{
    kind?: string | string[];
    state?: string | string[];
    status?: string | string[];
    tier?: string | string[];
  }>;
};

type ApiKeyStatusRow = {
  tier: string | null;
  requests_limit: number | null;
};

const WEBHOOK_FAILURE_TIERS = new Set(['payment_failed', 'payment_cancelled']);

export default async function CheckoutCompletePage({
  searchParams,
}: CompletePageProps) {
  const query = await searchParams;
  const kind = Array.isArray(query.kind) ? query.kind[0] : query.kind;
  const stateParam = Array.isArray(query.state) ? query.state[0] : query.state;
  const status = Array.isArray(query.status) ? query.status[0] : query.status;
  const cookieState = await readCheckoutStateCookie();
  const fallbackState = parseCheckoutState(stateParam);
  const state = cookieState ?? fallbackState;

  if (kind === 'tip') {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <main className="container flex min-h-screen items-center justify-center py-16">
          <div className="max-w-xl rounded-3xl border border-border/80 bg-card p-8 text-center shadow-card">
            <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
              Thank you
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight">
              Tip checkout is complete.
            </h1>
            <p className="mt-4 text-muted-foreground">
              If the payment succeeded, thank you for supporting the developer.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-gradient-accent px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Back to home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <main className="container flex min-h-screen items-center justify-center py-16">
          <div className="max-w-xl rounded-3xl border border-border/80 bg-card p-8 text-center shadow-card">
            <h1 className="text-3xl font-semibold tracking-tight">
              Purchase state not found.
            </h1>
            <p className="mt-4 text-muted-foreground">
              If you just paid, wait a few seconds and refresh this page.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const tier = findPricingTierByName(state.tierKey);
  const isFailedStatus =
    status === 'failed' ||
    status === 'cancelled' ||
    status === 'requires_payment_method' ||
    status === 'requires_merchant_action';

  if (isFailedStatus) {
    redirect(
      buildCheckoutCleanupPath(
        `/checkout/cancel?kind=api_plan&tier=${state.tierKey}&reason=${status}&source=${state.source}&state=${encodeURIComponent(
          serializeCheckoutState(state)
        )}`
      )
    );
  }

  if (state.checkoutSessionId) {
    try {
      const dodo = getDodoClient();
      const session = await dodo.checkoutSessions.retrieve(state.checkoutSessionId);

      if (session.payment_status === 'succeeded' && tier) {
        const fulfillment = await fulfillApiPlanPurchase(
          state.apiKeyId,
          tier.key,
          tier.credits,
          state.baseRequestsLimit,
          state.checkoutSessionId,
          state.keyHash
        );

        state.apiKeyId = fulfillment.apiKeyId;
      }

      if (
        session.payment_status === 'failed' ||
        session.payment_status === 'cancelled' ||
        session.payment_status === 'requires_payment_method' ||
        session.payment_status === 'requires_merchant_action'
      ) {
        redirect(
          buildCheckoutCleanupPath(
            `/checkout/cancel?kind=api_plan&tier=${state.tierKey}&reason=${session.payment_status}&source=${state.source}&state=${encodeURIComponent(
              serializeCheckoutState(state)
            )}`
          )
        );
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to verify checkout session';
      console.error('DODO CHECKOUT VERIFY ERROR:', message);
    }
  }

  let resolvedApiKeyId = state.apiKeyId;

  if (!resolvedApiKeyId && state.keyHash) {
    const { data: keyByHash } = await supabase
      .from('api_keys')
      .select('id')
      .eq('key_hash', state.keyHash)
      .maybeSingle();

    resolvedApiKeyId = (keyByHash as { id: string } | null)?.id ?? null;
  }

  if (!resolvedApiKeyId) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <CheckoutStatusRefresher enabled />
        <main className="container flex min-h-screen items-center justify-center py-16">
          <div className="w-full max-w-2xl rounded-3xl border border-border/80 bg-card p-8 shadow-card">
            <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
              API purchase
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight">
              Finalizing your purchase.
            </h1>
            <p className="mt-4 text-muted-foreground">
              We are waiting for payment confirmation from Dodo Payments. This page will update automatically.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const { data } = await supabase
    .from('api_keys')
    .select('tier, requests_limit')
    .eq('id', resolvedApiKeyId)
    .maybeSingle();

  const keyStatus = data as ApiKeyStatusRow | null;
  const hasFailedPayment =
    typeof keyStatus?.tier === 'string' && WEBHOOK_FAILURE_TIERS.has(keyStatus.tier);

  if (hasFailedPayment) {
    redirect(
      buildCheckoutCleanupPath(
        `/checkout/cancel?kind=api_plan&tier=${state.tierKey}&reason=${
          keyStatus?.tier === 'payment_cancelled' ? 'cancelled' : 'failed'
        }&source=${state.source}&state=${encodeURIComponent(serializeCheckoutState(state))}`
      )
    );
  }

  const isFulfilled = (keyStatus?.requests_limit ?? 0) > 0;
  const encodedState = encodeURIComponent(serializeCheckoutState(state));

  if (state.source === 'dashboard') {
    redirect(
      buildCheckoutCleanupPath(
        `/dashboard?purchase=${isFulfilled ? 'success' : 'pending'}&state=${encodedState}`
      )
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <CheckoutStatusRefresher enabled={!isFulfilled} />
      <main className="container flex min-h-screen items-center justify-center py-16">
        <div className="w-full max-w-2xl rounded-3xl border border-border/80 bg-card p-8 shadow-card">
          <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
            API purchase
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">
            {isFulfilled ? 'Your API key is ready.' : 'Finalizing your purchase.'}
          </h1>
          <p className="mt-4 text-muted-foreground">
            {isFulfilled
              ? `${tier?.name ?? 'Plan'} credits are now attached to this key. Store it securely.`
              : 'We are waiting for payment confirmation from Dodo Payments. This page will update automatically.'}
          </p>

          <div className="mt-6 rounded-2xl border border-border/80 bg-secondary/25 p-5">
            <div className="text-sm text-muted-foreground">Plan</div>
            <div className="mt-1 text-lg font-medium text-foreground">
              {tier?.name ?? state.tierKey}
            </div>
          </div>

          {isFulfilled ? (
            <CheckoutKeyCard apiKey={state.rawKey} />
          ) : (
            <div className="mt-4 rounded-2xl border border-border/80 bg-secondary/25 p-5">
              <div className="text-sm text-muted-foreground">API key</div>
              <code className="mt-3 block break-all rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground">
                Waiting for payment confirmation...
              </code>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/docs"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-accent px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Read the docs
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-secondary/30 px-5 text-sm text-foreground transition hover:border-primary/40 hover:bg-secondary"
            >
              Open dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
