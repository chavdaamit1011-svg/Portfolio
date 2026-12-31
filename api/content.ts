import type { IncomingMessage, ServerResponse } from 'http'
import { getAnalyticsDb } from './_lib/mongodb'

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

const ALLOWED_SECTIONS = ['projects', 'skills', 'certificates', 'experience', 'education', 'resume'] as const

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const db = await getAnalyticsDb()
    const col = db.collection('portfolio_content')

    if (req.method === 'GET') {
      const docs = await col.find({}, { projection: { _id: 0 } }).toArray()
      const data: Record<string, unknown> = {}
      for (const doc of docs) {
        if (typeof doc.section === 'string') {
          data[doc.section] = doc.items || []
        }
      }
      return res.status(200).json({ source: 'mongodb', data })
    }

    if (req.method === 'POST') {
      const body = await parseBody(req)
      const section = String(body.section || '')
      if (!ALLOWED_SECTIONS.includes(section as (typeof ALLOWED_SECTIONS)[number])) {
        return res.status(400).json({ error: 'Invalid section' })
      }
      const items = Array.isArray(body.items) ? body.items : []
      await col.updateOne(
        { section },
        { $set: { section, items, updatedAt: new Date().toISOString() } },
        { upsert: true }
      )
      return res.status(200).json({ ok: true })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('Content API error:', err)
    return res.status(500).json({ error: 'Database unavailable' })
  }
}
