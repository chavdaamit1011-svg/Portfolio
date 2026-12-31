import type { IncomingMessage } from 'http'
import { getAnalyticsDb } from '../_lib/mongodb.js'
import {
  type ApiResponse,
  RATE_LIMITS,
  getClientIp,
  checkRateLimit,
  sendGenericError,
} from '../_lib/security.js'

interface VercelRequest extends IncomingMessage {
  method?: string
}

export default async function handler(req: VercelRequest, res: ApiResponse) {
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    return sendGenericError(res, 405, 'Method not allowed')
  }

  const ip = getClientIp(req)
  const limit = checkRateLimit(`admin:clear:${ip}`, Math.max(10, Math.floor(RATE_LIMITS.admin.maxAttempts / 6)), RATE_LIMITS.admin.windowMs)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec))
    return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
  }

  try {
    const db = await getAnalyticsDb()
    await Promise.all([
      db.collection('visitors').deleteMany({}),
      db.collection('pageViews').deleteMany({}),
      db.collection('clicks').deleteMany({}),
    ])
    return res.status(200).json({ ok: true })
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to clear analytics right now.', err)
  }
}
