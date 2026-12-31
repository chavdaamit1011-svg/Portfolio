import crypto from 'crypto'
import { getAnalyticsDb } from './mongodb.js'

export interface BlockedIpRecord {
  ip: string
  reason: string
  wrongAttempts: number
  lastAttemptedPin: string
  os: string
  browser: string
  deviceType: string
  blockedAt: string
}

export interface BlockedDeviceRecord {
  deviceId: string
  os: string
  browser: string
  deviceType: string
  lastIp: string
  reason: string
  blockedAt: string
}

export interface AdminSessionRecord {
  sessionId: string
  deviceId: string
  os: string
  browser: string
  deviceType: string
  currentIp: string
  ipHistory: string[]
  status: 'active' | 'revoked' | 'blocked'
  createdAt: string
  lastActiveAt: string
}

export interface LoginAttemptRecord {
  id: string
  ip: string
  deviceId?: string
  os: string
  browser: string
  deviceType: string
  action: 'PIN_FAILED' | 'PIN_SUCCESS' | 'IP_BLOCKED' | 'OTP_FAILED' | 'OTP_SUCCESS' | 'OTP_RESENT' | 'RATE_LIMITED'
  attemptedPin?: string
  note?: string
  timestamp: string
}

declare global {
  // eslint-disable-next-line no-var
  var _blockedIpsMem: Map<string, BlockedIpRecord> | undefined
  // eslint-disable-next-line no-var
  var _blockedDevicesMem: Map<string, BlockedDeviceRecord> | undefined
  // eslint-disable-next-line no-var
  var _adminSessionsMem: Map<string, AdminSessionRecord> | undefined
  // eslint-disable-next-line no-var
  var _loginAttemptsMem: LoginAttemptRecord[] | undefined
  // eslint-disable-next-line no-var
  var _pinFailCountsMem: Map<string, number> | undefined
  // eslint-disable-next-line no-var
  var _otpMetaMem: { email: string; otp: string; expiresAt: number; attempts: number; resendCount: number } | undefined
}

const blockedMem = global._blockedIpsMem || new Map<string, BlockedIpRecord>()
global._blockedIpsMem = blockedMem

const blockedDevicesMem = global._blockedDevicesMem || new Map<string, BlockedDeviceRecord>()
global._blockedDevicesMem = blockedDevicesMem

const sessionsMem = global._adminSessionsMem || new Map<string, AdminSessionRecord>()
global._adminSessionsMem = sessionsMem

const attemptsMem = global._loginAttemptsMem || []
global._loginAttemptsMem = attemptsMem

const pinFailMem = global._pinFailCountsMem || new Map<string, number>()
global._pinFailCountsMem = pinFailMem

