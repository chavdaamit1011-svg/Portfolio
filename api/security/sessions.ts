import type { IncomingMessage } from 'http'
import { type ApiResponse, sendGenericError } from '../_lib/security.js'
import {
  revokeSession,
  blockDevice,
  unblockDevice,
} from '../_lib/securityStore.js'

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
    const action = typeof body.action === 'string' ? body.action.trim() : ''
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : ''

    if (action === 'revoke') {
      if (!sessionId) return sendGenericError(res, 400, 'sessionId is required.')
      await revokeSession(sessionId)
      return res.status(200).json({ ok: true, action, sessionId })
    }

    if (action === 'block_device') {
      if (!deviceId) return sendGenericError(res, 400, 'deviceId is required.')
      await blockDevice(deviceId, 'Blocked by admin from Security panel')
      return res.status(200).json({ ok: true, action, deviceId })
    }

    if (action === 'unblock_device') {
      if (!deviceId) return sendGenericError(res, 400, 'deviceId is required.')
      await unblockDevice(deviceId)
      return res.status(200).json({ ok: true, action, deviceId })
    }

    return sendGenericError(res, 400, 'Invalid action.')
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to update device session.', err)
  }
}
