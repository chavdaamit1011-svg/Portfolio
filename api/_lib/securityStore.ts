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

export interface LoginAttemptRecord {
  id: string
  ip: string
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
  var _loginAttemptsMem: LoginAttemptRecord[] | undefined
  // eslint-disable-next-line no-var
  var _pinFailCountsMem: Map<string, number> | undefined
  // eslint-disable-next-line no-var
  var _otpMetaMem: { email: string; otp: string; expiresAt: number; attempts: number; resendCount: number } | undefined
}

const blockedMem = global._blockedIpsMem || new Map<string, BlockedIpRecord>()
global._blockedIpsMem = blockedMem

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
  attempts: LoginAttemptRecord[]
}> {
  try {
    const db = await getAnalyticsDb()
    const [blocked, attempts] = await Promise.all([
      db.collection('blocked_ips').find({}, { projection: { _id: 0 } }).sort({ blockedAt: -1 }).limit(100).toArray(),
      db.collection('login_attempts').find({}, { projection: { _id: 0 } }).sort({ timestamp: -1 }).limit(150).toArray(),
    ])
    return {
      blockedIps: blocked as unknown as BlockedIpRecord[],
      attempts: attempts as unknown as LoginAttemptRecord[],
    }
  } catch {
    return {
      blockedIps: Array.from(blockedMem.values()).sort(
        (a, b) => new Date(b.blockedAt).getTime() - new Date(a.blockedAt).getTime()
      ),
      attempts: [...attemptsMem],
    }
  }
}
