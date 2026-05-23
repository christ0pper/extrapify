import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
});

const supabaseServerEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

const anthropicEnvSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1),
  ANTHROPIC_MODEL: z.string().min(1).default('claude-sonnet-4-6'),
});

const browserlessEnvSchema = z.object({
  BROWSERLESS_API_KEY: z.string().min(1).optional(),
});

const upstashRedisEnvSchema = z.object({
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
  UPSTASH_REDIS_REST_URL: z.string().url(),
});

const purchaseStateEnvSchema = z.object({
  PURCHASE_STATE_SECRET: z.string().min(32),
});

const paymentsEnvironmentSchema = z.preprocess((value) => {
  if (typeof value !== 'string') {
    return value;
  }

  const normalized = value.trim().toLowerCase();

  switch (normalized) {
    case 'test':
    case 'testmode':
    case 'test_mode':
    case 'sandbox':
    case 'staging':
    case 'development':
      return 'test_mode';
    case 'live':
    case 'livemode':
    case 'live_mode':
    case 'prod':
    case 'production':
      return 'live_mode';
    default:
      return normalized;
  }
}, z.enum(['test_mode', 'live_mode']).default('test_mode'));

const paymentsEnvSchema = z.object({
  DODO_PAYMENTS_API_KEY: z.string().min(1),
  DODO_PAYMENTS_WEBHOOK_KEY: z.string().min(1),
  DODO_PAYMENTS_ENVIRONMENT: paymentsEnvironmentSchema,
  DODO_PRODUCT_STARTER_ID: z.string().min(1),
  DODO_PRODUCT_BUILDER_ID: z.string().min(1),
  DODO_PRODUCT_SCALE_ID: z.string().min(1),
  DODO_PRODUCT_TIP_ID: z.string().min(1).optional(),
});

const capitalEnvSchema = z.object({
  CAPITAL_ACCESS_PASSWORD: z.string().min(1).optional(),
});

type PublicEnv = z.infer<typeof publicEnvSchema>;
type SupabaseServerEnv = z.infer<typeof supabaseServerEnvSchema>;
type AnthropicEnv = z.infer<typeof anthropicEnvSchema>;
type BrowserlessEnv = z.infer<typeof browserlessEnvSchema>;
type UpstashRedisEnv = z.infer<typeof upstashRedisEnvSchema>;
type PurchaseStateEnv = z.infer<typeof purchaseStateEnvSchema>;
type PaymentsEnv = z.infer<typeof paymentsEnvSchema>;
type CapitalEnv = z.infer<typeof capitalEnvSchema>;

let cachedPublicEnv: PublicEnv | null = null;
let cachedSupabaseServerEnv: SupabaseServerEnv | null = null;
let cachedAnthropicEnv: AnthropicEnv | null = null;
let cachedBrowserlessEnv: BrowserlessEnv | null = null;
let cachedUpstashRedisEnv: UpstashRedisEnv | null = null;
let cachedPurchaseStateEnv: PurchaseStateEnv | null = null;
let cachedPaymentsEnv: PaymentsEnv | null = null;
let cachedCapitalEnv: CapitalEnv | null = null;

function formatParseError(prefix: string, issues: z.ZodIssue[]) {
  return `${prefix}: ${issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')}`;
}

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) {
    return cachedPublicEnv;
  }

  const parsed = publicEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(formatParseError('Invalid public environment configuration', parsed.error.issues));
  }

  cachedPublicEnv = parsed.data;
  return cachedPublicEnv;
}

export function getSupabaseServerEnv(): SupabaseServerEnv {
  if (cachedSupabaseServerEnv) {
    return cachedSupabaseServerEnv;
  }

  const parsed = supabaseServerEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid Supabase environment configuration', parsed.error.issues)
    );
  }

  cachedSupabaseServerEnv = parsed.data;
  return cachedSupabaseServerEnv;
}

export function getAnthropicEnv(): AnthropicEnv {
  if (cachedAnthropicEnv) {
    return cachedAnthropicEnv;
  }

  const parsed = anthropicEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid Anthropic environment configuration', parsed.error.issues)
    );
  }

  cachedAnthropicEnv = parsed.data;
  return cachedAnthropicEnv;
}

export function getBrowserlessEnv(): BrowserlessEnv {
  if (cachedBrowserlessEnv) {
    return cachedBrowserlessEnv;
  }

  const parsed = browserlessEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid Browserless environment configuration', parsed.error.issues)
    );
  }

  cachedBrowserlessEnv = parsed.data;
  return cachedBrowserlessEnv;
}

export function getUpstashRedisEnv(): UpstashRedisEnv {
  if (cachedUpstashRedisEnv) {
    return cachedUpstashRedisEnv;
  }

  const parsed = upstashRedisEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid Upstash Redis environment configuration', parsed.error.issues)
    );
  }

  cachedUpstashRedisEnv = parsed.data;
  return cachedUpstashRedisEnv;
}

export function getPurchaseStateEnv(): PurchaseStateEnv {
  if (cachedPurchaseStateEnv) {
    return cachedPurchaseStateEnv;
  }

  const parsed = purchaseStateEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid checkout state environment configuration', parsed.error.issues)
    );
  }

  cachedPurchaseStateEnv = parsed.data;
  return cachedPurchaseStateEnv;
}

export function getPaymentsEnv(): PaymentsEnv {
  if (cachedPaymentsEnv) {
    return cachedPaymentsEnv;
  }

  const parsed = paymentsEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid payments environment configuration', parsed.error.issues)
    );
  }

  cachedPaymentsEnv = parsed.data;
  return cachedPaymentsEnv;
}

export function getCapitalEnv(): CapitalEnv {
  if (cachedCapitalEnv) {
    return cachedCapitalEnv;
  }

  const parsed = capitalEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    throw new Error(
      formatParseError('Invalid capital environment configuration', parsed.error.issues)
    );
  }

  cachedCapitalEnv = parsed.data;
  return cachedCapitalEnv;
}
