import type { IncomingMessage } from 'http'
import { getAnalyticsDb } from './_lib/mongodb.js'
import {
  type ApiResponse,
  RATE_LIMITS,
  getClientIp,
  checkRateLimit,
  isSafeHttpUrl,
  isSafeDataUrl,
  isStrictString,
  sendGenericError,
} from './_lib/security.js'

interface VercelRequest extends IncomingMessage {
  method?: string
  body?: unknown
}

const MAX_BODY_BYTES = 8 * 1024 * 1024 // 8 MB max (base64 PDF/image payloads)
const MAX_IMAGE_BYTES = 3 * 1024 * 1024
const MAX_PDF_BYTES = 5 * 1024 * 1024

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
      if (raw.length > MAX_BODY_BYTES) {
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

const ALLOWED_SECTIONS = ['projects', 'skills', 'certificates', 'experience', 'education', 'resume'] as const

function isSafeInlineSvg(val: string): boolean {
  const lower = val.toLowerCase()
  if (!lower.startsWith('data:image/svg+xml')) return false
  // Block any executable content inside inline SVG
  if (/<script|javascript:|onload=|onerror=|onclick=|<foreignobject|<iframe/i.test(val)) {
    return false
  }
  return val.length < 32 * 1024
}

function validateMediaField(val: unknown, kinds: Array<'pdf' | 'image'>, maxBytes: number): boolean {
  if (!val || (typeof val === 'string' && !val.trim())) return true
  if (typeof val !== 'string') return false
  if (val.startsWith('data:')) {
    if (kinds.includes('image') && isSafeInlineSvg(val)) return true
    return isSafeDataUrl(val, kinds, maxBytes)
  }
  return isSafeHttpUrl(val)
}

function validateSectionItems(section: string, items: unknown[]): boolean {
  if (items.length > 200) return false
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') return false
    const item = raw as Record<string, unknown>

    if (section === 'resume') {
      if (!isStrictString(item.fileName, 1, 140)) return false
      if (!validateMediaField(item.fileUrl, ['pdf'], MAX_PDF_BYTES)) return false
    } else if (section === 'projects') {
      if (!isStrictString(item.title, 1, 120)) return false
      if (!validateMediaField(item.imgUrl, ['image', 'pdf'], MAX_PDF_BYTES)) return false
      if (!isSafeHttpUrl(item.liveUrl) || !isSafeHttpUrl(item.githubUrl)) return false
    } else if (section === 'certificates') {
      if (!isStrictString(item.title, 1, 160)) return false
      if (!validateMediaField(item.imageUrl, ['image', 'pdf'], MAX_PDF_BYTES)) return false
      if (!isSafeHttpUrl(item.credentialUrl)) return false
    } else if (section === 'experience') {
      if (!isStrictString(item.role, 1, 140) || !isStrictString(item.company, 1, 140)) return false
      if (!validateMediaField(item.companyLogoUrl, ['image'], MAX_IMAGE_BYTES)) return false
    } else if (section === 'education') {
      if (!isStrictString(item.degree, 1, 160) || !isStrictString(item.institution, 1, 160)) return false
      if (!validateMediaField(item.logoUrl, ['image'], MAX_IMAGE_BYTES)) return false
    } else if (section === 'skills') {
      if (!isStrictString(item.name, 1, 80)) return false
    }
  }
  return true
}

export default async function handler(req: VercelRequest, res: ApiResponse) {
  const ip = getClientIp(req)
  const limit = checkRateLimit(
    `admin:content:${ip}`,
    RATE_LIMITS.admin.maxAttempts,
    RATE_LIMITS.admin.windowMs
  )
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec))
    return res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
  }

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
        return sendGenericError(res, 400, 'Invalid content section.')
      }
      if (!Array.isArray(body.items) || !validateSectionItems(section, body.items)) {
        return sendGenericError(res, 400, 'Invalid content payload or unsafe file format.')
      }

      await col.updateOne(
        { section },
        { $set: { section, items: body.items, updatedAt: new Date().toISOString() } },
        { upsert: true }
      )
      return res.status(200).json({ ok: true })
    }

    return sendGenericError(res, 405, 'Method not allowed')
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to process request right now.', err)
  }
}
