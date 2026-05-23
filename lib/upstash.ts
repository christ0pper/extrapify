import { Redis } from '@upstash/redis'
import { getUpstashRedisEnv } from '@/lib/env'

const env = getUpstashRedisEnv()

export const redis = new Redis({
  enableTelemetry: false,
  token: env.UPSTASH_REDIS_REST_TOKEN,
  url: env.UPSTASH_REDIS_REST_URL,
})
