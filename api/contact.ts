import type { IncomingMessage } from 'http'
import nodemailer from 'nodemailer'
import { getAnalyticsDb } from './_lib/mongodb.js'
import {
  type ApiResponse,
  getClientIp,
  checkRateLimit,
  isStrictString,
  sendGenericError,
} from './_lib/security.js'
import { parseUserAgent } from './_lib/securityStore.js'

interface VercelRequest extends IncomingMessage {
  method?: string
  url?: string
  body?: unknown
}

export type LeadStatus = 'new' | 'read' | 'replied'

export interface ContactLead {
  id: string
  name: string
  email: string
  message: string
  status: LeadStatus
  ip: string
  os: string
  browser: string
  deviceType: string
  createdAt: string
  updatedAt?: string
}

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
const VALID_STATUSES = new Set<LeadStatus>(['new', 'read', 'replied'])

const cleanEnv = (v?: string) => (v || '').trim().replace(/^["']|["']$/g, '')

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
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
      if (raw.length > 32768) req.destroy()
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
  // LIST LEADS
  if (req.method === 'GET') {
    try {
      const db = await getAnalyticsDb()
      const leads = await db
        .collection('contact_leads')
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(200)
        .toArray()
      return res.status(200).json({ leads })
    } catch (err) {
      return sendGenericError(res, 500, 'Unable to load contact leads.', err)
    }
  }

  // SUBMIT NEW LEAD
  if (req.method === 'POST') {
    const ip = getClientIp(req)
    const limit = checkRateLimit(`contact:submit:${ip}`, 5, 10 * 60 * 1000)
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec))
      return res.status(429).json({
        error: `Too many messages sent. Please wait ${limit.retryAfterSec}s before trying again.`,
      })
    }

    try {
      const body = await parseBody(req)
      const name = typeof body.name === 'string' ? body.name.trim() : ''
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      const message = typeof body.message === 'string' ? body.message.trim() : ''

      if (!isStrictString(name, 2, 100)) {
        return res.status(400).json({ error: 'Please enter a valid name (2-100 characters).' })
      }
      if (!EMAIL_REGEX.test(email) || email.length > 120) {
        return res.status(400).json({ error: 'Please enter a valid email address.' })
      }
      if (!isStrictString(message, 5, 2000)) {
        return res.status(400).json({ error: 'Please enter a message between 5 and 2000 characters.' })
      }

      const uaInfo = parseUserAgent(String(req.headers['user-agent'] || ''))
      const lead: ContactLead = {
        id: `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        email,
        message,
        status: 'new',
        ip,
        ...uaInfo,
        createdAt: new Date().toISOString(),
      }

      const db = await getAnalyticsDb()
      await db.collection('contact_leads').insertOne({ ...lead })

      // Notify admin email if SMTP is configured (fail gracefully so lead stays saved)
      let emailNotified = false
      const emailUser = cleanEnv(process.env.EMAIL_USER)
      const emailPass = cleanEnv(process.env.EMAIL_PASS)
      const adminEmail = cleanEnv(process.env.ADMIN_EMAIL) || emailUser

      if (emailUser && emailPass && adminEmail) {
        try {
          const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: emailUser, pass: emailPass },
          })
          await transporter.sendMail({
            from: `"Portfolio Contact" <${emailUser}>`,
            to: adminEmail,
            replyTo: email,
            subject: `New Contact Lead from ${name}`,
            html: `
              <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border-radius: 16px; background: #f8fafc; border: 1px solid #e2e8f0;">
                <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 20px;">New Portfolio Contact Lead</h2>
                <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 14px;">
                  <p style="margin: 0 0 8px; color: #334155; font-size: 14px;"><strong>Name:</strong> ${escapeHtml(name)}</p>
                  <p style="margin: 0 0 8px; color: #334155; font-size: 14px;"><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}" style="color: #2563eb;">${escapeHtml(email)}</a></p>
                  <p style="margin: 12px 0 4px; color: #334155; font-size: 14px;"><strong>Message:</strong></p>
                  <p style="margin: 0; color: #0f172a; font-size: 14px; white-space: pre-wrap; line-height: 1.55;">${escapeHtml(message)}</p>
                </div>
                <p style="margin: 0; color: #64748b; font-size: 12px;">
                  Device: ${escapeHtml(uaInfo.os)} • ${escapeHtml(uaInfo.browser)} (${escapeHtml(uaInfo.deviceType)}) | IP: ${escapeHtml(ip)}
                </p>
              </div>
            `,
          })
          emailNotified = true
        } catch (mailErr) {
          console.error('[API contact] Email notification failed:', mailErr)
        }
      }

      return res.status(200).json({ ok: true, id: lead.id, emailNotified })
    } catch (err) {
      return sendGenericError(res, 500, 'Unable to send your message right now.', err)
    }
  }

  // UPDATE LEAD STATUS
  if (req.method === 'PATCH') {
    try {
      const body = await parseBody(req)
      const id = typeof body.id === 'string' ? body.id.trim() : ''
      const status = typeof body.status === 'string' ? (body.status.trim() as LeadStatus) : ''
      if (!id || !VALID_STATUSES.has(status as LeadStatus)) {
        return res.status(400).json({ error: 'Valid lead id and status required.' })
      }
      const db = await getAnalyticsDb()
      await db.collection('contact_leads').updateOne(
        { id },
        { $set: { status, updatedAt: new Date().toISOString() } }
      )
      return res.status(200).json({ ok: true, id, status })
    } catch (err) {
      return sendGenericError(res, 500, 'Unable to update lead status.', err)
    }
  }

  // DELETE LEAD
  if (req.method === 'DELETE') {
    try {
      const body = await parseBody(req)
      const parsedUrl = new URL(req.url || '/api/contact', 'http://localhost')
      const id = (typeof body.id === 'string' ? body.id.trim() : '') || parsedUrl.searchParams.get('id') || ''
      if (!id) {
        return res.status(400).json({ error: 'Valid lead id required.' })
      }
      const db = await getAnalyticsDb()
      await db.collection('contact_leads').deleteOne({ id })
      return res.status(200).json({ ok: true, id })
    } catch (err) {
      return sendGenericError(res, 500, 'Unable to delete contact lead.', err)
    }
  }

  return sendGenericError(res, 405, 'Method not allowed')
}
