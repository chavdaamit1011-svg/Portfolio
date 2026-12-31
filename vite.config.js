import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import crypto from 'crypto'
import nodemailer from 'nodemailer'
import { MongoClient } from 'mongodb'

function parseUA(ua = '') {
  let deviceType = 'Desktop'
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) deviceType = 'Tablet'
  else if (/Mobile|iP(hone|od)|Android.*Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) deviceType = 'Mobile'
  let os = 'Other'
  if (/Windows NT/i.test(ua)) os = 'Windows'
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS'
  else if (/Linux/i.test(ua)) os = 'Linux'
  let browser = 'Other'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera'
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome'
  else if (/Firefox\//i.test(ua)) browser = 'Firefox'
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari'
  return { deviceType, os, browser }
}

function createLocalApiPlugin() {
  return {
    name: 'local-api-middleware',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '')
      const clean = (v) => (v || '').trim().replace(/^["']|["']$/g, '')

      const MONGODB_URI = clean(env.MONGODB_URI) || 'mongodb://127.0.0.1:27017/amit_portfolio'
      const MONGODB_DB_NAME = clean(env.MONGODB_DB_NAME) || 'amit_portfolio'
      const ADMIN_PIN = clean(env.ADMIN_PIN)
      const ADMIN_EMAIL = clean(env.ADMIN_EMAIL)
      const EMAIL_USER = clean(env.EMAIL_USER)
      const EMAIL_PASS = clean(env.EMAIL_PASS)
      const RL_AUTH_MAX = Number.parseInt(env.RL_AUTH_MAX || '5', 10) || 5

      let mongoClientPromise = null
      let otpMem = null
      const blockedMem = new Map()
      const blockedDevicesMem = new Map()
      const sessionsMem = new Map()
      const pinFailMem = new Map()
      const attemptsMem = []
      const contactLeadsMem = []
      const rateMem = new Map()

      const mergeIpHistory = (existing, newIp) => {
        const cleanIp = String(newIp || '').trim()
        const arr = Array.isArray(existing) ? existing.filter((x) => x && x !== cleanIp) : []
        if (cleanIp) arr.unshift(cleanIp)
        return arr.slice(0, 10)
      }

      const getDb = async () => {
        if (!mongoClientPromise) {
          const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 2500 })
          mongoClientPromise = client.connect().catch((err) => {
            mongoClientPromise = null
            throw err
          })
        }
        const client = await mongoClientPromise
        return client.db(MONGODB_DB_NAME)
      }

      const sendJson = (res, status, data) => {
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(data))
      }

      const getIp = (req) => {
        const fwd = req.headers['x-forwarded-for']
        let raw = typeof fwd === 'string' && fwd.trim() ? fwd.split(',')[0].trim() : req.socket?.remoteAddress || '127.0.0.1'
        if (raw === '::1' || raw === '::ffff:127.0.0.1') return '127.0.0.1'
        return raw.replace(/^::ffff:/, '')
      }

      const checkBurst = (key, max, windowMs) => {
        const now = Date.now()
        const arr = (rateMem.get(key) || []).filter((t) => now - t < windowMs)
        if (arr.length >= max) {
          rateMem.set(key, arr)
          return { allowed: false, retryAfter: Math.max(1, Math.ceil((windowMs - (now - arr[0])) / 1000)) }
        }
        arr.push(now)
        rateMem.set(key, arr)
        return { allowed: true, retryAfter: 0 }
      }

      const logAttempt = async (entry) => {
        const full = {
          id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          ...entry,
          attemptedPin: entry.attemptedPin ? String(entry.attemptedPin).slice(0, 16) : undefined,
          timestamp: new Date().toISOString(),
        }
        attemptsMem.unshift(full)
        if (attemptsMem.length > 200) attemptsMem.length = 200
        try {
          const db = await getDb()
          await db.collection('login_attempts').insertOne(full)
        } catch {
          // memory fallback
        }
      }

      const checkBlocked = async (ip) => {
        try {
          const db = await getDb()
          const doc = await db.collection('blocked_ips').findOne({ ip }, { projection: { _id: 0 } })
          if (doc) return doc
        } catch {
          // memory fallback
        }
        return blockedMem.get(ip) || null
      }

      const readBody = (req) =>
        new Promise((resolve) => {
          let raw = ''
          req.on('data', (chunk) => {
            raw += chunk
          })
          req.on('end', () => {
            try {
              resolve(raw ? JSON.parse(raw) : {})
            } catch {
              resolve({})
            }
          })
        })

      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0]
        if (!url.startsWith('/api/')) return next()

        const ip = getIp(req)
        const ua = parseUA(String(req.headers['user-agent'] || ''))

        try {
          // Security Status
          if (url === '/api/security/status' && req.method === 'GET') {
            const b = await checkBlocked(ip)
            return sendJson(res, 200, { blocked: Boolean(b), ip, reason: b?.reason || null })
          }

          // Security Logs (includes Gmail-style activeSessions & blockedDevices)
          if (url === '/api/security/logs' && req.method === 'GET') {
            try {
              const db = await getDb()
              const [blockedIps, blockedDevices, activeSessions, attempts] = await Promise.all([
                db.collection('blocked_ips').find({}, { projection: { _id: 0 } }).sort({ blockedAt: -1 }).limit(100).toArray(),
                db.collection('blocked_devices').find({}, { projection: { _id: 0 } }).sort({ blockedAt: -1 }).limit(100).toArray(),
                db.collection('admin_sessions').find({ status: 'active' }, { projection: { _id: 0 } }).sort({ lastActiveAt: -1 }).limit(50).toArray(),
                db.collection('login_attempts').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(150).toArray(),
              ])
              return sendJson(res, 200, { blockedIps, blockedDevices, activeSessions, attempts })
            } catch {
              return sendJson(res, 200, {
                blockedIps: Array.from(blockedMem.values()),
                blockedDevices: Array.from(blockedDevicesMem.values()),
                activeSessions: Array.from(sessionsMem.values()).filter((s) => s.status === 'active'),
                attempts: [...attemptsMem],
              })
            }
          }

          // Security Heartbeat (auto-logout revoked/blocked devices & track Wi-Fi IP changes)
          if (url === '/api/security/heartbeat' && req.method === 'POST') {
            const body = await readBody(req)
            const sessionId = String(body.sessionId || '').trim()
            const deviceId = String(body.deviceId || '').trim()

            let devBlocked = blockedDevicesMem.get(deviceId) || null
            if (!devBlocked && deviceId) {
              try {
                const db = await getDb()
                devBlocked = await db.collection('blocked_devices').findOne({ deviceId })
              } catch {
                // ignore
              }
            }
            if (devBlocked) return sendJson(res, 401, { valid: false, reason: 'device_blocked', ip })

            const ipBlk = await checkBlocked(ip)
            if (ipBlk) return sendJson(res, 401, { valid: false, reason: 'ip_blocked', ip })

            if (!sessionId) return sendJson(res, 200, { valid: true, ip })

            let sess = null
            try {
              const db = await getDb()
              sess = await db.collection('admin_sessions').findOne({ sessionId }, { projection: { _id: 0 } })
            } catch {
              // ignore
            }
            if (!sess) sess = sessionsMem.get(sessionId) || null
            if (!sess || sess.status !== 'active') return sendJson(res, 401, { valid: false, reason: 'session_revoked', ip })

            const now = new Date().toISOString()
            const ipHistory = mergeIpHistory(sess.ipHistory, ip)
            sess = { ...sess, currentIp: ip, ipHistory, lastActiveAt: now }
            sessionsMem.set(sessionId, sess)
            try {
              const db = await getDb()
              await db.collection('admin_sessions').updateOne({ sessionId }, { $set: { currentIp: ip, ipHistory, lastActiveAt: now } })
            } catch {
              // ignore
            }
            return sendJson(res, 200, { valid: true, ip })
          }

          // Manage Active Sessions & Blocked Devices
          if (url === '/api/security/sessions' && req.method === 'POST') {
            const body = await readBody(req)
            const action = String(body.action || '').trim()
            const sessionId = String(body.sessionId || '').trim()
            const deviceId = String(body.deviceId || '').trim()
            const now = new Date().toISOString()

            if (action === 'revoke' && sessionId) {
              const mem = sessionsMem.get(sessionId)
              if (mem) mem.status = 'revoked'
              try {
                const db = await getDb()
                await db.collection('admin_sessions').updateOne({ sessionId }, { $set: { status: 'revoked', lastActiveAt: now } })
              } catch {
                // ignore
              }
              return sendJson(res, 200, { ok: true, action, sessionId })
            }
            if (action === 'block_device' && deviceId) {
              let meta = { os: 'Other', browser: 'Other', deviceType: 'Desktop', lastIp: ip }
              for (const s of sessionsMem.values()) {
                if (s.deviceId === deviceId) {
                  meta = { os: s.os, browser: s.browser, deviceType: s.deviceType, lastIp: s.currentIp }
                  s.status = 'blocked'
                }
              }
              try {
                const db = await getDb()
                const sDoc = await db.collection('admin_sessions').findOne({ deviceId }, { sort: { lastActiveAt: -1 } })
                if (sDoc) meta = { os: sDoc.os, browser: sDoc.browser, deviceType: sDoc.deviceType, lastIp: sDoc.currentIp }
                const blockDoc = { deviceId, ...meta, reason: 'Blocked by admin from Security panel', blockedAt: now }
                blockedDevicesMem.set(deviceId, blockDoc)
                await Promise.all([
                  db.collection('blocked_devices').updateOne({ deviceId }, { $set: blockDoc }, { upsert: true }),
                  db.collection('admin_sessions').updateMany({ deviceId }, { $set: { status: 'blocked', lastActiveAt: now } }),
                ])
              } catch {
                blockedDevicesMem.set(deviceId, { deviceId, ...meta, reason: 'Blocked by admin from Security panel', blockedAt: now })
              }
              return sendJson(res, 200, { ok: true, action, deviceId })
            }
            if (action === 'unblock_device' && deviceId) {
              blockedDevicesMem.delete(deviceId)
              try {
                const db = await getDb()
                await db.collection('blocked_devices').deleteOne({ deviceId })
              } catch {
                // ignore
              }
              return sendJson(res, 200, { ok: true, action, deviceId })
            }
            return sendJson(res, 400, { error: 'Invalid action.' })
          }

          // Unblock IP
          if (url === '/api/security/unblock' && req.method === 'POST') {
            const body = await readBody(req)
            const targetIp = String(body.ip || '').trim()
            if (!targetIp) return sendJson(res, 400, { error: 'Valid IP required.' })
            blockedMem.delete(targetIp)
            pinFailMem.delete(targetIp)
            try {
              const db = await getDb()
              await Promise.all([
                db.collection('blocked_ips').deleteOne({ ip: targetIp }),
                db.collection('pin_failures').deleteOne({ ip: targetIp }),
              ])
            } catch {
              // ignore
            }
            return sendJson(res, 200, { ok: true, ip: targetIp })
          }

          // Send OTP (with 3-wrong-PIN IP block + burst rate limit + max 2 resends)
          if (url === '/api/auth/send-otp' && req.method === 'POST') {
            const b = await checkBlocked(ip)
            if (b) {
              return sendJson(res, 403, {
                blocked: true,
                error: 'Your IP has been blocked due to 3 wrong PIN attempts. Contact admin to unblock.',
              })
            }

            const burst = checkBurst(`pin:${ip}`, RL_AUTH_MAX, 60 * 1000)
            if (!burst.allowed) {
              await logAttempt({ ip, ...ua, action: 'RATE_LIMITED', note: 'Exceeded PIN request burst limit' })
              res.setHeader('Retry-After', String(burst.retryAfter))
              return sendJson(res, 429, { error: `Too many requests. Wait ${burst.retryAfter}s.` })
            }

            const body = await readBody(req)
            const pin = String(body.pin || '').trim()
            const isResend = Boolean(body.isResend)

            if (!pin || pin !== ADMIN_PIN) {
              const count = (pinFailMem.get(ip) || 0) + 1
              pinFailMem.set(ip, count)
              let finalCount = count
              try {
                const db = await getDb()
                const upd = await db.collection('pin_failures').findOneAndUpdate(
                  { ip },
                  { $inc: { count: 1 }, $set: { updatedAt: new Date().toISOString() } },
                  { upsert: true, returnDocument: 'after' }
                )
                if (upd && typeof upd.count === 'number') {
                  finalCount = upd.count
                  pinFailMem.set(ip, finalCount)
                }
              } catch {
                // memory
              }

              if (finalCount >= 3) {
                const blockDoc = {
                  ip,
                  reason: `${finalCount} consecutive wrong PIN attempts`,
                  wrongAttempts: finalCount,
                  lastAttemptedPin: pin || '(empty)',
                  ...ua,
                  blockedAt: new Date().toISOString(),
                }
                blockedMem.set(ip, blockDoc)
                try {
                  const db = await getDb()
                  await db.collection('blocked_ips').updateOne({ ip }, { $set: blockDoc }, { upsert: true })
                } catch {
                  // ignore
                }
                await logAttempt({ ip, ...ua, action: 'IP_BLOCKED', attemptedPin: pin, note: 'IP blocked after 3 wrong PINs' })
                return sendJson(res, 403, { blocked: true, error: 'Your IP has been blocked due to 3 wrong PIN attempts.' })
              }

              await logAttempt({ ip, ...ua, action: 'PIN_FAILED', attemptedPin: pin, note: `Attempt ${finalCount}/3` })
              return sendJson(res, 401, { error: `Wrong PIN. ${3 - finalCount} attempt${3 - finalCount === 1 ? '' : 's'} remaining.` })
            }

            // Reset failures on success
            pinFailMem.delete(ip)
            try {
              const db = await getDb()
              await db.collection('pin_failures').deleteOne({ ip })
            } catch {
              // ignore
            }

            const existingResend = otpMem?.email === ADMIN_EMAIL ? otpMem.resendCount : 0
            const nextResend = isResend ? existingResend + 1 : 0
            if (isResend && nextResend > 2) {
              return sendJson(res, 429, { error: 'Maximum OTP resends reached (2/2).', resendsLeft: 0 })
            }

            const otp = String(crypto.randomInt(100000, 999999))
            const expiresAt = Date.now() + 60 * 1000
            otpMem = { email: ADMIN_EMAIL, otp, expiresAt, attempts: 0, resendCount: nextResend }

            try {
              const db = await getDb()
              await db.collection('admin_otps').updateOne(
                { email: ADMIN_EMAIL },
                { $set: { email: ADMIN_EMAIL, otp, expiresAt, attempts: 0, resendCount: nextResend, createdAt: new Date().toISOString() } },
                { upsert: true }
              )
            } catch {
              // memory
            }

            const transporter = nodemailer.createTransport({
              service: 'gmail',
              auth: { user: EMAIL_USER, pass: EMAIL_PASS },
            })

            await transporter.sendMail({
              from: `"Portfolio Admin Security" <${EMAIL_USER}>`,
              to: ADMIN_EMAIL,
              subject: 'Your Admin Panel Login OTP',
              html: `
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; border-radius: 20px; background: #f8fbff; border: 1px solid #dbeafe;">
                  <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">Admin Login Verification</h2>
                  <p style="margin: 0 0 20px; color: #475569; font-size: 14px;">
                    Use the OTP below to unlock your portfolio admin panel:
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

            await logAttempt({ ip, ...ua, action: isResend ? 'OTP_RESENT' : 'PIN_SUCCESS', note: isResend ? `Resend ${nextResend}/2` : 'OTP sent to admin email' })
            return sendJson(res, 200, { ok: true, expiresInSec: 60, resendsLeft: Math.max(0, 2 - nextResend) })
          }

          // Verify OTP (max 3 attempts)
          if (url === '/api/auth/verify-otp' && req.method === 'POST') {
            const b = await checkBlocked(ip)
            if (b) return sendJson(res, 403, { blocked: true, error: 'Your IP has been blocked.' })

            const body = await readBody(req)
            const submittedOtp = String(body.otp || '').trim()
            if (submittedOtp.length !== 6) return sendJson(res, 400, { error: 'Please enter the 6-digit OTP.' })

            let record = null
            try {
              const db = await getDb()
              const found = await db.collection('admin_otps').findOne({ email: ADMIN_EMAIL })
              if (found) record = { otp: String(found.otp), expiresAt: Number(found.expiresAt), attempts: Number(found.attempts || 0) }
            } catch {
              // ignore
            }
            if (!record && otpMem?.email === ADMIN_EMAIL) record = otpMem
            if (!record) return sendJson(res, 400, { error: 'No active OTP found. Please request again.' })
            if (Date.now() > record.expiresAt) return sendJson(res, 400, { error: 'OTP expired. Please resend OTP.' })

            if (submittedOtp !== record.otp) {
              const nextAttempts = (record.attempts || 0) + 1
              if (otpMem?.email === ADMIN_EMAIL) otpMem.attempts = nextAttempts
              try {
                const db = await getDb()
                if (nextAttempts >= 3) await db.collection('admin_otps').deleteOne({ email: ADMIN_EMAIL })
                else await db.collection('admin_otps').updateOne({ email: ADMIN_EMAIL }, { $set: { attempts: nextAttempts } })
              } catch {
                // ignore
              }
              if (nextAttempts >= 3) otpMem = null
              await logAttempt({ ip, ...ua, action: 'OTP_FAILED', note: `OTP attempt ${nextAttempts}/3 failed` })
              return sendJson(res, 401, {
                error: nextAttempts >= 3 ? 'Maximum OTP attempts (3/3) reached. Please restart login.' : `Wrong OTP. ${3 - nextAttempts} attempt${3 - nextAttempts === 1 ? '' : 's'} remaining.`,
              })
            }

            otpMem = null
            try {
              const db = await getDb()
              await db.collection('admin_otps').deleteOne({ email: ADMIN_EMAIL })
            } catch {
              // ignore
            }
            const deviceId = String(body.deviceId || '').trim() || `dev_${crypto.randomBytes(8).toString('hex')}`
            const now = new Date().toISOString()

            let existingSess = null
            try {
              const db = await getDb()
              existingSess = await db.collection('admin_sessions').findOne({ deviceId, status: 'active' }, { projection: { _id: 0 } })
            } catch {
              // ignore
            }
            if (!existingSess) {
              for (const s of sessionsMem.values()) {
                if (s.deviceId === deviceId && s.status === 'active') {
                  existingSess = s
                  break
                }
              }
            }

            let session
            if (existingSess) {
              session = {
                ...existingSess,
                ...ua,
                currentIp: ip,
                ipHistory: mergeIpHistory(existingSess.ipHistory, ip),
                lastActiveAt: now,
                status: 'active',
              }
              sessionsMem.set(session.sessionId, session)
              try {
                const db = await getDb()
                await db.collection('admin_sessions').updateOne({ sessionId: session.sessionId }, { $set: session }, { upsert: true })
              } catch {
                // ignore
              }
            } else {
              session = {
                sessionId: `sess_${crypto.randomBytes(16).toString('hex')}`,
                deviceId,
                ...ua,
                currentIp: ip,
                ipHistory: mergeIpHistory([], ip),
                status: 'active',
                createdAt: now,
                lastActiveAt: now,
              }
              sessionsMem.set(session.sessionId, session)
              try {
                const db = await getDb()
                await db.collection('admin_sessions').insertOne({ ...session })
              } catch {
                // ignore
              }
            }

            await logAttempt({ ip, deviceId: session.deviceId, ...ua, action: 'OTP_SUCCESS', note: 'Admin logged in successfully' })
            return sendJson(res, 200, { ok: true, sessionId: session.sessionId, deviceId: session.deviceId })
          }

          // Analytics summary
          if (url === '/api/analytics/summary' && req.method === 'GET') {
            try {
              const db = await getDb()
              const [visitors, pageViews, clicks] = await Promise.all([
                db.collection('visitors').find({}, { projection: { _id: 0 } }).sort({ lastSeen: -1 }).limit(200).toArray(),
                db.collection('pageViews').find({}, { projection: { _id: 0 } }).sort({ enteredAt: -1 }).limit(600).toArray(),
                db.collection('clicks').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(800).toArray(),
              ])
              return sendJson(res, 200, { source: 'mongodb', visitors, pageViews, clicks, gtmEvents: [] })
            } catch {
              return sendJson(res, 503, { error: 'MongoDB unavailable' })
            }
          }

          // Analytics track
          if (url === '/api/analytics/track' && req.method === 'POST') {
            const payload = await readBody(req)
            try {
              const db = await getDb()
              if (payload.type === 'visitor' && payload.data?.deviceId) {
                const v = payload.data
                await db.collection('visitors').updateOne(
                  { deviceId: v.deviceId },
                  {
                    $set: {
                      lastSeen: v.lastSeen,
                      lastPage: v.lastPage,
                      deviceType: v.deviceType,
                      browser: v.browser,
                      os: v.os,
                      screen: v.screen,
                      language: v.language,
                      timezone: v.timezone,
                      referrer: v.referrer,
                    },
                    $setOnInsert: { deviceId: v.deviceId, firstSeen: v.firstSeen, totalDurationSec: 0, totalClicks: 0 },
                    $inc: { totalVisits: payload.isNewSession ? 1 : 0 },
                  },
                  { upsert: true }
                )
              } else if (payload.type === 'pageView' && payload.data?.id) {
                await db.collection('pageViews').updateOne({ id: payload.data.id }, { $set: payload.data }, { upsert: true })
              } else if (payload.type === 'pageDuration' && payload.id) {
                await db.collection('pageViews').updateOne(
                  { id: String(payload.id) },
                  { $max: { durationSec: Number(payload.durationSec || 0) }, $set: { leftAt: String(payload.leftAt || new Date().toISOString()) } }
                )
                if (Number(payload.deltaSec || 0) > 0 && payload.deviceId) {
                  await db.collection('visitors').updateOne(
                    { deviceId: String(payload.deviceId) },
                    { $inc: { totalDurationSec: Number(payload.deltaSec) }, $set: { lastSeen: String(payload.leftAt || new Date().toISOString()) } }
                  )
                }
              } else if (payload.type === 'click' && payload.data?.id) {
                await db.collection('clicks').updateOne({ id: payload.data.id }, { $set: payload.data }, { upsert: true })
                await db.collection('visitors').updateOne(
                  { deviceId: payload.data.deviceId },
                  { $inc: { totalClicks: 1 }, $set: { lastSeen: payload.data.timestamp } }
                )
              }
              return sendJson(res, 200, { ok: true })
            } catch {
              return sendJson(res, 503, { error: 'MongoDB unavailable' })
            }
          }

          // Analytics clear
          if (url === '/api/analytics/clear' && (req.method === 'DELETE' || req.method === 'POST')) {
            try {
              const db = await getDb()
              await Promise.all([
                db.collection('visitors').deleteMany({}),
                db.collection('pageViews').deleteMany({}),
                db.collection('clicks').deleteMany({}),
              ])
              return sendJson(res, 200, { ok: true })
            } catch {
              return sendJson(res, 503, { error: 'MongoDB unavailable' })
            }
          }

          // Contact Leads (GET list, POST submit + email notification, PATCH status, DELETE)
          if (url === '/api/contact') {
            if (req.method === 'GET') {
              try {
                const db = await getDb()
                const leads = await db.collection('contact_leads').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(200).toArray()
                return sendJson(res, 200, { leads })
              } catch {
                return sendJson(res, 200, { leads: [...contactLeadsMem] })
              }
            }
            if (req.method === 'POST') {
              const burst = checkBurst(`contact:${ip}`, 5, 10 * 60 * 1000)
              if (!burst.allowed) {
                res.setHeader('Retry-After', String(burst.retryAfter))
                return sendJson(res, 429, { error: `Too many messages sent. Wait ${burst.retryAfter}s.` })
              }
              const body = await readBody(req)
              const name = String(body.name || '').trim()
              const email = String(body.email || '').trim().toLowerCase()
              const message = String(body.message || '').trim()
              const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
              if (name.length < 2 || name.length > 100) return sendJson(res, 400, { error: 'Please enter a valid name (2-100 characters).' })
              if (!emailRegex.test(email) || email.length > 120) return sendJson(res, 400, { error: 'Please enter a valid email address.' })
              if (message.length < 5 || message.length > 2000) return sendJson(res, 400, { error: 'Please enter a message between 5 and 2000 characters.' })

              const lead = {
                id: `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
                name,
                email,
                message,
                status: 'new',
                ip,
                ...ua,
                createdAt: new Date().toISOString(),
              }
              contactLeadsMem.unshift(lead)
              if (contactLeadsMem.length > 200) contactLeadsMem.length = 200
              try {
                const db = await getDb()
                await db.collection('contact_leads').insertOne({ ...lead })
              } catch {
                // memory fallback
              }

              let emailNotified = false
              const targetEmail = ADMIN_EMAIL || EMAIL_USER
              if (EMAIL_USER && EMAIL_PASS && targetEmail) {
                try {
                  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
                  const transporter = nodemailer.createTransport({
                    service: 'gmail',
                    auth: { user: EMAIL_USER, pass: EMAIL_PASS },
                  })
                  await transporter.sendMail({
                    from: `"Portfolio Contact" <${EMAIL_USER}>`,
                    to: targetEmail,
                    replyTo: email,
                    subject: `New Contact Lead from ${name}`,
                    html: `
                      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border-radius: 16px; background: #f8fafc; border: 1px solid #e2e8f0;">
                        <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 20px;">New Portfolio Contact Lead</h2>
                        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 14px;">
                          <p style="margin: 0 0 8px; color: #334155; font-size: 14px;"><strong>Name:</strong> ${esc(name)}</p>
                          <p style="margin: 0 0 8px; color: #334155; font-size: 14px;"><strong>Email:</strong> <a href="mailto:${esc(email)}" style="color: #2563eb;">${esc(email)}</a></p>
                          <p style="margin: 12px 0 4px; color: #334155; font-size: 14px;"><strong>Message:</strong></p>
                          <p style="margin: 0; color: #0f172a; font-size: 14px; white-space: pre-wrap; line-height: 1.55;">${esc(message)}</p>
                        </div>
                        <p style="margin: 0; color: #64748b; font-size: 12px;">
                          Device: ${esc(ua.os)} • ${esc(ua.browser)} (${esc(ua.deviceType)}) | IP: ${esc(ip)}
                        </p>
                      </div>
                    `,
                  })
                  emailNotified = true
                } catch {
                  // fail gracefully
                }
              }
              return sendJson(res, 200, { ok: true, id: lead.id, emailNotified })
            }
            if (req.method === 'PATCH') {
              const body = await readBody(req)
              const id = String(body.id || '').trim()
              const status = String(body.status || '').trim()
              if (!id || !['new', 'read', 'replied'].includes(status)) return sendJson(res, 400, { error: 'Valid id and status required.' })
              const memIdx = contactLeadsMem.findIndex((l) => l.id === id)
              if (memIdx !== -1) contactLeadsMem[memIdx].status = status
              try {
                const db = await getDb()
                await db.collection('contact_leads').updateOne({ id }, { $set: { status, updatedAt: new Date().toISOString() } })
              } catch {
                // ignore
              }
              return sendJson(res, 200, { ok: true, id, status })
            }
            if (req.method === 'DELETE') {
              const body = await readBody(req)
              const parsed = new URL(req.url || '/api/contact', 'http://localhost')
              const id = String(body.id || '').trim() || parsed.searchParams.get('id') || ''
              if (!id) return sendJson(res, 400, { error: 'Valid lead id required.' })
              const memIdx = contactLeadsMem.findIndex((l) => l.id === id)
              if (memIdx !== -1) contactLeadsMem.splice(memIdx, 1)
              try {
                const db = await getDb()
                await db.collection('contact_leads').deleteOne({ id })
              } catch {
                // ignore
              }
              return sendJson(res, 200, { ok: true, id })
            }
          }

          // Portfolio Content
          if (url === '/api/content') {
            try {
              const db = await getDb()
              const col = db.collection('portfolio_content')
              if (req.method === 'GET') {
                const docs = await col.find({}, { projection: { _id: 0 } }).toArray()
                const data = {}
                for (const doc of docs) {
                  if (typeof doc.section === 'string') data[doc.section] = doc.items || []
                }
                return sendJson(res, 200, { source: 'mongodb', data })
              }
              if (req.method === 'POST') {
                const body = await readBody(req)
                await col.updateOne(
                  { section: String(body.section || '') },
                  { $set: { section: String(body.section || ''), items: Array.isArray(body.items) ? body.items : [], updatedAt: new Date().toISOString() } },
                  { upsert: true }
                )
                return sendJson(res, 200, { ok: true })
              }
            } catch {
              return sendJson(res, 503, { error: 'MongoDB unavailable' })
            }
          }

          return sendJson(res, 404, { error: 'API route not found' })
        } catch (err) {
          console.error('Local API error:', err)
          return sendJson(res, 500, { error: 'Server error' })
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), createLocalApiPlugin()],
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  resolve: {
    extensions: ['.tsx', '.ts', '.jsx', '.js', '.mjs', '.json'],
  },
})
