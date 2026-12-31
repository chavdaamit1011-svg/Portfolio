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
  if (req.method !== 'GET') {
    return sendGenericError(res, 405, 'Method not allowed')
  }

  const ip = getClientIp(req)
  const limit = checkRateLimit(`admin:summary:${ip}`, RATE_LIMITS.admin.maxAttempts, RATE_LIMITS.admin.windowMs)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec))
    return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
  }

  try {
    const db = await getAnalyticsDb()

    const [visitors, pageViews, clicks] = await Promise.all([
      db.collection('visitors').find({}, { projection: { _id: 0 } }).sort({ lastSeen: -1 }).limit(200).toArray(),
      db.collection('pageViews').find({}, { projection: { _id: 0 } }).sort({ enteredAt: -1 }).limit(600).toArray(),
      db.collection('clicks').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(800).toArray(),
    ])

    return res.status(200).json({
      source: 'mongodb',
      visitors,
      pageViews,
      clicks,
      gtmEvents: [],
    })
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to load analytics right now.', err)
  }
}
