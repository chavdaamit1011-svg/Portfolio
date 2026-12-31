// Real-time Portfolio Analytics & Google Tag Manager (GTM) Engine
// Captures Device ID, Visitor Info, Page Views, Time on Page, Button Clicks, and pushes to window.dataLayer

export interface VisitorRecord {
  deviceId: string
  firstSeen: string
  lastSeen: string
  totalVisits: number
  totalDurationSec: number
  totalClicks: number
  deviceType: 'Desktop' | 'Mobile' | 'Tablet'
  browser: string
  os: string
  screen: string
  language: string
  timezone: string
  referrer: string
  lastPage: string
}

export interface PageViewRecord {
  id: string
  deviceId: string
  sessionId: string
  path: string
  pageTitle: string
  enteredAt: string
  leftAt?: string
  durationSec: number
}

export interface ClickRecord {
  id: string
  deviceId: string
  sessionId: string
  path: string
  label: string
  elementType: string
  target?: string
  timestamp: string
}

export interface GtmLogRecord {
  id: string
  event: string
  timestamp: string
  payload: Record<string, unknown>
}

export interface AnalyticsStore {
  visitors: VisitorRecord[]
  pageViews: PageViewRecord[]
  clicks: ClickRecord[]
  gtmEvents: GtmLogRecord[]
}

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[]
  }
}

const STORAGE_KEY = 'portfolio_analytics_store_v1'
const DEVICE_KEY = 'portfolio_device_id'
const SESSION_KEY = 'portfolio_session_id'
const SESSION_STARTED_KEY = 'portfolio_session_counted'
const MAX_PAGE_VIEWS = 400
const MAX_CLICKS = 600
const MAX_GTM_LOGS = 150

export const DEFAULT_GTM_ID = 'GTM-W7N6VTZJ'

export function getGtmId(): string {
  return (
    import.meta.env.NEXT_PUBLIC_GTM_ID ||
    import.meta.env.VITE_GTM_ID ||
    DEFAULT_GTM_ID
  )
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14)
  return `${prefix}_${rand}`
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'dev_server'
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id) {
    id = makeId('dev')
    localStorage.setItem(DEVICE_KEY, id)
  }
  return id
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ses_server'
  let id = sessionStorage.getItem(SESSION_KEY)
  if (!id) {
    id = makeId('ses')
    sessionStorage.setItem(SESSION_KEY, id)
  }
  return id
}

function detectDeviceInfo() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

  let deviceType: 'Desktop' | 'Mobile' | 'Tablet' = 'Desktop'
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = 'Tablet'
  } else if (/Mobile|iP(hone|od)|Android.*Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    deviceType = 'Mobile'
  }

  let browser = 'Other'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera'
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome'
  else if (/Firefox\//i.test(ua)) browser = 'Firefox'
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari'

  let os = 'Other'
  if (/Windows NT/i.test(ua)) os = 'Windows'
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS'
  else if (/Linux/i.test(ua)) os = 'Linux'

  const screenStr =
    typeof window !== 'undefined' ? `${window.screen.width}×${window.screen.height}` : 'Unknown'
  const language = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US'
  const timezone =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown'
      : 'Unknown'
  const rawReferrer = typeof document !== 'undefined' ? document.referrer : ''
  let referrer = 'Direct'
  if (rawReferrer) {
    try {
      const refHost = new URL(rawReferrer).hostname
      referrer =
        typeof window !== 'undefined' && refHost === window.location.hostname
          ? 'Internal'
          : refHost
    } catch {
      referrer = rawReferrer
    }
  }

  return { deviceType, browser, os, screen: screenStr, language, timezone, referrer }
}

function emptyStore(): AnalyticsStore {
  return {
    visitors: [],
    pageViews: [],
    clicks: [],
    gtmEvents: [],
  }
}

