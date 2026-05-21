import { createClient } from '@supabase/supabase-js';
import { getSupabaseServerEnv } from '@/lib/env';

const env = getSupabaseServerEnv();

export const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
  }
);
