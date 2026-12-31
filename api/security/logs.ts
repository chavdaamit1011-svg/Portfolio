import type { IncomingMessage } from 'http'
import { type ApiResponse, sendGenericError } from '../_lib/security.js'
import { getSecurityOverview } from '../_lib/securityStore.js'

interface VercelRequest extends IncomingMessage {
  method?: string
}

export default async function handler(req: VercelRequest, res: ApiResponse) {
  if (req.method !== 'GET') return sendGenericError(res, 405, 'Method not allowed')
  try {
    const data = await getSecurityOverview()
    return res.status(200).json(data)
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to load security logs.', err)
  }
}
