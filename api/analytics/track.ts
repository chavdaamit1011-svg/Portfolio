import type { IncomingMessage } from 'http'
import { getAnalyticsDb } from '../_lib/mongodb.js'
import {
  type ApiResponse,
  RATE_LIMITS,
  getClientIp,
  checkRateLimit,
  isStrictString,
  sendGenericError,
} from '../_lib/security.js'

interface VercelRequest extends IncomingMessage {
  method?: string
  body?: unknown
}

async function parseBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>
  }
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 16384) {
        req.destroy()
        reject(new Error('Payload too large'))
      }
    })
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {})
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
  })
}

export default async function handler(req: VercelRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return sendGenericError(res, 405, 'Method not allowed')
  }

  const ip = getClientIp(req)
  const limit = checkRateLimit(`pub:track:${ip}`, RATE_LIMITS.publicWrite.maxAttempts, RATE_LIMITS.publicWrite.windowMs)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec))
    return res.status(429).json({ error: 'Too many requests.' })
  }

  try {
    const db = await getAnalyticsDb()
    const payload = await parseBody(req)
    const type = String(payload.type || '')

    if (type === 'visitor') {
      const visitor = payload.data as Record<string, unknown> | undefined
      if (!visitor || !isStrictString(visitor.deviceId, 4, 64)) {
        return sendGenericError(res, 400, 'Invalid visitor payload.')
      }
      const isNewSession = Boolean(payload.isNewSession)

      await db.collection('visitors').updateOne(
        { deviceId: visitor.deviceId },
        {
          $set: {
            lastSeen: String(visitor.lastSeen || new Date().toISOString()).slice(0, 40),
            lastPage: String(visitor.lastPage || '/').slice(0, 200),
            deviceType: ['Desktop', 'Mobile', 'Tablet'].includes(String(visitor.deviceType))
              ? visitor.deviceType
              : 'Desktop',
            browser: String(visitor.browser || 'Other').slice(0, 40),
            os: String(visitor.os || 'Other').slice(0, 40),
            screen: String(visitor.screen || '').slice(0, 30),
            language: String(visitor.language || '').slice(0, 20),
            timezone: String(visitor.timezone || '').slice(0, 60),
            referrer: String(visitor.referrer || 'Direct').slice(0, 120),
          },
          $setOnInsert: {
            deviceId: visitor.deviceId,
            firstSeen: String(visitor.firstSeen || new Date().toISOString()).slice(0, 40),
            totalDurationSec: 0,
            totalClicks: 0,
          },
          $inc: {
            totalVisits: isNewSession ? 1 : 0,
          },
        },
        { upsert: true }
      )
      return res.status(200).json({ ok: true })
    }

    if (type === 'pageView') {
      const pv = payload.data as Record<string, unknown> | undefined
      if (!pv || !isStrictString(pv.id, 4, 64) || !isStrictString(pv.deviceId, 4, 64) || !isStrictString(pv.path, 1, 200)) {
        return sendGenericError(res, 400, 'Invalid page view payload.')
      }
      await db.collection('pageViews').updateOne(
        { id: pv.id },
        { $set: pv },
        { upsert: true }
      )
      return res.status(200).json({ ok: true })
    }

    if (type === 'pageDuration') {
      const pvId = payload.id
      const deviceId = payload.deviceId
      const durationSec = Number(payload.durationSec)
      const deltaSec = Number(payload.deltaSec)
      const leftAt = String(payload.leftAt || new Date().toISOString()).slice(0, 40)

      if (
        !isStrictString(pvId, 4, 64) ||
        !isStrictString(deviceId, 4, 64) ||
        !Number.isFinite(durationSec) ||
        durationSec < 0 ||
        durationSec > 86400 ||
        !Number.isFinite(deltaSec) ||
        deltaSec < 0 ||
        deltaSec > 86400
      ) {
        return sendGenericError(res, 400, 'Invalid duration payload.')
      }

      await db.collection('pageViews').updateOne(
        { id: pvId },
        { $max: { durationSec }, $set: { leftAt } }
      )

      if (deltaSec > 0) {
        await db.collection('visitors').updateOne(
          { deviceId },
          { $inc: { totalDurationSec: deltaSec }, $set: { lastSeen: leftAt } }
        )
      }
      return res.status(200).json({ ok: true })
    }

    if (type === 'click') {
      const clk = payload.data as Record<string, unknown> | undefined
      if (!clk || !isStrictString(clk.id, 4, 64) || !isStrictString(clk.deviceId, 4, 64) || !isStrictString(clk.label, 1, 100)) {
        return sendGenericError(res, 400, 'Invalid click payload.')
      }
      await db.collection('clicks').updateOne(
        { id: clk.id },
        { $set: clk },
        { upsert: true }
      )
      await db.collection('visitors').updateOne(
        { deviceId: clk.deviceId },
        { $inc: { totalClicks: 1 }, $set: { lastSeen: String(clk.timestamp || new Date().toISOString()).slice(0, 40) } }
      )
      return res.status(200).json({ ok: true })
    }

    return sendGenericError(res, 400, 'Unknown event type.')
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to record event right now.', err)
  }
}
