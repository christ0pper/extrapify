'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

type CheckoutStatusRefresherProps = {
  enabled: boolean;
};

export function CheckoutStatusRefresher({
  enabled,
}: CheckoutStatusRefresherProps) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const initialRefresh = window.setTimeout(() => {
      router.refresh();
    }, 750);

    const interval = window.setInterval(() => {
      router.refresh();
    }, 1500);

    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
    };
  }, [enabled, router]);

  return null;
}
