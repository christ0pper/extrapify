export type PricingTierKey = 'starter' | 'builder' | 'scale';

export type PricingTier = {
  key: PricingTierKey;
  name: string;
  priceUsd: number;
  credits: number;
  perCallUsd: number;
  features: string[];
  featured?: boolean;
};

export const FREE_REQUEST_LIMIT = 100;

export const pricingTiers: PricingTier[] = [
  {
    key: 'starter',
    name: 'Starter',
    priceUsd: 15,
    credits: 500,
    perCallUsd: 0.03,
    features: [
      'All endpoints',
      'JSON schema validation',
      '7-day log retention',
    ],
  },
  {
    key: 'builder',
    name: 'Builder',
    priceUsd: 39,
    credits: 1500,
    perCallUsd: 0.026,
    features: [
      'Everything in Starter',
      'Lower per-call cost',
      'Email support',
    ],
    featured: true,
  },
  {
    key: 'scale',
    name: 'Scale',
    priceUsd: 120,
    credits: 6000,
    perCallUsd: 0.02,
    features: [
      'Everything in Builder',
      'Lowest per-call cost',
      'Priority support',
    ],
  },
];

export function findPricingTierByName(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  return (
    pricingTiers.find(
      (tier) => tier.key === normalized || tier.name.toLowerCase() === normalized
    ) ?? null
  );
}

export function findPricingTierByCredits(value: number | null | undefined) {
  if (!value) {
    return null;
  }

  return pricingTiers.find((tier) => tier.credits === value) ?? null;
}
