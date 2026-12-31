import type { IncomingMessage } from 'http'
import crypto from 'crypto'
import { getAnalyticsDb } from '../_lib/mongodb.js'
import {
  type ApiResponse,
  RATE_LIMITS,
  getClientIp,
  checkRateLimit,
  isValidOtp,
  sendGenericError,
} from '../_lib/security.js'
import {
  parseUserAgent,
  isIpBlocked,
  isDeviceBlocked,
  createOrUpdateAdminSession,
  logLoginAttempt,
} from '../_lib/securityStore.js'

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
      if (raw.length > 8192) req.destroy()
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

const cleanEnv = (v?: string) => (v || '').trim().replace(/^["']|["']$/g, '')

export default async function handler(req: VercelRequest, res: ApiResponse) {
  if (req.method !== 'POST') return sendGenericError(res, 405, 'Method not allowed')

  const ip = getClientIp(req)
  const uaInfo = parseUserAgent(String(req.headers['user-agent'] || ''))

  const blocked = await isIpBlocked(ip)
  if (blocked) {
    return res.status(403).json({
      blocked: true,
      error: 'Your IP has been blocked. Contact admin to unblock.',
    })
  }

  const limit = checkRateLimit(`auth:otp:burst:${ip}`, RATE_LIMITS.auth.maxAttempts * 2, 60 * 1000)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec))
    return res.status(429).json({
      error: `Too many requests. Please wait ${limit.retryAfterSec}s before trying again.`,
    })
  }

  const adminEmail = cleanEnv(process.env.ADMIN_EMAIL)
  if (!adminEmail) return sendGenericError(res, 500, 'Authentication service is not configured.')

  try {
    const body = await parseBody(req)
    const submittedOtp = body.otp
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : ''

    if (deviceId && (await isDeviceBlocked(deviceId))) {
      return res.status(403).json({
        blocked: true,
        error: 'This device has been blocked by admin.',
      })
    }

    if (!isValidOtp(submittedOtp)) {
      return sendGenericError(res, 400, 'Please enter a valid 6-digit OTP.')
    }

    let record: { otp: string; expiresAt: number; attempts: number } | null = null
    let usedDb = false

    try {
      const db = await getAnalyticsDb()
      const found = await db.collection('admin_otps').findOne({ email: adminEmail })
      if (found) {
        record = {
          otp: String(found.otp),
          expiresAt: Number(found.expiresAt),
          attempts: Number(found.attempts || 0),
        }
        usedDb = true
      }
    } catch {
      // fallback
    }

    if (!record && global._otpMetaMem?.email === adminEmail) {
      record = {
        otp: global._otpMetaMem.otp,
        expiresAt: global._otpMetaMem.expiresAt,
        attempts: global._otpMetaMem.attempts,
      }
    }

    if (!record) return sendGenericError(res, 400, 'No active OTP found. Please request a new OTP.')

    if (Date.now() > record.expiresAt) {
      return sendGenericError(res, 400, 'OTP expired. Please resend a new OTP.')
    }

    if (record.attempts >= 3) {
      return sendGenericError(res, 401, 'Maximum OTP attempts (3/3) reached. Please resend a new OTP.')
    }

    const a = Buffer.from(submittedOtp.trim())
    const b = Buffer.from(record.otp)
    const otpMatch = a.length === b.length && crypto.timingSafeEqual(a, b)

    if (!otpMatch) {
      const nextAttempts = record.attempts + 1
      if (global._otpMetaMem?.email === adminEmail) {
        global._otpMetaMem.attempts = nextAttempts
      }
      if (usedDb) {
        try {
          const db = await getAnalyticsDb()
          if (nextAttempts >= 3) {
            await db.collection('admin_otps').deleteOne({ email: adminEmail })
          } else {
            await db.collection('admin_otps').updateOne({ email: adminEmail }, { $set: { attempts: nextAttempts } })
          }
        } catch {
          // ignore
        }
      }
      if (nextAttempts >= 3) global._otpMetaMem = undefined

      await logLoginAttempt({
        ip,
        ...uaInfo,
        action: 'OTP_FAILED',
        note: `OTP attempt ${nextAttempts}/3 failed`,
      })

      return res.status(401).json({
        error:
          nextAttempts >= 3
            ? 'Maximum OTP attempts (3/3) reached. Please restart login.'
            : `Wrong OTP. ${3 - nextAttempts} attempt${3 - nextAttempts === 1 ? '' : 's'} remaining.`,
      })
    }

    // Success — consume OTP & log
    if (usedDb) {
      try {
        const db = await getAnalyticsDb()
        await db.collection('admin_otps').deleteOne({ email: adminEmail })
      } catch {
        // ignore
      }
    }
    global._otpMetaMem = undefined

    const session = await createOrUpdateAdminSession(deviceId, ip, uaInfo)

    await logLoginAttempt({
      ip,
      deviceId: session.deviceId,
      ...uaInfo,
      action: 'OTP_SUCCESS',
      note: 'Admin logged in successfully',
    })

    return res.status(200).json({
      ok: true,
      sessionId: session.sessionId,
      deviceId: session.deviceId,
    })
  } catch (err) {
    return sendGenericError(res, 500, 'Verification failed. Please try again.', err)
  }
}
