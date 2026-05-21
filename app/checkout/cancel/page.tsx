import type { Metadata } from 'next';
import Link from 'next/link';
import { getCheckoutSessionRecord, readCheckoutAccessCookie } from '@/lib/checkout-session';

export const metadata: Metadata = {
  title: 'Checkout Cancelled',
  description: 'Checkout was cancelled or not completed.',
};

type CheckoutCancelPageProps = {
  searchParams: Promise<{
    kind?: string | string[];
    reason?: string | string[];
    source?: string | string[];
  }>;
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getReasonMessage(reason: string | undefined) {
  if (!reason) {
    return 'Your payment did not complete. You can head back and try again whenever you are ready.';
  }

  if (reason === 'missing-checkout-url') {
    return 'The payment provider did not return a checkout URL. Please try again in a moment.';
  }

  if (
    reason === 'failed' ||
    reason === 'cancelled' ||
    reason === 'requires_payment_method' ||
    reason === 'requires_merchant_action'
  ) {
    return 'The payment was not completed, so no API key was issued. Please try again with a valid payment method.';
  }

  return `Checkout could not be started: ${reason}`;
}

export default async function CheckoutCancelPage({
  searchParams,
}: CheckoutCancelPageProps) {
  const query = await searchParams;
  const reason = firstValue(query.reason);
  const kind = firstValue(query.kind);
  const source = firstValue(query.source);
  const accessCookie = await readCheckoutAccessCookie();
  const checkoutSession = accessCookie
    ? await getCheckoutSessionRecord(accessCookie.sessionId)
    : null;
  const resolvedSource =
    source === 'dashboard' || checkoutSession?.source === 'dashboard'
      ? 'dashboard'
      : 'landing';
  const backHref = kind === 'tip'
    ? '/'
    : resolvedSource === 'dashboard'
      ? '/dashboard?purchase=cancelled'
      : '/#pricing';

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="container flex min-h-screen items-center justify-center py-16">
        <div className="max-w-xl rounded-3xl border border-border/80 bg-card p-8 text-center shadow-card">
          <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
            Payment failed
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">
            {resolvedSource === 'dashboard'
              ? 'Your top-up did not complete.'
              : 'No API key was generated.'}
          </h1>
          <p className="mt-4 text-muted-foreground">{getReasonMessage(reason)}</p>
          <Link
            href={backHref}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-gradient-accent px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            {kind === 'tip'
              ? 'Back to home'
              : resolvedSource === 'dashboard'
                ? 'Back to dashboard'
                : 'Back to pricing'}
          </Link>
        </div>
      </main>
    </div>
  );
}
