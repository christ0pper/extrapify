alter table public.extractions
  add column if not exists extraction_path text,
  add column if not exists fallback_used boolean,
  add column if not exists model_used text,
  add column if not exists render_duration_ms integer,
  add column if not exists extraction_duration_ms integer,
  add column if not exists fetch_duration_ms integer;
