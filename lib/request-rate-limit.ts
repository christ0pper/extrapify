import { type NextRequest } from 'next/server';
import { hashValue } from '@/lib/crypto';
import { supabase } from '@/lib/supabase';

type RateLimitRow = {
  allowed: boolean;
  remaining: number | null;
  request_count: number | null;
  resets_at: string | null;
  retry_after_seconds: number | null;
};

type ClaimRouteRateLimitOptions = {
  extraIdentifier?: string;
  maxAttempts: number;
  request: NextRequest;
  scope: string;
  windowSeconds: number;
};

function firstForwardedIp(forwardedFor: string | null) {
  if (!forwardedFor) {
    return null;
  }

  const first = forwardedFor.split(',')[0]?.trim();
  return first || null;
}

export function getClientIp(request: NextRequest) {
  return (
    firstForwardedIp(request.headers.get('x-forwarded-for')) ??
    request.headers.get('x-real-ip')?.trim() ??
    'unknown'
  );
}

export async function claimRouteRateLimit({
  extraIdentifier,
  maxAttempts,
  request,
  scope,
  windowSeconds,
}: ClaimRouteRateLimitOptions) {
  const clientIp = getClientIp(request);
  const userAgent = request.headers.get('user-agent')?.slice(0, 160) ?? '';
  const identifier = hashValue(
    [scope, clientIp, userAgent, extraIdentifier ?? ''].filter(Boolean).join('|')
  );

  const { data, error } = await supabase.rpc('claim_rate_limit_slot', {
    p_identifier: identifier,
    p_max_attempts: maxAttempts,
    p_scope: scope,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    throw new Error(`Failed to enforce route rate limit: ${error.message}`);
  }

  const row = Array.isArray(data) ? (data[0] as RateLimitRow | undefined) : undefined;

  if (!row) {
    return {
      allowed: true,
      headers: new Headers(),
      remaining: maxAttempts,
      retryAfterSeconds: 0,
    };
  }

  const headers = new Headers();
  headers.set('x-ratelimit-limit', String(maxAttempts));
  headers.set('x-ratelimit-remaining', String(Math.max(row.remaining ?? 0, 0)));

  if (row.resets_at) {
    headers.set('x-ratelimit-reset', row.resets_at);
  }

  if (!row.allowed && row.retry_after_seconds) {
    headers.set('retry-after', String(row.retry_after_seconds));
  }

  return {
    allowed: row.allowed,
    headers,
    remaining: row.remaining ?? 0,
    retryAfterSeconds: row.retry_after_seconds ?? 0,
  };
}
