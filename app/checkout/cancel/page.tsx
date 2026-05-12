import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Checkout Cancelled',
  description: 'Checkout was cancelled or not completed.',
};

export default function CheckoutCancelPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="container flex min-h-screen items-center justify-center py-16">
        <div className="max-w-xl rounded-3xl border border-border/80 bg-card p-8 text-center shadow-card">
          <p className="font-mono text-[11px] uppercase tracking-[0.32em] text-primary">
            Checkout cancelled
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">
            No payment was completed.
          </h1>
          <p className="mt-4 text-muted-foreground">
            You can head back and try again whenever you are ready.
          </p>
          <Link
            href="/#pricing"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-gradient-accent px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Back to pricing
          </Link>
        </div>
      </main>
    </div>
  );
}
