import type { IncomingMessage } from 'http'
import { type ApiResponse, getClientIp, sendGenericError } from '../_lib/security.js'
import { isIpBlocked } from '../_lib/securityStore.js'

interface VercelRequest extends IncomingMessage {
  method?: string
}

export default async function handler(req: VercelRequest, res: ApiResponse) {
  if (req.method !== 'GET') return sendGenericError(res, 405, 'Method not allowed')
  try {
    const ip = getClientIp(req)
    const blocked = await isIpBlocked(ip)
    return res.status(200).json({
      blocked: Boolean(blocked),
      ip,
      reason: blocked?.reason || null,
    })
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to check status.', err)
  }
}
