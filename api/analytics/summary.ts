import type { IncomingMessage, ServerResponse } from 'http'
import { getAnalyticsDb } from '../_lib/mongodb'

interface VercelRequest extends IncomingMessage {
  method?: string
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse
  json: (body: unknown) => void
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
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
    console.error('Analytics summary error:', err)
    return res.status(500).json({ error: 'Database unavailable' })
  }
}