export function getAnalyticsStore(): AnalyticsStore {
  if (typeof window === 'undefined') return emptyStore()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyStore()
    const parsed = JSON.parse(raw) as Partial<AnalyticsStore>
    return {
      visitors: Array.isArray(parsed.visitors) ? parsed.visitors : [],
      pageViews: Array.isArray(parsed.pageViews) ? parsed.pageViews : [],
      clicks: Array.isArray(parsed.clicks) ? parsed.clicks : [],
      gtmEvents: Array.isArray(parsed.gtmEvents) ? parsed.gtmEvents : [],
    }
  } catch {
    return emptyStore()
  }
}

function saveStore(store: AnalyticsStore) {
  if (typeof window === 'undefined') return
  try {
    const trimmed: AnalyticsStore = {
      visitors: store.visitors.slice(0, 200),
      pageViews: store.pageViews.slice(0, MAX_PAGE_VIEWS),
      clicks: store.clicks.slice(0, MAX_CLICKS),
      gtmEvents: store.gtmEvents.slice(0, MAX_GTM_LOGS),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
    window.dispatchEvent(new CustomEvent('portfolio-analytics-updated'))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function pushToDataLayer(event: string, payload: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return
  const gtmId = getGtmId()
  const deviceId = getOrCreateDeviceId()
  const sessionId = getOrCreateSessionId()

  const fullPayload = {
    event,
    gtm_id: gtmId,
    device_id: deviceId,
    session_id: sessionId,
    ...payload,
  }

  window.dataLayer = window.dataLayer || []
  window.dataLayer.push(fullPayload)

  const store = getAnalyticsStore()
  store.gtmEvents.unshift({
    id: makeId('gtm'),
    event,
    timestamp: new Date().toISOString(),
    payload: fullPayload,
  })
  saveStore(store)
}

export function getPageLabel(path: string): string {
  const clean = path.split('?')[0].split('#')[0] || '/'
  if (clean === '/') return 'Home'
  if (clean === '/about') return 'About'
  if (clean === '/services') return 'Services'
  if (clean === '/projects') return 'Projects'
  if (clean === '/contact') return 'Contact'
  if (clean === '/profile') return 'Profile'
  if (clean.startsWith('/admin')) return 'Admin Panel'
  return clean
}

let activePageViewId: string | null = null
let activePageStartMs: number | null = null
let activePagePath: string | null = null

export function ensureVisitorRegistered(currentPath: string) {
  if (typeof window === 'undefined') return
  const deviceId = getOrCreateDeviceId()
  const info = detectDeviceInfo()
  const now = new Date().toISOString()
  const store = getAnalyticsStore()
  const isNewSession = !sessionStorage.getItem(SESSION_STARTED_KEY)

  const existing = store.visitors.find((v) => v.deviceId === deviceId)
  if (existing) {
    existing.lastSeen = now
    existing.lastPage = currentPath
    existing.deviceType = info.deviceType
    existing.browser = info.browser
    existing.os = info.os
    existing.screen = info.screen
    existing.language = info.language
    existing.timezone = info.timezone
    if (isNewSession) {
      existing.totalVisits += 1
    }
  } else {
    store.visitors.unshift({
      deviceId,
      firstSeen: now,
      lastSeen: now,
      totalVisits: 1,
      totalDurationSec: 0,
      totalClicks: 0,
      ...info,
      lastPage: currentPath,
    })
  }

  saveStore(store)

  const latestVisitor = store.visitors.find((v) => v.deviceId === deviceId)
  if (latestVisitor) {
    syncEventToMongo({
      type: 'visitor',
      isNewSession,
      data: latestVisitor,
    })
  }

  if (isNewSession) {
    sessionStorage.setItem(SESSION_STARTED_KEY, '1')
    pushToDataLayer('visitor_identified', {
      device_type: info.deviceType,
      browser: info.browser,
      os: info.os,
      screen_resolution: info.screen,
      language: info.language,
      timezone: info.timezone,
      referrer: info.referrer,
      landing_page: currentPath,
    })
  }
}

export function flushCurrentPageDuration() {
  if (typeof window === 'undefined') return
  if (!activePageViewId || !activePageStartMs || !activePagePath) return

  const elapsedSec = Math.max(1, Math.round((Date.now() - activePageStartMs) / 1000))
  const nowIso = new Date().toISOString()
  const deviceId = getOrCreateDeviceId()
  const store = getAnalyticsStore()

  const pv = store.pageViews.find((p) => p.id === activePageViewId)
  const prevDuration = pv ? pv.durationSec : 0
  const delta = elapsedSec - prevDuration

  if (pv) {
    pv.durationSec = Math.max(pv.durationSec, elapsedSec)
    pv.leftAt = nowIso
  }

  if (delta > 0) {
    const visitor = store.visitors.find((v) => v.deviceId === deviceId)
    if (visitor) {
      visitor.totalDurationSec += delta
      visitor.lastSeen = nowIso
    }
  }

  saveStore(store)

  if (delta > 0) {
    syncEventToMongo({
      type: 'pageDuration',
      id: activePageViewId,
      deviceId,
      durationSec: pv ? pv.durationSec : elapsedSec,
      deltaSec: delta,
      leftAt: nowIso,
    })
  }

  // Only push engagement ping when leaving or >2s spent
  if (delta >= 2 && !activePagePath.startsWith('/admin')) {
    pushToDataLayer('page_engagement', {
      page_path: activePagePath,
      page_title: getPageLabel(activePagePath),
      duration_seconds: elapsedSec,
    })
  }
}

export function trackPageView(path: string) {
  if (typeof window === 'undefined') return

  // Flush previous active page timing first
  if (activePageViewId) {
    flushCurrentPageDuration()
  }

  const deviceId = getOrCreateDeviceId()
  const sessionId = getOrCreateSessionId()
  const pageTitle = getPageLabel(path)
  const now = new Date().toISOString()

  ensureVisitorRegistered(path)

  // Track non-admin pages inside analytics so viewing /admin doesn't pollute portfolio metrics
  if (!path.startsWith('/admin')) {
    const pvId = makeId('pv')
    activePageViewId = pvId
    activePageStartMs = Date.now()
    activePagePath = path

    const store = getAnalyticsStore()
    const newPv: PageViewRecord = {
      id: pvId,
      deviceId,
      sessionId,
      path,
      pageTitle,
      enteredAt: now,
      durationSec: 0,
    }
    store.pageViews.unshift(newPv)
    saveStore(store)
    syncEventToMongo({ type: 'pageView', data: newPv })

    pushToDataLayer('page_view', {
      page_path: path,
      page_title: pageTitle,
      page_location: window.location.href,
    })
  } else {
    activePageViewId = null
    activePageStartMs = null
    activePagePath = null
  }
}

export function trackButtonClick(params: {
  label: string
  elementType: string
  target?: string
  path?: string
}) {
  if (typeof window === 'undefined') return
  const currentPath = params.path || window.location.pathname
  if (currentPath.startsWith('/admin')) return

  const deviceId = getOrCreateDeviceId()
  const sessionId = getOrCreateSessionId()
  const now = new Date().toISOString()
  const cleanLabel = params.label.trim().replace(/\s+/g, ' ').slice(0, 80) || 'Unnamed Action'

  const store = getAnalyticsStore()
  const newClick: ClickRecord = {
    id: makeId('clk'),
    deviceId,
    sessionId,
    path: currentPath,
    label: cleanLabel,
    elementType: params.elementType,
    target: params.target,
    timestamp: now,
  }
  store.clicks.unshift(newClick)

  const visitor = store.visitors.find((v) => v.deviceId === deviceId)
  if (visitor) {
    visitor.totalClicks += 1
    visitor.lastSeen = now
  }

  saveStore(store)
  syncEventToMongo({ type: 'click', data: newClick })

  pushToDataLayer('button_click', {
    button_label: cleanLabel,
    element_type: params.elementType,
    target_url: params.target || '',
    page_path: currentPath,
    page_title: getPageLabel(currentPath),
  })
}

export function clearAnalyticsStore() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(STORAGE_KEY)
  window.dispatchEvent(new CustomEvent('portfolio-analytics-updated'))
  // Clear MongoDB collections if API is available
  fetch('/api/analytics/clear', { method: 'DELETE' }).catch(() => {})
}

// Fire-and-forget sync to MongoDB API (Compass local / Atlas on Vercel)
function syncEventToMongo(payload: Record<string, unknown>) {
  if (typeof window === 'undefined') return
  try {
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Gracefully fall back to localStorage when API is unavailable
    })
  } catch {
    // Ignore
  }
}

