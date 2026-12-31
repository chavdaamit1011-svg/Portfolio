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

declare global {
  // eslint-disable-next-line no-var
  var _adminOtpFallback: { email: string; otp: string; expiresAt: number } | undefined
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const body = await parseBody(req)
    const submittedOtp = String(body.otp || '').trim()
    const adminEmail = process.env.ADMIN_EMAIL || 'chavdaamit1011@gmail.com'

    if (!submittedOtp || submittedOtp.length !== 6) {
      return res.status(400).json({ error: 'Please enter the 6-digit OTP.' })
    }

    let record: { otp?: string; expiresAt?: number } | null = null
    let usedDb = false

    try {
      const db = await getAnalyticsDb()
      const found = await db.collection('admin_otps').findOne({ email: adminEmail })
      if (found) {
        record = { otp: String(found.otp), expiresAt: Number(found.expiresAt) }
        usedDb = true
      }
    } catch {
      // Fallback to in-memory
    }

    if (!record && global._adminOtpFallback?.email === adminEmail) {
      record = global._adminOtpFallback
    }

    if (!record || !record.otp || !record.expiresAt) {
      return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' })
    }

    if (Date.now() > record.expiresAt) {
      return res.status(400).json({ error: 'OTP expired. Please request a new OTP.' })
    }

    if (submittedOtp !== record.otp) {
      return res.status(401).json({ error: 'Invalid OTP. Please check your email and try again.' })
    }

    // Consume OTP so it cannot be reused
    if (usedDb) {
      try {
        const db = await getAnalyticsDb()
        await db.collection('admin_otps').deleteOne({ email: adminEmail })
      } catch {
        // ignore
      }
    }
    if (global._adminOtpFallback?.email === adminEmail) {
      global._adminOtpFallback = undefined
    }

    return res.status(200).json({ ok: true, email: adminEmail })
  } catch (err) {
    console.error('Verify OTP error:', err)
    return res.status(500).json({ error: 'Verification failed. Please try again.' })
  }
}
