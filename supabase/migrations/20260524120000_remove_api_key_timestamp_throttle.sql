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
    updated_at = p_now
  where public.api_keys.key_hash = p_key_hash
    and public.api_keys.requests_used < public.api_keys.requests_limit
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
  else
    failure_reason := 'request_rejected';
  end if;

  return next;
end;
$$;

revoke all on function public.consume_api_key_request(text, timestamptz) from public;
revoke all on function public.consume_api_key_request(text, timestamptz) from anon, authenticated;
grant execute on function public.consume_api_key_request(text, timestamptz) to service_role;
