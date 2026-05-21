create table if not exists public.dashboard_sessions (
  id uuid primary key default gen_random_uuid(),
  session_token_hash text not null unique,
  api_key_id uuid not null references public.api_keys(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  key_suffix text not null,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dashboard_sessions_api_key_id_idx
  on public.dashboard_sessions (api_key_id);

create index if not exists dashboard_sessions_user_id_idx
  on public.dashboard_sessions (user_id);

create index if not exists dashboard_sessions_expires_at_idx
  on public.dashboard_sessions (expires_at desc);

create table if not exists public.request_rate_limits (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  identifier_hash text not null,
  request_count integer not null default 0,
  window_started_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (scope, identifier_hash, window_started_at)
);

create index if not exists request_rate_limits_scope_window_idx
  on public.request_rate_limits (scope, window_started_at desc);

create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid not null references public.api_keys(id) on delete cascade,
  entry_kind text not null check (
    entry_kind in ('purchase', 'usage', 'refund', 'manual_adjustment')
  ),
  delta_credits integer not null,
  checkout_session_id text,
  extraction_id uuid references public.extractions(id) on delete set null,
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists credit_ledger_api_key_id_created_at_idx
  on public.credit_ledger (api_key_id, created_at desc);

create unique index if not exists credit_ledger_purchase_checkout_idx
  on public.credit_ledger (checkout_session_id)
  where entry_kind = 'purchase' and checkout_session_id is not null;

create unique index if not exists credit_ledger_usage_extraction_idx
  on public.credit_ledger (extraction_id)
  where entry_kind = 'usage' and extraction_id is not null;

create unique index if not exists credit_ledger_refund_request_idx
  on public.credit_ledger (request_id)
  where entry_kind = 'refund' and request_id is not null;

alter table public.dashboard_sessions enable row level security;
alter table public.request_rate_limits enable row level security;
alter table public.credit_ledger enable row level security;

revoke all on table public.dashboard_sessions from anon, authenticated;
revoke all on table public.request_rate_limits from anon, authenticated;
revoke all on table public.credit_ledger from anon, authenticated;

create or replace function public.claim_rate_limit_slot(
  p_scope text,
  p_identifier text,
  p_max_attempts integer,
  p_window_seconds integer,
  p_now timestamptz default now()
)
returns table (
  allowed boolean,
  request_count integer,
  remaining integer,
  resets_at timestamptz,
  retry_after_seconds integer
)
language plpgsql
as $$
declare
  v_window_seconds integer := greatest(p_window_seconds, 1);
  v_max_attempts integer := greatest(p_max_attempts, 1);
  v_window_started_at timestamptz;
  v_request_count integer;
  v_resets_at timestamptz;
begin
  v_window_started_at :=
    to_timestamp(floor(extract(epoch from p_now) / v_window_seconds) * v_window_seconds);
  v_resets_at := v_window_started_at + make_interval(secs => v_window_seconds);

  insert into public.request_rate_limits (
    scope,
    identifier_hash,
    request_count,
    window_started_at,
    updated_at
  )
  values (
    p_scope,
    p_identifier,
    1,
    v_window_started_at,
    p_now
  )
  on conflict (scope, identifier_hash, window_started_at)
  do update
  set
    request_count = public.request_rate_limits.request_count + 1,
    updated_at = p_now
  returning public.request_rate_limits.request_count
  into v_request_count;

  allowed := v_request_count <= v_max_attempts;
  request_count := v_request_count;
  remaining := greatest(v_max_attempts - least(v_request_count, v_max_attempts), 0);
  resets_at := v_resets_at;
  retry_after_seconds := case
    when allowed then 0
    else greatest(ceil(extract(epoch from (v_resets_at - p_now)))::integer, 1)
  end;

  return next;
end;
$$;

revoke all on function public.claim_rate_limit_slot(text, text, integer, integer, timestamptz) from public;
revoke all on function public.claim_rate_limit_slot(text, text, integer, integer, timestamptz) from anon, authenticated;
grant execute on function public.claim_rate_limit_slot(text, text, integer, integer, timestamptz) to service_role;

create or replace function public.grant_api_key_credits(
  p_api_key_id uuid,
  p_checkout_session_id text,
  p_credits integer,
  p_tier text,
  p_metadata jsonb default '{}'::jsonb,
  p_now timestamptz default now()
)
returns boolean
language plpgsql
as $$
declare
  inserted_rows integer := 0;
begin
  if p_api_key_id is null or p_checkout_session_id is null or p_credits is null or p_credits <= 0 then
    return false;
  end if;

  insert into public.credit_ledger (
    api_key_id,
    entry_kind,
    delta_credits,
    checkout_session_id,
    metadata,
    created_at
  )
  values (
    p_api_key_id,
    'purchase',
    p_credits,
    p_checkout_session_id,
    coalesce(p_metadata, '{}'::jsonb),
    p_now
  )
  on conflict do nothing;

  get diagnostics inserted_rows = row_count;

  if inserted_rows = 0 then
    return false;
  end if;

  update public.api_keys
  set
    requests_limit = public.api_keys.requests_limit + p_credits,
    tier = coalesce(p_tier, public.api_keys.tier),
    updated_at = p_now
  where public.api_keys.id = p_api_key_id;

  return true;
end;
$$;

revoke all on function public.grant_api_key_credits(uuid, text, integer, text, jsonb, timestamptz) from public;
revoke all on function public.grant_api_key_credits(uuid, text, integer, text, jsonb, timestamptz) from anon, authenticated;
grant execute on function public.grant_api_key_credits(uuid, text, integer, text, jsonb, timestamptz) to service_role;
