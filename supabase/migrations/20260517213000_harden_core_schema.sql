create extension if not exists pgcrypto;

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  key_hash text not null unique,
  tier text,
  requests_used integer not null default 0,
  requests_limit integer not null default 0,
  last_request_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.api_keys
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists tier text,
  add column if not exists requests_used integer not null default 0,
  add column if not exists requests_limit integer not null default 0,
  add column if not exists last_request_at timestamptz,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists api_keys_key_hash_idx on public.api_keys (key_hash);
create index if not exists api_keys_user_id_idx on public.api_keys (user_id);
create index if not exists api_keys_created_at_idx on public.api_keys (created_at desc);

create table if not exists public.extractions (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid references public.api_keys(id) on delete set null,
  url text not null,
  schema jsonb not null,
  result jsonb,
  confidence double precision,
  tokens_used integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  status text not null,
  failure_reason text,
  created_at timestamptz not null default now()
);

alter table public.extractions
  add column if not exists api_key_id uuid references public.api_keys(id) on delete set null,
  add column if not exists url text,
  add column if not exists schema jsonb,
  add column if not exists result jsonb,
  add column if not exists confidence double precision,
  add column if not exists tokens_used integer not null default 0,
  add column if not exists cost_usd numeric(10, 6) not null default 0,
  add column if not exists status text,
  add column if not exists failure_reason text,
  add column if not exists created_at timestamptz not null default now();

create index if not exists extractions_api_key_created_at_idx
  on public.extractions (api_key_id, created_at desc);

create table if not exists public.checkout_sessions (
  checkout_session_id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  api_key_id uuid references public.api_keys(id) on delete set null,
  key_hash text,
  raw_key_encrypted text,
  access_token_hash text not null,
  source text not null check (source in ('landing', 'dashboard')),
  tier_key text not null,
  base_requests_limit integer not null default 0,
  status text not null default 'pending' check (
    status in (
      'pending',
      'succeeded',
      'failed',
      'cancelled',
      'requires_payment_method',
      'requires_merchant_action',
      'processing'
    )
  ),
  revealed_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists checkout_sessions_api_key_id_idx
  on public.checkout_sessions (api_key_id);
create index if not exists checkout_sessions_user_id_idx
  on public.checkout_sessions (user_id);
create index if not exists checkout_sessions_expires_at_idx
  on public.checkout_sessions (expires_at desc);

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  event_type text not null,
  checkout_session_id text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'received' check (
    status in ('received', 'processed', 'ignored', 'failed')
  ),
  error_message text,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, event_key)
);

create index if not exists webhook_events_checkout_session_id_idx
  on public.webhook_events (checkout_session_id);
create index if not exists webhook_events_created_at_idx
  on public.webhook_events (created_at desc);

alter table public.api_keys enable row level security;
alter table public.extractions enable row level security;
alter table public.checkout_sessions enable row level security;
alter table public.webhook_events enable row level security;
alter table public.purchase_history enable row level security;

revoke all on table public.api_keys from anon, authenticated;
revoke all on table public.extractions from anon, authenticated;
revoke all on table public.checkout_sessions from anon, authenticated;
revoke all on table public.webhook_events from anon, authenticated;
revoke all on table public.purchase_history from anon, authenticated;

create or replace function public.consume_api_key_request(
  p_key_hash text,
  p_now timestamptz default now()
)
returns table (
  success boolean,
  failure_reason text,
  api_key_id uuid,
  user_id uuid,
  tier text,
  requests_used integer,
  requests_limit integer,
  created_at timestamptz
)
language plpgsql
as $$
declare
  existing_key public.api_keys%rowtype;
begin
  update public.api_keys
  set
    requests_used = public.api_keys.requests_used + 1,
    last_request_at = p_now,
    updated_at = p_now
  where public.api_keys.key_hash = p_key_hash
    and public.api_keys.requests_used < public.api_keys.requests_limit
    and (
      public.api_keys.last_request_at is null
      or public.api_keys.last_request_at <= p_now - interval '1 second'
    )
  returning
    true,
    null,
    public.api_keys.id,
    public.api_keys.user_id,
    public.api_keys.tier,
    public.api_keys.requests_used,
    public.api_keys.requests_limit,
    public.api_keys.created_at
  into
    success,
    failure_reason,
    api_key_id,
    user_id,
    tier,
    requests_used,
    requests_limit,
    created_at;

  if found then
    return next;
    return;
  end if;

  select *
  into existing_key
  from public.api_keys
  where key_hash = p_key_hash
  limit 1;

  if not found then
    success := false;
    failure_reason := 'invalid_api_key';
    return next;
    return;
  end if;

  success := false;
  api_key_id := existing_key.id;
  user_id := existing_key.user_id;
  tier := existing_key.tier;
  requests_used := existing_key.requests_used;
  requests_limit := existing_key.requests_limit;
  created_at := existing_key.created_at;

  if existing_key.requests_used >= existing_key.requests_limit then
    failure_reason := 'credits_exhausted';
  elsif existing_key.last_request_at is not null
    and existing_key.last_request_at > p_now - interval '1 second' then
    failure_reason := 'rate_limited';
  else
    failure_reason := 'request_rejected';
  end if;

  return next;
end;
$$;

revoke all on function public.consume_api_key_request(text, timestamptz) from public;
revoke all on function public.consume_api_key_request(text, timestamptz) from anon, authenticated;
grant execute on function public.consume_api_key_request(text, timestamptz) to service_role;

create or replace function public.adjust_api_key_usage(
  p_key_id uuid,
  p_delta integer
)
returns integer
language sql
as $$
  update public.api_keys
  set
    requests_used = greatest(public.api_keys.requests_used + p_delta, 0),
    updated_at = now()
  where public.api_keys.id = p_key_id
  returning public.api_keys.requests_used;
$$;

revoke all on function public.adjust_api_key_usage(uuid, integer) from public;
revoke all on function public.adjust_api_key_usage(uuid, integer) from anon, authenticated;
grant execute on function public.adjust_api_key_usage(uuid, integer) to service_role;
