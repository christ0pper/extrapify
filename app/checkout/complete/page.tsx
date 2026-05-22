import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect, unstable_rethrow } from 'next/navigation';
import { CheckoutKeyCard } from '@/components/checkout/CheckoutKeyCard';
import { CheckoutStatusRefresher } from '@/components/checkout/CheckoutStatusRefresher';
import {
  buildCheckoutCleanupPath,
  getCheckoutSessionRawKey,
  getCheckoutSessionRecord,
  markCheckoutSessionRevealed,
  readCheckoutAccessCookie,
  updateCheckoutSessionStatus,
} from '@/lib/checkout-session';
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
  }>;
};

type ApiKeyStatusRow = {
  requests_limit: number | null;
  tier: string | null;
};

const WEBHOOK_FAILURE_TIERS = new Set(['payment_failed', 'payment_cancelled']);

export default async function CheckoutCompletePage({
  searchParams,
}: CompletePageProps) {
  const query = await searchParams;
  const kind = Array.isArray(query.kind) ? query.kind[0] : query.kind;
  const accessCookie = await readCheckoutAccessCookie();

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

  if (!accessCookie) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <main className="container flex min-h-screen items-center justify-center py-16">
          <div className="max-w-xl rounded-3xl border border-border/80 bg-card p-8 text-center shadow-card">
            <h1 className="text-3xl font-semibold tracking-tight">
              Secure checkout session not found.
            </h1>
            <p className="mt-4 text-muted-foreground">
              Re-open the checkout completion page in the original browser session to
              finish delivery safely.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const checkoutSession = await getCheckoutSessionRecord(accessCookie.sessionId);

  if (!checkoutSession) {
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

  const tier = findPricingTierByName(checkoutSession.tier_key);

  if (!tier) {
    redirect(buildCheckoutCleanupPath('/checkout/cancel?kind=api_plan&reason=unknown-tier'));
  }

  try {
    const dodo = getDodoClient();
    const session = await dodo.checkoutSessions.retrieve(checkoutSession.checkout_session_id);
    const paymentStatus = session.payment_status ?? 'processing';

    if (
      paymentStatus === 'failed' ||
      paymentStatus === 'cancelled' ||
      paymentStatus === 'requires_payment_method' ||
      paymentStatus === 'requires_merchant_action'
    ) {
      await updateCheckoutSessionStatus(checkoutSession.checkout_session_id, paymentStatus);
      redirect(
        buildCheckoutCleanupPath(
          `/checkout/cancel?kind=api_plan&tier=${checkoutSession.tier_key}&reason=${paymentStatus}&source=${checkoutSession.source}`
        )
      );
    }

    if (paymentStatus === 'succeeded') {
      await updateCheckoutSessionStatus(checkoutSession.checkout_session_id, 'succeeded');
      const fulfillment = await fulfillApiPlanPurchase(
        checkoutSession.api_key_id,
        tier.key,
        tier.credits,
        checkoutSession.base_requests_limit ?? 0,
        checkoutSession.checkout_session_id,
        checkoutSession.key_hash
      );

      if (fulfillment.apiKeyId && fulfillment.apiKeyId !== checkoutSession.api_key_id) {
        checkoutSession.api_key_id = fulfillment.apiKeyId;
      }
    }
  } catch (error: unknown) {
    unstable_rethrow(error);
    console.error(
      'DODO CHECKOUT VERIFY ERROR:',
      error instanceof Error ? error.message : 'Unknown error'
    );
  }

  let resolvedApiKeyId = checkoutSession.api_key_id;

  if (!resolvedApiKeyId && checkoutSession.key_hash) {
    const { data: keyByHash } = await supabase
      .from('api_keys')
      .select('id')
      .eq('key_hash', checkoutSession.key_hash)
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
              We are waiting for payment confirmation from Dodo Payments. This page
              will update automatically.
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
        `/checkout/cancel?kind=api_plan&tier=${checkoutSession.tier_key}&reason=${
          keyStatus?.tier === 'payment_cancelled' ? 'cancelled' : 'failed'
        }&source=${checkoutSession.source}`
      )
    );
  }

  const isFulfilled = (keyStatus?.requests_limit ?? 0) > 0;
  const rawKey = getCheckoutSessionRawKey(checkoutSession, accessCookie);

  if (isFulfilled && rawKey) {
    await markCheckoutSessionRevealed(checkoutSession.checkout_session_id);
  }

  if (checkoutSession.source === 'dashboard') {
    redirect(
      buildCheckoutCleanupPath(`/dashboard?purchase=${isFulfilled ? 'success' : 'pending'}`)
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
              ? `${tier.name} credits are now attached to this key. Store it securely.`
              : 'We are waiting for payment confirmation from Dodo Payments. This page will update automatically.'}
          </p>

          <div className="mt-6 rounded-2xl border border-border/80 bg-secondary/25 p-5">
            <div className="text-sm text-muted-foreground">Plan</div>
            <div className="mt-1 text-lg font-medium text-foreground">{tier.name}</div>
          </div>

          {isFulfilled ? (
            rawKey ? (
              <CheckoutKeyCard apiKey={rawKey} />
            ) : (
              <div className="mt-4 rounded-2xl border border-border/80 bg-secondary/25 p-5">
                <div className="text-sm text-muted-foreground">API key</div>
                <p className="mt-3 text-sm text-foreground">
                  Payment was confirmed, but the secure delivery session is missing. Re-open
                  this page in the original browser session to reveal the key.
                </p>
              </div>
            )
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
