import type { IncomingMessage, ServerResponse } from 'http'

export interface ApiResponse extends ServerResponse {
  status: (code: number) => ApiResponse
  json: (body: unknown) => void
}

// Configurable rate-limit thresholds via environment variables (no hardcoded lockouts)
const getIntEnv = (key: string, fallback: number): number => {
  const raw = process.env[key]
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const RATE_LIMITS = {
  auth: {
    maxAttempts: getIntEnv('RL_AUTH_MAX', 5),
    windowMs: getIntEnv('RL_AUTH_WINDOW_MS', 15 * 60 * 1000),
    baseBackoffMs: getIntEnv('RL_AUTH_BACKOFF_MS', 15 * 1000),
    maxBackoffMs: getIntEnv('RL_AUTH_MAX_BACKOFF_MS', 10 * 60 * 1000),
  },
  publicWrite: {
    maxAttempts: getIntEnv('RL_PUBLIC_MAX', 60),
    windowMs: getIntEnv('RL_PUBLIC_WINDOW_MS', 60 * 1000),
  },
  admin: {
    maxAttempts: getIntEnv('RL_ADMIN_MAX', 120),
    windowMs: getIntEnv('RL_ADMIN_WINDOW_MS', 60 * 1000),
  },
}

interface Bucket {
  timestamps: number[]
  failures: number
  backoffUntil: number
}

declare global {
  // eslint-disable-next-line no-var
  var _rateLimitBuckets: Map<string, Bucket> | undefined
}

const buckets: Map<string, Bucket> = global._rateLimitBuckets || new Map()
global._rateLimitBuckets = buckets

export function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for']
  let raw = ''
  if (typeof fwd === 'string' && fwd.trim()) {
    raw = fwd.split(',')[0].trim()
  } else {
    const realIp = req.headers['x-real-ip']
    if (typeof realIp === 'string' && realIp.trim()) {
      raw = realIp.trim()
    } else {
      raw = req.socket?.remoteAddress || 'unknown'
    }
  }
  if (raw === '::1' || raw === '::ffff:127.0.0.1') return '127.0.0.1'
  return raw.replace(/^::ffff:/, '')
}

export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now()
  const entry = buckets.get(key) || { timestamps: [], failures: 0, backoffUntil: 0 }

  if (entry.backoffUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.backoffUntil - now) / 1000)),
    }
  }

  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs)
  if (entry.timestamps.length >= maxAttempts) {
    const oldest = entry.timestamps[0]
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000))
    buckets.set(key, entry)
    return { allowed: false, retryAfterSec }
  }

  entry.timestamps.push(now)
  buckets.set(key, entry)
  return { allowed: true, retryAfterSec: 0 }
}

// Exponential backoff on failed authentication attempts (no permanent lockout)
export function recordAuthFailure(key: string): number {
  const now = Date.now()
  const entry = buckets.get(key) || { timestamps: [], failures: 0, backoffUntil: 0 }
  entry.failures += 1
  const delayMs = Math.min(
    RATE_LIMITS.auth.maxBackoffMs,
    RATE_LIMITS.auth.baseBackoffMs * Math.pow(2, Math.max(0, entry.failures - 1))
  )
  entry.backoffUntil = now + delayMs
  buckets.set(key, entry)
  return Math.ceil(delayMs / 1000)
}

export function clearAuthFailures(key: string) {
  buckets.delete(key)
}

export function sendGenericError(
  res: ApiResponse,
  status: number,
  publicMessage: string,
  internalError?: unknown
) {
  if (internalError) {
    console.error(`[API ${status}] ${publicMessage}:`, internalError)
  }
  return res.status(status).json({ error: publicMessage })
}

// Strict Input Validators
export function isStrictString(val: unknown, minLen: number, maxLen: number): val is string {
  return typeof val === 'string' && val.trim().length >= minLen && val.trim().length <= maxLen
}

export function isValidPin(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4,8}$/.test(val.trim())
}

export function isValidOtp(val: unknown): val is string {
  return typeof val === 'string' && /^\d{6}$/.test(val.trim())
}

export function isSafeHttpUrl(val: unknown): boolean {
  if (typeof val !== 'string' || !val.trim()) return true
  const trimmed = val.trim()
  if (trimmed.length > 1000) return false
  if (trimmed.startsWith('/')) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

// Validates PDF & raster image base64 data URLs by real magic bytes (blocks SVG/HTML/JS)
export function isSafeDataUrl(
  val: unknown,
  allowedKinds: Array<'pdf' | 'image'>,
  maxBytes: number
): boolean {
  if (typeof val !== 'string') return false
  const match = val.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/)
  if (!match) return false

  const mime = match[1].toLowerCase()
  const b64 = match[2]
  const approxBytes = Math.floor((b64.length * 3) / 4)
  if (approxBytes === 0 || approxBytes > maxBytes) return false

  const head = Buffer.from(b64.slice(0, 32), 'base64')

  if (allowedKinds.includes('pdf') && mime === 'application/pdf') {
    return head.subarray(0, 5).toString('ascii') === '%PDF-'
  }

  if (allowedKinds.includes('image')) {
    const isPng =
      mime === 'image/png' &&
      head[0] === 0x89 &&
      head[1] === 0x50 &&
      head[2] === 0x4e &&
      head[3] === 0x47
    const isJpeg =
      (mime === 'image/jpeg' || mime === 'image/jpg') &&
      head[0] === 0xff &&
      head[1] === 0xd8 &&
      head[2] === 0xff
    const isGif =
      mime === 'image/gif' &&
      head.subarray(0, 4).toString('ascii') === 'GIF8'
    const isWebp =
      mime === 'image/webp' &&
      head.subarray(0, 4).toString('ascii') === 'RIFF' &&
      head.subarray(8, 12).toString('ascii') === 'WEBP'
    return isPng || isJpeg || isGif || isWebp
  }

  return false
}
