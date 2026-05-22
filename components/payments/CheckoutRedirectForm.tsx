'use client';

import { useState, type FormEvent } from 'react';

type CheckoutRedirectFormProps = {
  action?: string;
  buttonClassName: string;
  buttonLabel: string;
  fields: Record<string, string>;
  formClassName?: string;
  pendingLabel?: string;
};

type CheckoutRedirectPayload = {
  error?: string;
  redirectTo?: string;
};

export function CheckoutRedirectForm({
  action = '/api/payments/checkout',
  buttonClassName,
  buttonLabel,
  fields,
  formClassName,
  pendingLabel = 'Redirecting...',
}: CheckoutRedirectFormProps) {
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch(action, {
        method: 'POST',
        body: formData,
        credentials: 'same-origin',
        headers: {
          'x-expect-json': '1',
        },
      });

      const payload = (await response.json().catch(() => ({}))) as CheckoutRedirectPayload;

      if (payload.redirectTo) {
        window.location.assign(payload.redirectTo);
        return;
      }

      throw new Error(payload.error ?? 'Unable to start checkout');
    } catch (error) {
      console.error('Checkout redirect failed', error);
      setSubmitting(false);
    }
  }

  return (
    <form action={action} method="post" onSubmit={handleSubmit} className={formClassName}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" disabled={submitting} className={buttonClassName}>
        {submitting ? pendingLabel : buttonLabel}
      </button>
    </form>
  );
}
