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
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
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
    console.error('Analytics clear error:', err)
    return res.status(500).json({ error: 'Database unavailable' })
  }
}
