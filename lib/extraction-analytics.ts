import { supabase } from '@/lib/supabase';

export type ExtractionPath = 'lightweight' | 'browserless';

type ExtractionInsertBase = {
  api_key_id: string;
  confidence: number | null;
  cost_usd: number;
  failure_reason?: string;
  result: Record<string, unknown> | Array<Record<string, unknown>> | null;
  schema: Record<string, unknown>;
  status: 'success' | 'failed';
  tokens_used: number;
  url: string;
};

type ExtractionAnalyticsFields = {
  extraction_duration_ms: number | null;
  extraction_path: ExtractionPath | null;
  fallback_used: boolean | null;
  fetch_duration_ms: number | null;
  model_used: string | null;
  render_duration_ms: number | null;
};

type ExtractionInsertPayload = ExtractionInsertBase & ExtractionAnalyticsFields;

type ExtractionInsertOptions = {
  select?: string;
  single?: boolean;
};

type ExtractionAnalyticsRow = {
  confidence: number | null;
  cost_usd: number | string | null;
  created_at: string;
  extraction_duration_ms: number | null;
  extraction_path: string | null;
  fetch_duration_ms: number | null;
  render_duration_ms: number | null;
  status: string | null;
  tokens_used: number | null;
  url: string | null;
};

type FetchExtractionAnalyticsRowsOptions = {
  apiKeyId?: string;
  limit?: number;
  since?: string;
};

const ANALYTICS_COLUMNS = [
  'extraction_path',
  'fallback_used',
  'model_used',
  'render_duration_ms',
  'extraction_duration_ms',
  'fetch_duration_ms',
] as const;

export function getTimingStart() {
  return process.hrtime.bigint();
}

export function getDurationMs(startedAt: bigint) {
  const duration = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
  return Number.isFinite(duration) ? Math.max(Math.round(duration), 0) : null;
}

function omitAnalyticsColumns(payload: ExtractionInsertPayload): ExtractionInsertBase {
  const legacyPayload = { ...payload };

  for (const column of ANALYTICS_COLUMNS) {
    delete legacyPayload[column];
  }

  return legacyPayload;
}

function isMissingAnalyticsColumnError(error: unknown) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const message = 'message' in error && typeof error.message === 'string' ? error.message : '';

  return ANALYTICS_COLUMNS.some((column) => message.includes(column));
}

export async function insertExtractionRecord<TData = unknown>(
  payload: ExtractionInsertPayload,
  options: ExtractionInsertOptions = {}
) {
  const select = options.select ?? '';
  const single = options.single ?? false;

  const executeInsert = async (insertPayload: ExtractionInsertBase | ExtractionInsertPayload) => {
    const query = supabase.from('extractions').insert(insertPayload);

    if (!select) {
      return query;
    }

    const selected = query.select(select);
    return single ? selected.single() : selected;
  };

  const initialResult = await executeInsert(payload);

  if (!initialResult.error || !isMissingAnalyticsColumnError(initialResult.error)) {
    return initialResult as { data: TData | null; error: typeof initialResult.error };
  }

  return (await executeInsert(omitAnalyticsColumns(payload))) as {
    data: TData | null;
    error: typeof initialResult.error;
  };
}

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

function toNullableNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined) {
    return null;
  }

  const numeric = toNumber(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function safeHostname(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

export async function fetchExtractionAnalyticsRows({
  apiKeyId,
  limit,
  since,
}: FetchExtractionAnalyticsRowsOptions = {}) {
  let query = supabase
    .from('extractions')
    .select(
      'url, status, confidence, tokens_used, cost_usd, extraction_path, render_duration_ms, fetch_duration_ms, extraction_duration_ms, created_at'
    )
    .order('created_at', { ascending: false });

  if (apiKeyId) {
    query = query.eq('api_key_id', apiKeyId);
  }

  if (since) {
    query = query.gte('created_at', since);
  }

  if (typeof limit === 'number') {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as ExtractionAnalyticsRow[];
}

export function summarizeExtractionAnalytics(rows: ExtractionAnalyticsRow[]) {
  const total = rows.length;
  const browserlessCount = rows.filter((row) => row.extraction_path === 'browserless').length;
  const successCount = rows.filter((row) => row.status === 'success').length;
  const failureCount = rows.filter((row) => row.status === 'failed').length;
  const confidenceRows = rows.filter((row) => row.confidence !== null);
  const renderRows = rows.filter((row) => row.render_duration_ms !== null);
  const domainCounts = new Map<string, number>();

  for (const row of rows) {
    const hostname = safeHostname(row.url);

    if (!hostname) {
      continue;
    }

    domainCounts.set(hostname, (domainCounts.get(hostname) ?? 0) + 1);
  }

  return {
    averageConfidence:
      confidenceRows.length > 0
        ? confidenceRows.reduce((sum, row) => sum + toNumber(row.confidence), 0) /
          confidenceRows.length
        : 0,
    averageRenderDurationMs:
      renderRows.length > 0
        ? renderRows.reduce((sum, row) => sum + toNumber(row.render_duration_ms), 0) /
          renderRows.length
        : 0,
    averageTokensPerExtraction:
      total > 0 ? rows.reduce((sum, row) => sum + toNumber(row.tokens_used), 0) / total : 0,
    browserlessUsagePercentage: total > 0 ? browserlessCount / total : 0,
    successFailureRate: {
      failed: total > 0 ? failureCount / total : 0,
      succeeded: total > 0 ? successCount / total : 0,
    },
    topExtractedDomains: Array.from(domainCounts.entries())
      .map(([hostname, count]) => ({ count, hostname }))
      .sort((left, right) => right.count - left.count)
      .slice(0, 10),
    totals: {
      averageExtractionDurationMs:
        total > 0
          ? rows.reduce((sum, row) => sum + toNumber(row.extraction_duration_ms), 0) / total
          : 0,
      averageFetchDurationMs:
        total > 0 ? rows.reduce((sum, row) => sum + toNumber(row.fetch_duration_ms), 0) / total : 0,
      total,
      totalCostUsd: rows.reduce((sum, row) => sum + toNumber(row.cost_usd), 0),
      totalTokens: rows.reduce((sum, row) => sum + toNumber(row.tokens_used), 0),
    },
  };
}

export async function getExtractionAnalyticsSummary(options: FetchExtractionAnalyticsRowsOptions = {}) {
  const rows = await fetchExtractionAnalyticsRows(options);
  return summarizeExtractionAnalytics(rows);
}

export function buildExtractionAnalyticsFields(
  fields: ExtractionAnalyticsFields
): ExtractionAnalyticsFields {
  return {
    extraction_duration_ms: toNullableNumber(fields.extraction_duration_ms),
    extraction_path: fields.extraction_path,
    fallback_used: fields.fallback_used,
    fetch_duration_ms: toNullableNumber(fields.fetch_duration_ms),
    model_used: fields.model_used,
    render_duration_ms: toNullableNumber(fields.render_duration_ms),
  };
}
