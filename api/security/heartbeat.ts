import type { IncomingMessage } from 'http'
import { type ApiResponse, getClientIp, sendGenericError } from '../_lib/security.js'
import { validateAndTouchSession } from '../_lib/securityStore.js'

interface VercelRequest extends IncomingMessage {
  method?: string
  body?: unknown
}

async function parseBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>
    } catch {
      return {}
    }
  }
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
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId : ''
    const ip = getClientIp(req)

    const result = await validateAndTouchSession(sessionId, deviceId, ip)
    if (!result.valid) {
      return res.status(401).json({ valid: false, reason: result.reason, ip })
    }
    return res.status(200).json({ valid: true, ip })
  } catch (err) {
    return sendGenericError(res, 500, 'Heartbeat check failed.', err)
  }
}
