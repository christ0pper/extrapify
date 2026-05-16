create table if not exists public.purchase_history (
  id uuid primary key default gen_random_uuid(),
  checkout_session_id text not null unique,
  api_key_id uuid references public.api_keys(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  purchase_kind text not null check (purchase_kind in ('api_plan', 'tip')),
  source text not null default 'landing' check (source in ('landing', 'dashboard')),
  tier_key text,
  credits integer,
  amount_usd numeric(10, 2),
  status text not null default 'pending' check (
    status in (
      'pending',
      'succeeded',
      'failed',
      'cancelled',
      'requires_payment_method',
      'requires_merchant_action'
    )
  ),
  failure_reason text,
  fulfilled_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists purchase_history_api_key_id_idx
  on public.purchase_history (api_key_id);

create index if not exists purchase_history_user_id_idx
  on public.purchase_history (user_id);

create index if not exists purchase_history_status_idx
  on public.purchase_history (status);

create index if not exists purchase_history_created_at_idx
  on public.purchase_history (created_at desc);

alter table public.purchase_history enable row level security;
