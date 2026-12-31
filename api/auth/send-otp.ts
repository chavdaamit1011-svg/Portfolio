import type { IncomingMessage } from 'http'
import crypto from 'crypto'
import nodemailer from 'nodemailer'
import { getAnalyticsDb } from '../_lib/mongodb.js'
import {
  type ApiResponse,
  RATE_LIMITS,
  getClientIp,
  checkRateLimit,
  isValidPin,
  sendGenericError,
} from '../_lib/security.js'
import {
  parseUserAgent,
  isIpBlocked,
  isDeviceBlocked,
  logLoginAttempt,
  incrementPinFailure,
  resetPinFailures,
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

  // 1. Check if IP is blocked first
  const blocked = await isIpBlocked(ip)
  if (blocked) {
    return res.status(403).json({
      blocked: true,
      error: 'Your IP has been blocked due to 3 wrong PIN attempts. Contact admin to unblock.',
    })
  }

  // 2. Strict burst rate limit (prevents 200 requests/min flood)
  const burstLimit = checkRateLimit(
    `auth:pin:burst:${ip}`,
    RATE_LIMITS.auth.maxAttempts,
    60 * 1000
  )
  if (!burstLimit.allowed) {
    await logLoginAttempt({
      ip,
      ...uaInfo,
      action: 'RATE_LIMITED',
      note: 'Exceeded PIN request burst limit',
    })
    res.setHeader('Retry-After', String(burstLimit.retryAfterSec))
    return res.status(429).json({
      error: `Too many requests. Please wait ${burstLimit.retryAfterSec}s before trying again.`,
    })
  }

  const adminEmail = cleanEnv(process.env.ADMIN_EMAIL)
  const expectedPin = cleanEnv(process.env.ADMIN_PIN)
  const emailUser = cleanEnv(process.env.EMAIL_USER)
  const emailPass = cleanEnv(process.env.EMAIL_PASS)

  if (!expectedPin || !adminEmail || !emailUser || !emailPass) {
    return sendGenericError(res, 500, 'Authentication service is not configured.')
  }

  try {
    const body = await parseBody(req)
    const rawPin = typeof body.pin === 'string' ? body.pin.trim() : ''
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : ''
    const isResend = Boolean(body.isResend)

    if (deviceId && (await isDeviceBlocked(deviceId))) {
      return res.status(403).json({
        blocked: true,
        error: 'This device has been blocked by admin.',
      })
    }

    if (!isValidPin(rawPin)) {
      const fail = await incrementPinFailure(ip, rawPin || '(invalid)', uaInfo, 3)
      await logLoginAttempt({
        ip,
        ...uaInfo,
        action: fail.blocked ? 'IP_BLOCKED' : 'PIN_FAILED',
        attemptedPin: rawPin || '(invalid)',
        note: fail.blocked ? 'IP blocked after 3 invalid PIN attempts' : `Attempt ${fail.count}/3`,
      })
      if (fail.blocked) {
        return res.status(403).json({
          blocked: true,
          error: 'Your IP has been blocked due to 3 wrong PIN attempts.',
        })
      }
      return res.status(400).json({
        error: `Wrong PIN. ${3 - fail.count} attempt${3 - fail.count === 1 ? '' : 's'} remaining.`,
      })
    }

    // Constant-time PIN verification
    const a = Buffer.from(rawPin)
    const b = Buffer.from(expectedPin)
    const pinMatch = a.length === b.length && crypto.timingSafeEqual(a, b)

    if (!pinMatch) {
      const fail = await incrementPinFailure(ip, rawPin, uaInfo, 3)
      await logLoginAttempt({
        ip,
        ...uaInfo,
        action: fail.blocked ? 'IP_BLOCKED' : 'PIN_FAILED',
        attemptedPin: rawPin,
        note: fail.blocked ? 'IP blocked after 3 wrong PIN attempts' : `Attempt ${fail.count}/3`,
      })
      if (fail.blocked) {
        return res.status(403).json({
          blocked: true,
          error: 'Your IP has been blocked due to 3 wrong PIN attempts.',
        })
      }
      return res.status(401).json({
        error: `Wrong PIN. ${3 - fail.count} attempt${3 - fail.count === 1 ? '' : 's'} remaining.`,
      })
    }

    // Reset PIN failures on valid PIN
    await resetPinFailures(ip)

    // Enforce max 2 resends per OTP session
    let existingResendCount = 0
    try {
      const db = await getAnalyticsDb()
      const existing = await db.collection('admin_otps').findOne({ email: adminEmail })
      if (existing && typeof existing.resendCount === 'number') {
        existingResendCount = existing.resendCount
      }
    } catch {
      if (global._otpMetaMem?.email === adminEmail) {
        existingResendCount = global._otpMetaMem.resendCount
      }
    }

    const nextResendCount = isResend ? existingResendCount + 1 : 0
    if (isResend && nextResendCount > 2) {
      return res.status(429).json({
        error: 'Maximum OTP resends reached (2/2). Please restart login later.',
        resendsLeft: 0,
      })
    }

    const otp = String(crypto.randomInt(100000, 999999))
    const expiresAt = Date.now() + 60 * 1000 // 60 seconds

    global._otpMetaMem = {
      email: adminEmail,
      otp,
      expiresAt,
      attempts: 0,
      resendCount: nextResendCount,
    }

    try {
      const db = await getAnalyticsDb()
      await db.collection('admin_otps').updateOne(
        { email: adminEmail },
        {
          $set: {
            email: adminEmail,
            otp,
            expiresAt,
            attempts: 0,
            resendCount: nextResendCount,
            createdAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      )
    } catch (dbErr) {
      console.error('OTP MongoDB fallback triggered:', dbErr)
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: emailUser, pass: emailPass },
    })

    await transporter.sendMail({
      from: `"Portfolio Admin Security" <${emailUser}>`,
      to: adminEmail,
      subject: 'Your Admin Panel Login OTP',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; border-radius: 20px; background: #f8fbff; border: 1px solid #dbeafe;">
          <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">Admin Login Verification</h2>
          <p style="margin: 0 0 20px; color: #475569; font-size: 14px;">
            Use the OTP below to complete login to your portfolio admin panel:
          </p>
          <div style="background: #ffffff; border: 1px solid #bfdbfe; border-radius: 14px; padding: 18px; text-align: center; margin-bottom: 18px;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #1d4ed8;">${otp}</span>
          </div>
          <p style="margin: 0; color: #64748b; font-size: 12px;">
            This OTP expires in <strong>60 seconds</strong>.
          </p>
        </div>
      `,
    })

    if (isResend) {
      await logLoginAttempt({
        ip,
        deviceId: deviceId || undefined,
        ...uaInfo,
        action: 'OTP_RESENT',
        note: `Resend ${nextResendCount}/2`,
      })
    }

    return res.status(200).json({
      ok: true,
      expiresInSec: 60,
      resendsLeft: Math.max(0, 2 - nextResendCount),
    })
  } catch (err) {
    return sendGenericError(res, 500, 'Unable to send OTP right now. Please try again later.', err)
  }
}
