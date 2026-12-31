import type { IncomingMessage, ServerResponse } from 'http'
import { getAnalyticsDb } from '../_lib/mongodb'

interface VercelRequest extends IncomingMessage {
  method?: string
  body?: unknown
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse
  json: (body: unknown) => void
}

async function parseBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>
  }
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {})
      } catch {
        resolve({})
      }
    })
  })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const db = await getAnalyticsDb()
    const payload = await parseBody(req)
    const type = String(payload.type || '')

    if (type === 'visitor') {
      const visitor = payload.data as Record<string, unknown> | undefined
      if (!visitor?.deviceId) {
        return res.status(400).json({ error: 'deviceId is required' })
      }
      const isNewSession = Boolean(payload.isNewSession)

      await db.collection('visitors').updateOne(
        { deviceId: visitor.deviceId },
        {
          $set: {
            lastSeen: visitor.lastSeen,
            lastPage: visitor.lastPage,
            deviceType: visitor.deviceType,
            browser: visitor.browser,
            os: visitor.os,
            screen: visitor.screen,
            language: visitor.language,
            timezone: visitor.timezone,
            referrer: visitor.referrer,
          },
          $setOnInsert: {
            deviceId: visitor.deviceId,
            firstSeen: visitor.firstSeen,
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
      if (!pv?.id || !pv?.deviceId) {
        return res.status(400).json({ error: 'Invalid pageView payload' })
      }
      await db.collection('pageViews').updateOne(
        { id: pv.id },
        { $set: pv },
        { upsert: true }
      )
      return res.status(200).json({ ok: true })
    }

    if (type === 'pageDuration') {
      const pvId = String(payload.id || '')
      const deviceId = String(payload.deviceId || '')
      const durationSec = Number(payload.durationSec || 0)
      const deltaSec = Number(payload.deltaSec || 0)
      const leftAt = String(payload.leftAt || new Date().toISOString())

      if (!pvId || !deviceId) {
        return res.status(400).json({ error: 'id and deviceId required' })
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
      if (!clk?.id || !clk?.deviceId) {
        return res.status(400).json({ error: 'Invalid click payload' })
      }
      await db.collection('clicks').updateOne(
        { id: clk.id },
        { $set: clk },
        { upsert: true }
      )
      await db.collection('visitors').updateOne(
        { deviceId: clk.deviceId },
        { $inc: { totalClicks: 1 }, $set: { lastSeen: clk.timestamp } }
      )
      return res.status(200).json({ ok: true })
    }

    return res.status(400).json({ error: 'Unknown event type' })
  } catch (err) {
    console.error('Analytics track error:', err)
    return res.status(500).json({ error: 'Database unavailable' })
  }
}