export async function fetchAnalyticsFromMongo(): Promise<{
  store: AnalyticsStore
  source: 'mongodb' | 'local'
}> {
  if (typeof window === 'undefined') {
    return { store: emptyStore(), source: 'local' }
  }
  try {
    const res = await fetch('/api/analytics/summary', { cache: 'no-store' })
    if (!res.ok) throw new Error('API unavailable')
    const json = (await res.json()) as Partial<AnalyticsStore> & { source?: string }
    if (json && Array.isArray(json.visitors)) {
      return {
        source: 'mongodb',
        store: {
          visitors: json.visitors,
          pageViews: Array.isArray(json.pageViews) ? json.pageViews : [],
          clicks: Array.isArray(json.clicks) ? json.clicks : [],
          gtmEvents: [],
        },
      }
    }
    throw new Error('Invalid response')
  } catch {
    return { store: getAnalyticsStore(), source: 'local' }
  }
}

export function seedSampleAnalytics() {
  const now = Date.now()
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString()
  const minsAgo = (m: number) => new Date(now - m * 60 * 1000).toISOString()

  const sampleStore: AnalyticsStore = {
    visitors: [
      {
        deviceId: 'dev_9f4a21c8e3b0',
        firstSeen: hoursAgo(38),
        lastSeen: minsAgo(6),
        totalVisits: 4,
        totalDurationSec: 468,
        totalClicks: 11,
        deviceType: 'Desktop',
        browser: 'Chrome',
        os: 'Windows',
        screen: '1920×1080',
        language: 'en-IN',
        timezone: 'Asia/Kolkata',
        referrer: 'linkedin.com',
        lastPage: '/projects',
      },
      {
        deviceId: 'dev_3c7b88d1a912',
        firstSeen: hoursAgo(26),
        lastSeen: minsAgo(42),
        totalVisits: 2,
        totalDurationSec: 295,
        totalClicks: 7,
        deviceType: 'Mobile',
        browser: 'Safari',
        os: 'iOS',
        screen: '390×844',
        language: 'en-US',
        timezone: 'Asia/Kolkata',
        referrer: 'github.com',
        lastPage: '/contact',
      },
      {
        deviceId: 'dev_7a1e55f0d421',
        firstSeen: hoursAgo(14),
        lastSeen: hoursAgo(2),
        totalVisits: 3,
        totalDurationSec: 342,
        totalClicks: 9,
        deviceType: 'Desktop',
        browser: 'Edge',
        os: 'Windows',
        screen: '1536×864',
        language: 'en-IN',
        timezone: 'Asia/Kolkata',
        referrer: 'google.com',
        lastPage: '/about',
      },
      {
        deviceId: 'dev_5b2d90a7c188',
        firstSeen: hoursAgo(9),
        lastSeen: hoursAgo(1),
        totalVisits: 1,
        totalDurationSec: 184,
        totalClicks: 5,
        deviceType: 'Tablet',
        browser: 'Chrome',
        os: 'Android',
        screen: '820×1180',
        language: 'en-GB',
        timezone: 'Europe/London',
        referrer: 'Direct',
        lastPage: '/services',
      },
      {
        deviceId: 'dev_1e8c44b2f609',
        firstSeen: hoursAgo(4),
        lastSeen: minsAgo(19),
        totalVisits: 2,
        totalDurationSec: 256,
        totalClicks: 6,
        deviceType: 'Desktop',
        browser: 'Firefox',
        os: 'macOS',
        screen: '1440×900',
        language: 'en-US',
        timezone: 'America/New_York',
        referrer: 'instagram.com',
        lastPage: '/projects',
      },
    ],
    pageViews: [
      { id: 'pv_s1', deviceId: 'dev_9f4a21c8e3b0', sessionId: 'ses_a1', path: '/', pageTitle: 'Home', enteredAt: minsAgo(25), durationSec: 64 },
      { id: 'pv_s2', deviceId: 'dev_9f4a21c8e3b0', sessionId: 'ses_a1', path: '/projects', pageTitle: 'Projects', enteredAt: minsAgo(18), durationSec: 142 },
      { id: 'pv_s3', deviceId: 'dev_3c7b88d1a912', sessionId: 'ses_b1', path: '/', pageTitle: 'Home', enteredAt: minsAgo(55), durationSec: 48 },
      { id: 'pv_s4', deviceId: 'dev_3c7b88d1a912', sessionId: 'ses_b1', path: '/about', pageTitle: 'About', enteredAt: minsAgo(50), durationSec: 96 },
      { id: 'pv_s5', deviceId: 'dev_3c7b88d1a912', sessionId: 'ses_b1', path: '/contact', pageTitle: 'Contact', enteredAt: minsAgo(44), durationSec: 78 },
      { id: 'pv_s6', deviceId: 'dev_7a1e55f0d421', sessionId: 'ses_c1', path: '/', pageTitle: 'Home', enteredAt: hoursAgo(2), durationSec: 52 },
      { id: 'pv_s7', deviceId: 'dev_7a1e55f0d421', sessionId: 'ses_c1', path: '/services', pageTitle: 'Services', enteredAt: hoursAgo(2), durationSec: 118 },
      { id: 'pv_s8', deviceId: 'dev_7a1e55f0d421', sessionId: 'ses_c1', path: '/about', pageTitle: 'About', enteredAt: hoursAgo(2), durationSec: 84 },
      { id: 'pv_s9', deviceId: 'dev_5b2d90a7c188', sessionId: 'ses_d1', path: '/', pageTitle: 'Home', enteredAt: hoursAgo(1), durationSec: 41 },
      { id: 'pv_s10', deviceId: 'dev_5b2d90a7c188', sessionId: 'ses_d1', path: '/services', pageTitle: 'Services', enteredAt: hoursAgo(1), durationSec: 109 },
      { id: 'pv_s11', deviceId: 'dev_1e8c44b2f609', sessionId: 'ses_e1', path: '/', pageTitle: 'Home', enteredAt: minsAgo(32), durationSec: 58 },
      { id: 'pv_s12', deviceId: 'dev_1e8c44b2f609', sessionId: 'ses_e1', path: '/projects', pageTitle: 'Projects', enteredAt: minsAgo(22), durationSec: 165 },
      { id: 'pv_s13', deviceId: 'dev_9f4a21c8e3b0', sessionId: 'ses_a2', path: '/contact', pageTitle: 'Contact', enteredAt: hoursAgo(5), durationSec: 92 },
    ],
    clicks: [
      { id: 'clk_s1', deviceId: 'dev_9f4a21c8e3b0', sessionId: 'ses_a1', path: '/', label: 'View My Work', elementType: 'link', target: '/projects', timestamp: minsAgo(20) },
      { id: 'clk_s2', deviceId: 'dev_9f4a21c8e3b0', sessionId: 'ses_a1', path: '/projects', label: 'Live Demo', elementType: 'link', target: 'https://github.com/chavdaamit1011-svg', timestamp: minsAgo(15) },
      { id: 'clk_s3', deviceId: 'dev_3c7b88d1a912', sessionId: 'ses_b1', path: '/', label: 'Download Resume', elementType: 'download', target: 'Amit_Chavda_Resume.pdf', timestamp: minsAgo(53) },
      { id: 'clk_s4', deviceId: 'dev_3c7b88d1a912', sessionId: 'ses_b1', path: '/contact', label: 'Contact Me', elementType: 'button', target: '/contact', timestamp: minsAgo(43) },
      { id: 'clk_s5', deviceId: 'dev_7a1e55f0d421', sessionId: 'ses_c1', path: '/', label: 'GitHub', elementType: 'link', target: 'https://github.com/chavdaamit1011-svg', timestamp: hoursAgo(2) },
      { id: 'clk_s6', deviceId: 'dev_7a1e55f0d421', sessionId: 'ses_c1', path: '/services', label: 'Services', elementType: 'nav', target: '/services', timestamp: hoursAgo(2) },
      { id: 'clk_s7', deviceId: 'dev_5b2d90a7c188', sessionId: 'ses_d1', path: '/', label: 'View My Work', elementType: 'link', target: '/projects', timestamp: hoursAgo(1) },
      { id: 'clk_s8', deviceId: 'dev_1e8c44b2f609', sessionId: 'ses_e1', path: '/', label: 'Download Resume', elementType: 'download', target: 'Amit_Chavda_Resume.pdf', timestamp: minsAgo(28) },
      { id: 'clk_s9', deviceId: 'dev_1e8c44b2f609', sessionId: 'ses_e1', path: '/projects', label: 'LinkedIn', elementType: 'link', target: 'https://www.linkedin.com', timestamp: minsAgo(19) },
      { id: 'clk_s10', deviceId: 'dev_9f4a21c8e3b0', sessionId: 'ses_a2', path: '/projects', label: 'View My Work', elementType: 'link', target: '/projects', timestamp: hoursAgo(5) },
    ],
    gtmEvents: [
      { id: 'gtm_s1', event: 'page_view', timestamp: minsAgo(18), payload: { gtm_id: getGtmId(), page_path: '/projects', device_id: 'dev_9f4a21c8e3b0' } },
      { id: 'gtm_s2', event: 'button_click', timestamp: minsAgo(15), payload: { gtm_id: getGtmId(), button_label: 'Live Demo', page_path: '/projects', device_id: 'dev_9f4a21c8e3b0' } },
      { id: 'gtm_s3', event: 'page_engagement', timestamp: minsAgo(12), payload: { gtm_id: getGtmId(), page_path: '/projects', duration_seconds: 142, device_id: 'dev_9f4a21c8e3b0' } },
    ],
  }

  const current = getAnalyticsStore()
  const existingDeviceIds = new Set(current.visitors.map((v) => v.deviceId))
  const mergedVisitors = [
    ...current.visitors,
    ...sampleStore.visitors.filter((v) => !existingDeviceIds.has(v.deviceId)),
  ]
  const existingPvIds = new Set(current.pageViews.map((p) => p.id))
  const mergedPvs = [
    ...current.pageViews,
    ...sampleStore.pageViews.filter((p) => !existingPvIds.has(p.id)),
  ]
  const existingClkIds = new Set(current.clicks.map((c) => c.id))
  const mergedClicks = [
    ...current.clicks,
    ...sampleStore.clicks.filter((c) => !existingClkIds.has(c.id)),
  ]
  const existingGtmIds = new Set(current.gtmEvents.map((g) => g.id))
  const mergedGtm = [
    ...current.gtmEvents,
    ...sampleStore.gtmEvents.filter((g) => !existingGtmIds.has(g.id)),
  ]

  saveStore({
    visitors: mergedVisitors,
    pageViews: mergedPvs,
    clicks: mergedClicks,
    gtmEvents: mergedGtm,
  })
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s}s`
  const mins = Math.floor(s / 60)
  const rem = s % 60
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`
  const hrs = Math.floor(mins / 60)
  const remMins = mins % 60
  return `${hrs}h ${remMins}m`
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 15) return 'Just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

export function exportAnalyticsJSON() {
  const store = getAnalyticsStore()
  const blob = new Blob([JSON.stringify({ gtmId: getGtmId(), exportedAt: new Date().toISOString(), ...store }, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `portfolio-analytics-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}
