'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

type CheckoutKeyCardProps = {
  apiKey: string;
};

export function CheckoutKeyCard({ apiKey }: CheckoutKeyCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }

    try {
      await navigator.clipboard.writeText(apiKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-border/80 bg-secondary/25 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="text-sm text-muted-foreground">API key</div>
          <code className="mt-3 block break-all rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground">
            {apiKey}
          </code>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm text-foreground transition hover:border-primary/40 hover:bg-secondary"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-primary" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Copy key
            </>
          )}
        </button>
      </div>

      <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
        Save this key now. If you lose it, you may need to purchase credits again to continue using the API.
      </div>
    </div>
  );
}
