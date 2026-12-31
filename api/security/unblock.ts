import type { IncomingMessage } from 'http'
import { type ApiResponse, isStrictString, sendGenericError } from '../_lib/security.js'
import { unblockIp } from '../_lib/securityStore.js'

interface VercelRequest extends IncomingMessage {
  method?: string
  body?: unknown
}

async function parseBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>
  if (typeof req.body === 'string') return JSON.parse(req.body) as Record<string, unknown>
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 4096) req.destroy()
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

export default async function handler(req: VercelRequest, res: ApiResponse) {
  if (req.method !== 'POST') return sendGenericError(res, 405, 'Method not allowed')
  try {
    const body = await parseBody(req)
    const ip = body.ip
    if (!isStrictString(ip, 3, 64)) {
      return sendGenericError(res, 400, 'Valid IP address required.')
    }
    await unblockIp(ip.trim())
    return res.status(200).json({ ok: true, ip: ip.trim() })
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to unblock IP.', err)
  }
}
