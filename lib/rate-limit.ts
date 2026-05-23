import { Ratelimit } from '@upstash/ratelimit'
import { redis } from '@/lib/upstash'

export const extractionRateLimit = new Ratelimit({
  analytics: true,
  limiter: Ratelimit.slidingWindow(30, '60 s'),
  prefix: 'extrapify:extract',
  redis,
})
