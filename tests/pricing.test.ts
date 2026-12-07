import { describe, expect, it } from 'vitest';
import {
  findPricingTierByCredits,
  findPricingTierByName,
  pricingTiers,
} from '@/lib/pricing';

describe('pricing', () => {
  it('per-call price matches price / credits within rounding', () => {
    for (const tier of pricingTiers) {
      expect(tier.priceUsd / tier.credits).toBeCloseTo(tier.perCallUsd, 2);
    }
  });

  it('gets cheaper per call as tiers grow', () => {
    const perCall = pricingTiers.map((tier) => tier.perCallUsd);
    expect([...perCall].sort((a, b) => b - a)).toEqual(perCall);
  });

  it('finds tiers by key or name, ignoring case and spaces', () => {
    expect(findPricingTierByName(' Builder ')?.key).toBe('builder');
    expect(findPricingTierByName('SCALE')?.key).toBe('scale');
    expect(findPricingTierByName('enterprise')).toBeNull();
    expect(findPricingTierByName(null)).toBeNull();
  });

  it('finds tiers by credit amount', () => {
    expect(findPricingTierByCredits(500)?.key).toBe('starter');
    expect(findPricingTierByCredits(123)).toBeNull();
    expect(findPricingTierByCredits(undefined)).toBeNull();
  });
});
