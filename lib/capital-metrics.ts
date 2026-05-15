import { supabase } from '@/lib/supabase';
import {
  findPricingTierByCredits,
  findPricingTierByName,
} from '@/lib/pricing';

type ApiKeyRow = {
  id: string;
  user_id: string | null;
  tier: string | null;
  requests_used: number | null;
  requests_limit: number | null;
  created_at: string;
};

type ExtractionRow = {
  api_key_id: string | null;
  status: string | null;
  tokens_used: number | null;
  cost_usd: number | string | null;
  created_at: string;
};

type RecentExtractionRow = {
  id: string;
  api_key_id: string | null;
  url: string;
  status: string | null;
  tokens_used: number | null;
  cost_usd: number | string | null;
  created_at: string;
};

export type CapitalMetrics = {
  authUserCount: number | null;
  customerCount: number;
  paidCustomerCount: number;
  newCustomersThisMonth: number;
  activeCustomersLast30Days: number;
  estimatedRevenueUsd: number;
  estimatedRevenueThisMonthUsd: number;
  revenueTrackedCustomers: number;
  totalExtractions: number;
  successfulExtractions: number;
  failedExtractions: number;
  partialExtractions: number;
  successRate: number;
  totalTokens: number;
  tokensThisMonth: number;
  totalModelCostUsd: number;
  modelCostThisMonthUsd: number;
  totalCreditsProvisioned: number;
  totalCreditsUsed: number;
  totalCreditsRemaining: number;
  averageTokensPerExtraction: number;
  averageCreditsUsedPerCustomer: number;
  tierBreakdown: Array<{
    label: string;
    count: number;
    revenueUsd: number;
  }>;
  recentCustomers: Array<{
    id: string;
    userId: string | null;
    tierLabel: string;
    requestsUsed: number;
    requestsLimit: number;
    createdAt: string;
    revenueUsd: number | null;
  }>;
  recentExtractions: Array<{
    id: string;
    apiKeyId: string | null;
    url: string;
    status: string;
    tokensUsed: number;
    costUsd: number;
    createdAt: string;
  }>;
  notes: {
    subscriptions: string;
    revenue: string;
  };
};

function toNumber(value: number | string | null | undefined) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function getMonthStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function getThirtyDaysAgo(date: Date) {
  return new Date(date.getTime() - 30 * 24 * 60 * 60 * 1000);
}

function formatTierLabel(value: string) {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(' ');
}

function inferTier(row: ApiKeyRow) {
  const explicitTier = findPricingTierByName(row.tier);

  if (explicitTier) {
    return explicitTier;
  }

  return findPricingTierByCredits(row.requests_limit);
}

function inferTierLabel(row: ApiKeyRow) {
  const inferredTier = inferTier(row);

  if (inferredTier) {
    return inferredTier.name;
  }

  const normalizedTier = row.tier?.trim();

  if (normalizedTier) {
    if (normalizedTier.toLowerCase() === 'free') {
      return 'Free (Legacy)';
    }

    return formatTierLabel(normalizedTier);
  }

  return (row.requests_limit ?? 0) > 0 ? 'Custom' : 'Unassigned';
}

function inferRevenueUsd(row: ApiKeyRow) {
  const inferredTier = inferTier(row);
  return inferredTier?.priceUsd ?? null;
}

function isPaidCustomer(row: ApiKeyRow) {
  const normalizedTier = row.tier?.trim().toLowerCase();

  if (normalizedTier && normalizedTier !== 'free') {
    return true;
  }

  return (row.requests_limit ?? 0) > 0;
}

async function getAuthUserCount() {
  let page = 1;
  const perPage = 1000;
  let total = 0;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });

    if (error) {
      throw error;
    }

    const users = data.users ?? [];
    total += users.length;

    if (users.length < perPage) {
      break;
    }

    page += 1;
  }

  return total;
}