export function parseUserAgent(ua: string) {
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

function mergeIpHistory(existing: string[] | undefined, ip: string): string[] {
  const cleanIp = ip.trim()
  const list = Array.isArray(existing) ? existing.filter((x) => x && x !== cleanIp) : []
  if (cleanIp) list.unshift(cleanIp)
  return list.slice(0, 10)
}

export async function isIpBlocked(ip: string): Promise<BlockedIpRecord | null> {
  try {
    const db = await getAnalyticsDb()
    const doc = await db.collection('blocked_ips').findOne({ ip }, { projection: { _id: 0 } })
    if (doc) return doc as unknown as BlockedIpRecord
  } catch {
    // Fallback to memory
  }
  return blockedMem.get(ip) || null
}

export async function isDeviceBlocked(deviceId: string): Promise<BlockedDeviceRecord | null> {
  const id = (deviceId || '').trim()
  if (!id) return null
  try {
    const db = await getAnalyticsDb()
    const doc = await db.collection('blocked_devices').findOne({ deviceId: id }, { projection: { _id: 0 } })
    if (doc) return doc as unknown as BlockedDeviceRecord
  } catch {
    // Fallback to memory
  }
  return blockedDevicesMem.get(id) || null
}

export async function createOrUpdateAdminSession(
  deviceId: string,
  ip: string,
  uaInfo: { deviceType: string; os: string; browser: string }
): Promise<AdminSessionRecord> {
  const now = new Date().toISOString()
  const safeDeviceId =
    (deviceId || '').trim().slice(0, 80) ||
    `dev_${crypto.randomBytes(8).toString('hex')}`

  // Check if this SAME device already has an active session (handles Wi-Fi IP change without duplicate rows)
  let existing: AdminSessionRecord | null = null
  try {
    const db = await getAnalyticsDb()
    const doc = await db
      .collection('admin_sessions')
      .findOne({ deviceId: safeDeviceId, status: 'active' }, { projection: { _id: 0 } })
    if (doc) existing = doc as unknown as AdminSessionRecord
  } catch {
    // memory check below
  }

  if (!existing) {
    for (const s of sessionsMem.values()) {
      if (s.deviceId === safeDeviceId && s.status === 'active') {
        existing = s
        break
      }
    }
  }

  if (existing) {
    const updated: AdminSessionRecord = {
      ...existing,
      os: uaInfo.os,
      browser: uaInfo.browser,
      deviceType: uaInfo.deviceType,
      currentIp: ip,
      ipHistory: mergeIpHistory(existing.ipHistory, ip),
      lastActiveAt: now,
      status: 'active',
    }
    sessionsMem.set(updated.sessionId, updated)
    try {
      const db = await getAnalyticsDb()
      await db.collection('admin_sessions').updateOne(
        { sessionId: updated.sessionId },
        { $set: updated },
        { upsert: true }
      )
    } catch {
      // ignore
    }
    return updated
  }

  const session: AdminSessionRecord = {
    sessionId: `sess_${crypto.randomBytes(16).toString('hex')}`,
    deviceId: safeDeviceId,
    os: uaInfo.os,
    browser: uaInfo.browser,
    deviceType: uaInfo.deviceType,
    currentIp: ip,
    ipHistory: mergeIpHistory([], ip),
    status: 'active',
    createdAt: now,
    lastActiveAt: now,
  }
  sessionsMem.set(session.sessionId, session)

  try {
    const db = await getAnalyticsDb()
    await db.collection('admin_sessions').insertOne({ ...session })
  } catch {
    // ignore
  }
  return session
}

export async function validateAndTouchSession(
  sessionId: string,
  deviceId: string,
  ip: string
): Promise<{ valid: boolean; reason?: 'device_blocked' | 'ip_blocked' | 'session_revoked' }> {
  const safeDevId = (deviceId || '').trim()
  const safeSessId = (sessionId || '').trim()

  if (safeDevId && (await isDeviceBlocked(safeDevId))) {
    return { valid: false, reason: 'device_blocked' }
  }
  if (await isIpBlocked(ip)) {
    return { valid: false, reason: 'ip_blocked' }
  }
  if (!safeSessId) {
    return { valid: true }
  }

  const now = new Date().toISOString()
  let session: AdminSessionRecord | null = null
  let foundInDb = false

  try {
    const db = await getAnalyticsDb()
    const doc = await db
      .collection('admin_sessions')
      .findOne({ sessionId: safeSessId }, { projection: { _id: 0 } })
    if (doc) {
      session = doc as unknown as AdminSessionRecord
      foundInDb = true
    }
  } catch {
    // memory fallback
  }

  if (!session) {
    session = sessionsMem.get(safeSessId) || null
  }

  // If session was explicitly revoked or blocked -> force auto-logout!
  if (!session || session.status !== 'active') {
    return { valid: false, reason: 'session_revoked' }
  }

  const nextHistory = mergeIpHistory(session.ipHistory, ip)
  const updated: AdminSessionRecord = {
    ...session,
    currentIp: ip,
    ipHistory: nextHistory,
    lastActiveAt: now,
  }
  sessionsMem.set(safeSessId, updated)

  if (foundInDb) {
    try {
      const db = await getAnalyticsDb()
      await db.collection('admin_sessions').updateOne(
        { sessionId: safeSessId },
        { $set: { currentIp: ip, ipHistory: nextHistory, lastActiveAt: now } }
      )
    } catch {
      // ignore
    }
  }

  return { valid: true }
}

export async function revokeSession(sessionId: string) {
  const id = (sessionId || '').trim()
  if (!id) return
  const mem = sessionsMem.get(id)
  if (mem) {
    mem.status = 'revoked'
    sessionsMem.set(id, mem)
  }
  try {
    const db = await getAnalyticsDb()
    await db.collection('admin_sessions').updateOne(
      { sessionId: id },
      { $set: { status: 'revoked', lastActiveAt: new Date().toISOString() } }
    )
  } catch {
    // ignore
  }
}

export async function blockDevice(
  deviceId: string,
  reason = 'Blocked by admin from Security panel'
): Promise<BlockedDeviceRecord | null> {
  const id = (deviceId || '').trim()
  if (!id) return null
  const now = new Date().toISOString()

  let meta: { os: string; browser: string; deviceType: string; lastIp: string } = {
    os: 'Other',
    browser: 'Other',
    deviceType: 'Desktop',
    lastIp: 'unknown',
  }

  for (const s of sessionsMem.values()) {
    if (s.deviceId === id) {
      meta = { os: s.os, browser: s.browser, deviceType: s.deviceType, lastIp: s.currentIp }
      s.status = 'blocked'
      sessionsMem.set(s.sessionId, s)
    }
  }

  try {
    const db = await getAnalyticsDb()
    const sessDoc = await db
      .collection('admin_sessions')
      .findOne({ deviceId: id }, { sort: { lastActiveAt: -1 }, projection: { _id: 0 } })
    if (sessDoc) {
      meta = {
        os: String(sessDoc.os || meta.os),
        browser: String(sessDoc.browser || meta.browser),
        deviceType: String(sessDoc.deviceType || meta.deviceType),
        lastIp: String(sessDoc.currentIp || meta.lastIp),
      }
    }
    const blockDoc: BlockedDeviceRecord = {
      deviceId: id,
      ...meta,
      reason,
      blockedAt: now,
    }
    blockedDevicesMem.set(id, blockDoc)
    await Promise.all([
      db.collection('blocked_devices').updateOne({ deviceId: id }, { $set: blockDoc }, { upsert: true }),
      db.collection('admin_sessions').updateMany(
        { deviceId: id },
        { $set: { status: 'blocked', lastActiveAt: now } }
      ),
    ])
    return blockDoc
  } catch {
    const blockDoc: BlockedDeviceRecord = {
      deviceId: id,
      ...meta,
      reason,
      blockedAt: now,
    }
    blockedDevicesMem.set(id, blockDoc)
    return blockDoc
  }
}

export async function unblockDevice(deviceId: string) {
  const id = (deviceId || '').trim()
  if (!id) return
  blockedDevicesMem.delete(id)
  try {
    const db = await getAnalyticsDb()
    await db.collection('blocked_devices').deleteOne({ deviceId: id })
  } catch {
    // ignore
  }
}

export async function logLoginAttempt(record: Omit<LoginAttemptRecord, 'id' | 'timestamp'>) {
  const entry: LoginAttemptRecord = {
    id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    ...record,
    attemptedPin: record.attemptedPin ? record.attemptedPin.slice(0, 16) : undefined,
    timestamp: new Date().toISOString(),
  }

  attemptsMem.unshift(entry)
  if (attemptsMem.length > 200) attemptsMem.length = 200

  try {
    const db = await getAnalyticsDb()
    await db.collection('login_attempts').insertOne(entry)
  } catch {
    // Stored in memory fallback
  }
}

export async function incrementPinFailure(
  ip: string,
  attemptedPin: string,
  uaInfo: { deviceType: string; os: string; browser: string },
  maxFails = 3
): Promise<{ count: number; blocked: boolean }> {
  const nextCount = (pinFailMem.get(ip) || 0) + 1
  pinFailMem.set(ip, nextCount)

  let count = nextCount
  try {
    const db = await getAnalyticsDb()
    const updated = await db.collection('pin_failures').findOneAndUpdate(
      { ip },
      { $inc: { count: 1 }, $set: { updatedAt: new Date().toISOString() } },
      { upsert: true, returnDocument: 'after' }
    )
    if (updated && typeof updated.count === 'number') {
      count = updated.count
      pinFailMem.set(ip, count)
    }
  } catch {
    // Memory count already incremented
  }

  if (count >= maxFails) {
    const blockDoc: BlockedIpRecord = {
      ip,
      reason: `${count} consecutive wrong PIN attempts`,
      wrongAttempts: count,
      lastAttemptedPin: attemptedPin.slice(0, 16),
      deviceType: uaInfo.deviceType,
      os: uaInfo.os,
      browser: uaInfo.browser,
      blockedAt: new Date().toISOString(),
    }
    blockedMem.set(ip, blockDoc)
    try {
      const db = await getAnalyticsDb()
      await db.collection('blocked_ips').updateOne({ ip }, { $set: blockDoc }, { upsert: true })
    } catch {
      // Stored in memory fallback
    }
    return { count, blocked: true }
  }

  return { count, blocked: false }
}

export async function resetPinFailures(ip: string) {
  pinFailMem.delete(ip)
  try {
    const db = await getAnalyticsDb()
    await db.collection('pin_failures').deleteOne({ ip })
  } catch {
    // ignore
  }
}

export async function unblockIp(ip: string) {
  blockedMem.delete(ip)
  pinFailMem.delete(ip)
  try {
    const db = await getAnalyticsDb()
    await Promise.all([
      db.collection('blocked_ips').deleteOne({ ip }),
      db.collection('pin_failures').deleteOne({ ip }),
    ])
  } catch {
    // ignore
  }
}

export async function getSecurityOverview(): Promise<{
  blockedIps: BlockedIpRecord[]
  blockedDevices: BlockedDeviceRecord[]
  activeSessions: AdminSessionRecord[]
  attempts: LoginAttemptRecord[]
}> {
  try {
    const db = await getAnalyticsDb()
    const [blocked, blockedDevs, activeSess, attempts] = await Promise.all([
      db.collection('blocked_ips').find({}, { projection: { _id: 0 } }).sort({ blockedAt: -1 }).limit(100).toArray(),
      db.collection('blocked_devices').find({}, { projection: { _id: 0 } }).sort({ blockedAt: -1 }).limit(100).toArray(),
      db
        .collection('admin_sessions')
        .find({ status: 'active' }, { projection: { _id: 0 } })
        .sort({ lastActiveAt: -1 })
        .limit(50)
        .toArray(),
      db.collection('login_attempts').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(150).toArray(),
    ])
    return {
      blockedIps: blocked as unknown as BlockedIpRecord[],
      blockedDevices: blockedDevs as unknown as BlockedDeviceRecord[],
      activeSessions: activeSess as unknown as AdminSessionRecord[],
      attempts: attempts as unknown as LoginAttemptRecord[],
    }
  } catch {
    return {
      blockedIps: Array.from(blockedMem.values()).sort(
        (a, b) => new Date(b.blockedAt).getTime() - new Date(a.blockedAt).getTime()
      ),
      blockedDevices: Array.from(blockedDevicesMem.values()).sort(
        (a, b) => new Date(b.blockedAt).getTime() - new Date(a.blockedAt).getTime()
      ),
      activeSessions: Array.from(sessionsMem.values())
        .filter((s) => s.status === 'active')
        .sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime()),
      attempts: [...attemptsMem],
    }
  }
}
