import type { IncomingMessage, ServerResponse } from 'http'
import crypto from 'crypto'
import nodemailer from 'nodemailer'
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

function maskEmail(email: string): string {
  const [name, domain] = email.split('@')
  if (!name || !domain) return '***'
  const visible = name.slice(0, Math.min(3, name.length))
  return `${visible}***@${domain}`
}

// Fallback in-memory OTP store if MongoDB is temporarily unreachable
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
    const pin = String(body.pin || '').trim()

    const expectedPin = process.env.ADMIN_PIN || '8824'
    const adminEmail = process.env.ADMIN_EMAIL || 'chavdaamit1011@gmail.com'
    const emailUser = process.env.EMAIL_USER
    const emailPass = process.env.EMAIL_PASS

    if (!pin || pin !== expectedPin) {
      return res.status(401).json({ error: 'Invalid PIN. Please try again.' })
    }

    if (!emailUser || !emailPass) {
      return res.status(500).json({ error: 'Email credentials are not configured on server.' })
    }

    const otp = String(crypto.randomInt(100000, 999999))
    const expiresAt = Date.now() + 5 * 60 * 1000 // 5 minutes

    // Store OTP in MongoDB (with graceful fallback to memory)
    try {
      const db = await getAnalyticsDb()
      await db.collection('admin_otps').updateOne(
        { email: adminEmail },
        {
          $set: {
            email: adminEmail,
            otp,
            expiresAt,
            createdAt: new Date().toISOString(),
          },
        },
        { upsert: true }
      )
    } catch {
      global._adminOtpFallback = { email: adminEmail, otp, expiresAt }
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    })

    await transporter.sendMail({
      from: `"Portfolio Admin Security" <${emailUser}>`,
      to: adminEmail,
      subject: 'Your Admin Panel Login OTP',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; border-radius: 20px; background: #f8fbff; border: 1px solid #dbeafe;">
          <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">Admin Login Verification</h2>
          <p style="margin: 0 0 20px; color: #475569; font-size: 14px;">
            A PIN verification succeeded for your portfolio admin panel. Use the OTP below to complete login:
          </p>
          <div style="background: #ffffff; border: 1px solid #bfdbfe; border-radius: 14px; padding: 18px; text-align: center; margin-bottom: 18px;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #1d4ed8;">${otp}</span>
          </div>
          <p style="margin: 0; color: #64748b; font-size: 12px;">
            This OTP expires in <strong>5 minutes</strong>. If you did not attempt to log in, please ignore this email.
          </p>
        </div>
      `,
    })

    return res.status(200).json({
      ok: true,
      maskedEmail: maskEmail(adminEmail),
      expiresInSec: 300,
    })
  } catch (err) {
    console.error('Send OTP error:', err)
    return res.status(500).json({ error: 'Failed to send OTP email. Check server SMTP credentials.' })
  }
}