export async function getCapitalMetrics(): Promise<CapitalMetrics> {
  const now = new Date();
  const monthStart = getMonthStart(now);
  const thirtyDaysAgo = getThirtyDaysAgo(now);

  const [apiKeysResult, extractionsResult, recentExtractionsResult, authUserCount] =
    await Promise.all([
      supabase
        .from('api_keys')
        .select('id, user_id, tier, requests_used, requests_limit, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('extractions')
        .select('api_key_id, status, tokens_used, cost_usd, created_at'),
      supabase
        .from('extractions')
        .select('id, api_key_id, url, status, tokens_used, cost_usd, created_at')
        .order('created_at', { ascending: false })
        .limit(15),
      getAuthUserCount().catch(() => null),
    ]);

  if (apiKeysResult.error) {
    throw new Error(apiKeysResult.error.message);
  }

  if (extractionsResult.error) {
    throw new Error(extractionsResult.error.message);
  }

  if (recentExtractionsResult.error) {
    throw new Error(recentExtractionsResult.error.message);
  }

  const apiKeys = (apiKeysResult.data ?? []) as ApiKeyRow[];
  const extractions = (extractionsResult.data ?? []) as ExtractionRow[];
  const recentExtractions = (recentExtractionsResult.data ?? []) as RecentExtractionRow[];

  const customerCount = apiKeys.length;
  const paidCustomers = apiKeys.filter(isPaidCustomer);
  const paidCustomerCount = paidCustomers.length;
  const newCustomersThisMonth = apiKeys.filter(
    (row) => new Date(row.created_at) >= monthStart
  ).length;

  const activeCustomersLast30Days = new Set(
    extractions
      .filter((row) => row.api_key_id && new Date(row.created_at) >= thirtyDaysAgo)
      .map((row) => row.api_key_id)
  ).size;

  const revenueEntries = apiKeys
    .map((row) => ({
      createdAt: row.created_at,
      revenueUsd: inferRevenueUsd(row),
    }))
    .filter((row) => row.revenueUsd !== null);

  const estimatedRevenueUsd = revenueEntries.reduce(
    (sum, row) => sum + (row.revenueUsd ?? 0),
    0
  );
  const estimatedRevenueThisMonthUsd = revenueEntries.reduce((sum, row) => {
    return new Date(row.createdAt) >= monthStart ? sum + (row.revenueUsd ?? 0) : sum;
  }, 0);
  const revenueTrackedCustomers = revenueEntries.length;

  const totalCreditsProvisioned = apiKeys.reduce(
    (sum, row) => sum + toNumber(row.requests_limit),
    0
  );
  const totalCreditsUsed = apiKeys.reduce(
    (sum, row) => sum + toNumber(row.requests_used),
    0
  );
  const totalCreditsRemaining = Math.max(
    totalCreditsProvisioned - totalCreditsUsed,
    0
  );

  const totalExtractions = extractions.length;
  const successfulExtractions = extractions.filter(
    (row) => row.status === 'success'
  ).length;
  const failedExtractions = extractions.filter(
    (row) => row.status === 'failed'
  ).length;
  const partialExtractions = extractions.filter(
    (row) => row.status && row.status !== 'success' && row.status !== 'failed'
  ).length;
  const totalTokens = extractions.reduce(
    (sum, row) => sum + toNumber(row.tokens_used),
    0
  );
  const totalModelCostUsd = extractions.reduce(
    (sum, row) => sum + toNumber(row.cost_usd),
    0
  );

  const thisMonthExtractions = extractions.filter(
    (row) => new Date(row.created_at) >= monthStart
  );
  const tokensThisMonth = thisMonthExtractions.reduce(
    (sum, row) => sum + toNumber(row.tokens_used),
    0
  );
  const modelCostThisMonthUsd = thisMonthExtractions.reduce(
    (sum, row) => sum + toNumber(row.cost_usd),
    0
  );

  const tierSummary = new Map<string, { count: number; revenueUsd: number }>();

  for (const apiKey of apiKeys) {
    const label = inferTierLabel(apiKey);
    const existing = tierSummary.get(label) ?? { count: 0, revenueUsd: 0 };
    existing.count += 1;
    existing.revenueUsd += inferRevenueUsd(apiKey) ?? 0;
    tierSummary.set(label, existing);
  }

  return {
    authUserCount,
    customerCount,
    paidCustomerCount,
    newCustomersThisMonth,
    activeCustomersLast30Days,
    estimatedRevenueUsd,
    estimatedRevenueThisMonthUsd,
    revenueTrackedCustomers,
    totalExtractions,
    successfulExtractions,
    failedExtractions,
    partialExtractions,
    successRate: totalExtractions > 0 ? successfulExtractions / totalExtractions : 0,
    totalTokens,
    tokensThisMonth,
    totalModelCostUsd,
    modelCostThisMonthUsd,
    totalCreditsProvisioned,
    totalCreditsUsed,
    totalCreditsRemaining,
    averageTokensPerExtraction:
      totalExtractions > 0 ? totalTokens / totalExtractions : 0,
    averageCreditsUsedPerCustomer:
      customerCount > 0 ? totalCreditsUsed / customerCount : 0,
    tierBreakdown: Array.from(tierSummary.entries())
      .map(([label, values]) => ({
        label,
        count: values.count,
        revenueUsd: values.revenueUsd,
      }))
      .sort((left, right) => right.count - left.count),
    recentCustomers: apiKeys.slice(0, 8).map((row) => ({
      id: row.id,
      userId: row.user_id,
      tierLabel: inferTierLabel(row),
      requestsUsed: toNumber(row.requests_used),
      requestsLimit: toNumber(row.requests_limit),
      createdAt: row.created_at,
      revenueUsd: inferRevenueUsd(row),
    })),
    recentExtractions: recentExtractions.map((row) => ({
      id: row.id,
      apiKeyId: row.api_key_id,
      url: row.url,
      status: row.status ?? 'unknown',
      tokensUsed: toNumber(row.tokens_used),
      costUsd: toNumber(row.cost_usd),
      createdAt: row.created_at,
    })),
    notes: {
      subscriptions:
        'Extrapify currently sells one-time credit packs, so this page uses paid customers as the closest proxy for subscribed users.',
      revenue:
        'Revenue is estimated from current tier names and exact credit-pack matches because payment history is not stored in the database yet.',
    },
  };
}
