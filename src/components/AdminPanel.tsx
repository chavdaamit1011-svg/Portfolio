import React, { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  BarChart3,
  Users,
  MousePointerClick,
  Monitor,
  Smartphone,
  Tablet,
  Clock,
  Eye,
  EyeOff,
  ArrowLeft,
  Download,
  Trash2,
  Unlock,
  LogOut,
  Search,
  CheckCircle2,
  Copy,
  Check,
  Globe,
  ShieldCheck,
  ChevronRight,
  FolderGit2,
  Code2,
  Award,
  Briefcase,
  GraduationCap,
  FileText,
  Mail,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import {
  getAnalyticsStore,
  fetchAnalyticsFromMongo,
  clearAnalyticsStore,
  exportAnalyticsJSON,
  formatDuration,
  formatRelativeTime,
  type AnalyticsStore,
  type VisitorRecord,
} from '../utils/analytics'
import MotionButton from './MotionButton'
import ActivityTrendChart from './ActivityTrendChart'
import VisitorJourneyModal from './VisitorJourneyModal'
import AdminContentManager from './AdminContentManager'
import AdminResumeManager from './AdminResumeManager'
import AdminSecurityManager from './AdminSecurityManager'
import AdminContactLeads from './AdminContactLeads'
import AdminOverview from './AdminOverview'
import DateRangeFilter, {
  DEFAULT_DATE_RANGE,
  filterAnalyticsByDateRange,
  type DateRangeState,
} from './DateRangeFilter'
import ConfirmModal, { type ConfirmModalState } from './ConfirmModal'
import LiquidBubbles from './LiquidBubbles'
import {
  getContentStore,
  saveContentSection,
  fetchContentFromMongo,
  type ContentSectionKey,
  type PortfolioContentStore,
} from '../utils/portfolioContent'
import logoAmit from '../assets/logoAmit.png'
import '../styles/admin.css'

type AdminTab = 'overview' | 'analytics' | 'leads' | ContentSectionKey | 'resume' | 'security'

const ADMIN_TABS: {
  id: AdminTab
  label: string
  subtitle: string
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
}[] = [
  {
    id: 'overview',
    label: 'Overview',
    subtitle: 'All real-time KPIs across analytics, leads, portfolio content & security',
    icon: LayoutDashboard,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    subtitle: 'Click any visitor row to view their full page-to-page journey & button clicks',
    icon: BarChart3,
  },
  {
    id: 'leads',
    label: 'Contact Leads',
    subtitle: 'View and reply to messages submitted through your portfolio contact form',
    icon: Mail,
  },
  {
    id: 'projects',
    label: 'Projects',
    subtitle: 'Add, edit or remove portfolio projects with images & links',
    icon: FolderGit2,
  },
  {
    id: 'skills',
    label: 'Skills',
    subtitle: 'Manage technical skills, categories & proficiency levels',
    icon: Code2,
  },
  {
    id: 'certificates',
    label: 'Certificates',
    subtitle: 'Add certificates with issuer details & certificate image or logo',
    icon: Award,
  },
  {
    id: 'experience',
    label: 'Experience',
    subtitle: 'Manage work experience entries with company logos',
    icon: Briefcase,
  },
  {
    id: 'education',
    label: 'Education',
    subtitle: 'Manage degrees, colleges & institution logos',
    icon: GraduationCap,
  },
  {
    id: 'resume',
    label: 'Resume',
    subtitle: 'Upload or link the PDF downloaded across your portfolio',
    icon: FileText,
  },
  {
    id: 'security',
    label: 'Security',
    subtitle: 'Monitor login attempts, wrong PINs & manage blocked IPs',
    icon: ShieldCheck,
  },
]

const AUTH_SESSION_KEY = 'portfolio_admin_unlocked'
const ADMIN_SESSION_ID_KEY = 'portfolio_admin_session_id'
const ADMIN_DEVICE_ID_KEY = 'portfolio_admin_device_id'
const ADMIN_ACTIVE_TAB_KEY = 'portfolio_admin_active_tab'

function getInitialAdminTab(): AdminTab {
  if (typeof window === 'undefined') return 'overview'
  const saved = localStorage.getItem(ADMIN_ACTIVE_TAB_KEY) as AdminTab | null
  if (saved && ADMIN_TABS.some((t) => t.id === saved)) return saved
  return 'overview'
}

function getOrCreateAdminDeviceId(): string {
  if (typeof window === 'undefined') return 'server'
  let id = localStorage.getItem(ADMIN_DEVICE_ID_KEY)
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(ADMIN_DEVICE_ID_KEY, id)
  }
  return id
}

const BAR_COLORS = ['#3b82f6', '#6366f1', '#0ea5e9', '#8b5cf6', '#14b8a6', '#f59e0b']

function DeviceIcon({ type }: { type: 'Desktop' | 'Mobile' | 'Tablet' }) {
  if (type === 'Mobile') return <Smartphone size={16} />
  if (type === 'Tablet') return <Tablet size={16} />
  return <Monitor size={16} />
}

export default function AdminPanel() {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return sessionStorage.getItem(AUTH_SESSION_KEY) === '1'
  })
  const [authStep, setAuthStep] = useState<'pin' | 'otp'>('pin')
  const [pinInput, setPinInput] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [otpInput, setOtpInput] = useState('')
  const otpRefs = React.useRef<Array<HTMLInputElement | null>>([])
  const [maskedEmail, setMaskedEmail] = useState('cha***@gmail.com')
  const [authLoading, setAuthLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resendsLeft, setResendsLeft] = useState(2)
  const [isBlocked, setIsBlocked] = useState(false)
  const [pinError, setPinError] = useState('')

  const [activeTab, setActiveTab] = useState<AdminTab>(getInitialAdminTab)

  useEffect(() => {
    localStorage.setItem(ADMIN_ACTIVE_TAB_KEY, activeTab)
  }, [activeTab])
  const [content, setContent] = useState<PortfolioContentStore>(() => getContentStore())
  const [store, setStore] = useState<AnalyticsStore>(() => getAnalyticsStore())
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorRecord | null>(null)
  const [visitorSearch, setVisitorSearch] = useState('')
  const [dateRange, setDateRange] = useState<DateRangeState>(DEFAULT_DATE_RANGE)
  const [deviceFilter, setDeviceFilter] = useState<'All' | 'Desktop' | 'Mobile' | 'Tablet'>('All')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [confirmState, setConfirmState] = useState<ConfirmModalState | null>(null)

  const askConfirm = (cfg: Omit<ConfirmModalState, 'open'>) => {
    setConfirmState({ open: true, ...cfg })
  }

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2600)
  }

  // Pull from MongoDB (Compass local / Atlas Vercel) with smooth fallback to localStorage
  // Only polls while Overview/Analytics is active and tab is visible (eliminates UI lag!)
  useEffect(() => {
    let active = true

    const sync = async () => {
      if (document.hidden) return
      const result = await fetchAnalyticsFromMongo()
      if (!active) return
      setStore(result.store)
    }

    if (activeTab === 'overview' || activeTab === 'analytics') {
      void sync()
    }
    const onLocalUpdate = () => setStore(getAnalyticsStore())
    window.addEventListener('portfolio-analytics-updated', onLocalUpdate)
    window.addEventListener('storage', onLocalUpdate)
    const interval = window.setInterval(() => {
      if (!document.hidden && (activeTab === 'overview' || activeTab === 'analytics')) {
        void sync()
      }
    }, 25000)

    return () => {
      active = false
      window.removeEventListener('portfolio-analytics-updated', onLocalUpdate)
      window.removeEventListener('storage', onLocalUpdate)
      window.clearInterval(interval)
    }
  }, [activeTab])

  // Sync CMS content from MongoDB on mount
  useEffect(() => {
    let active = true
    fetchContentFromMongo().then((data) => {
      if (active) setContent(data)
    })
    return () => {
      active = false
    }
  }, [])

  const handleContentUpdate = <K extends ContentSectionKey>(
    section: K,
    items: PortfolioContentStore[K]
  ) => {
    setContent((prev) => ({ ...prev, [section]: items }))
    void saveContentSection(section, items).then((res) => {
      if (!res.ok) {
        showToast(`Warning: Not saved to live DB (${res.error || 'error'})`)
      }
    })
  }

  // Check if current IP is blocked on login screen load
  useEffect(() => {
    if (unlocked) return
    fetch('/api/security/status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { blocked?: boolean; reason?: string }) => {
        if (d.blocked) {
          setIsBlocked(true)
          setPinError('Your IP has been blocked due to 3 wrong PIN attempts.')
        }
      })
      .catch(() => {})
  }, [unlocked])

  // Auto-logout heartbeat: detects remote Remove/Block Device & tracks Wi-Fi IP changes on the SAME device
  useEffect(() => {
    if (!unlocked) return
    let active = true

    const ping = async () => {
      const sessionId = sessionStorage.getItem(ADMIN_SESSION_ID_KEY) || ''
      const deviceId = getOrCreateAdminDeviceId()
      try {
        const res = await fetch('/api/security/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, deviceId }),
        })
        if (!active) return
        if (res.status === 401) {
          const data = (await res.json().catch(() => ({}))) as { reason?: string }
          sessionStorage.removeItem(AUTH_SESSION_KEY)
          sessionStorage.removeItem(ADMIN_SESSION_ID_KEY)
          setUnlocked(false)
          setAuthStep('pin')
          setSelectedVisitor(null)
          if (data.reason === 'device_blocked') {
            setIsBlocked(true)
            setPinError('This device has been blocked by admin.')
          } else if (data.reason === 'ip_blocked') {
            setIsBlocked(true)
            setPinError('Your IP has been blocked by admin.')
          } else {
            setPinError('You were signed out from another device.')
          }
        }
      } catch {
        // Ignore transient network errors
      }
    }

    void ping()
    const timer = window.setInterval(ping, 15000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [unlocked])

  // Countdown timer for Resend OTP button
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  const requestOtp = async (pinValue: string, isResend = false) => {
    if (isBlocked) return
    setAuthLoading(true)
    setPinError('')
    try {
      const deviceId = getOrCreateAdminDeviceId()
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinValue, isResend, deviceId }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        blocked?: boolean
        resendsLeft?: number
        maskedEmail?: string
        error?: string
      }
      if (json.blocked || res.status === 403) {
        setIsBlocked(true)
        setPinError(json.error || 'Your IP has been blocked due to 3 wrong PIN attempts.')
        return
      }
      if (!res.ok || !json.ok) {
        if (typeof json.resendsLeft === 'number') setResendsLeft(json.resendsLeft)
        setPinError(json.error || 'Wrong PIN. Please try again.')
        return
      }
      if (json.maskedEmail) setMaskedEmail(json.maskedEmail)
      if (typeof json.resendsLeft === 'number') setResendsLeft(json.resendsLeft)
      setAuthStep('otp')
      setOtpInput('')
      setResendCooldown(60)
    } catch {
      setPinError('Could not reach OTP server. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (authStep === 'pin') {
      if (!pinInput.trim()) {
        setPinError('Please enter your admin PIN.')
        return
      }
      await requestOtp(pinInput.trim())
      return
    }

    // Step 2: Verify 6-digit OTP
    const code = otpInput.trim()
    if (code.length !== 6) {
      setPinError('Please enter the 6-digit OTP sent to your email.')
      return
    }

    setAuthLoading(true)
    setPinError('')
    try {
      const deviceId = getOrCreateAdminDeviceId()
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: code, deviceId }),
      })
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        sessionId?: string
        deviceId?: string
        error?: string
      }
      if (!res.ok || !json.ok) {
        setPinError(json.error || 'Invalid or expired OTP.')
        return
      }
      sessionStorage.setItem(AUTH_SESSION_KEY, '1')
      if (json.sessionId) sessionStorage.setItem(ADMIN_SESSION_ID_KEY, json.sessionId)
      if (json.deviceId) localStorage.setItem(ADMIN_DEVICE_ID_KEY, json.deviceId)
      setUnlocked(true)
      setPinInput('')
      setOtpInput('')
      setAuthStep('pin')
    } catch {
      setPinError('Verification server unreachable. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text)
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1500)
    showToast(`Copied: ${text}`)
  }

  // Date-range filtered analytics store (powers all Overview & Analytics graphs & KPIs)
  const filteredStore = useMemo(
    () => filterAnalyticsByDateRange(store, dateRange),
    [store, dateRange]
  )

  // Aggregated Metrics
  const stats = useMemo(() => {
    const totalVisitors = filteredStore.visitors.length
    const totalPageViews = filteredStore.pageViews.length
    const totalClicks = filteredStore.clicks.length
    const totalDuration = filteredStore.pageViews.reduce((acc, p) => acc + (p.durationSec || 0), 0)
    const avgDuration = totalPageViews > 0 ? Math.round(totalDuration / totalPageViews) : 0

    const pageMap = new Map<string, { page: string; path: string; views: number; totalSec: number }>()
    for (const pv of filteredStore.pageViews) {
      const existing = pageMap.get(pv.path) || {
        page: pv.pageTitle || pv.path,
        path: pv.path,
        views: 0,
        totalSec: 0,
      }
      existing.views += 1
      existing.totalSec += pv.durationSec || 0
      pageMap.set(pv.path, existing)
    }
    const pageBreakdown = Array.from(pageMap.values())
      .map((item) => ({
        ...item,
        avgSec: item.views > 0 ? Math.round(item.totalSec / item.views) : 0,
      }))
      .sort((a, b) => b.totalSec - a.totalSec)

    const btnMap = new Map<string, { label: string; count: number; type: string }>()
    for (const clk of filteredStore.clicks) {
      const key = clk.label.toLowerCase()
      const existing = btnMap.get(key) || {
        label: clk.label,
        count: 0,
        type: clk.elementType,
      }
      existing.count += 1
      btnMap.set(key, existing)
    }
    const topButtons = Array.from(btnMap.values()).sort((a, b) => b.count - a.count)

    const devCounts = { Desktop: 0, Mobile: 0, Tablet: 0 }
    for (const v of filteredStore.visitors) {
      devCounts[v.deviceType] = (devCounts[v.deviceType] || 0) + 1
    }
    const deviceData = [
      { name: 'Desktop', count: devCounts.Desktop },
      { name: 'Mobile', count: devCounts.Mobile },
      { name: 'Tablet', count: devCounts.Tablet },
    ]

    return {
      totalVisitors,
      totalPageViews,
      totalClicks,
      totalDuration,
      avgDuration,
      pageBreakdown,
      topButtons,
      deviceData,
    }
  }, [filteredStore])

  const filteredVisitors = useMemo(() => {
    const q = visitorSearch.trim().toLowerCase()
    return filteredStore.visitors.filter((v) => {
      if (deviceFilter !== 'All' && v.deviceType !== deviceFilter) return false
      if (!q) return true
      return (
        v.deviceId.toLowerCase().includes(q) ||
        v.browser.toLowerCase().includes(q) ||
        v.os.toLowerCase().includes(q) ||
        v.referrer.toLowerCase().includes(q) ||
        v.lastPage.toLowerCase().includes(q) ||
        v.timezone.toLowerCase().includes(q)
      )
    })
  }, [filteredStore.visitors, visitorSearch, deviceFilter])

  const hourlyTraffic = useMemo(() => {
    const formatHour = (h: number) => {
      if (h === 0) return '12a'
      if (h === 12) return '12p'
      return h < 12 ? `${h}a` : `${h - 12}p`
    }
    const formatHourFull = (h: number) => {
      if (h === 0) return '12:00 AM'
      if (h === 12) return '12:00 PM'
      return h < 12 ? `${h}:00 AM` : `${h - 12}:00 PM`
    }

    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: formatHour(hour),
      fullLabel: formatHourFull(hour),
      views: 0,
      clicks: 0,
      total: 0,
    }))

    for (const pv of filteredStore.pageViews) {
      const d = new Date(pv.enteredAt)
      if (!Number.isNaN(d.getTime())) {
        const h = d.getHours()
        buckets[h].views += 1
        buckets[h].total += 1
      }
    }

    for (const clk of filteredStore.clicks) {
      const d = new Date(clk.timestamp)
      if (!Number.isNaN(d.getTime())) {
        const h = d.getHours()
        buckets[h].clicks += 1
        buckets[h].total += 1
      }
    }

    let peak = buckets[0]
    let morning = 0
    let afternoon = 0
    let evening = 0
    let night = 0

    for (const b of buckets) {
      if (b.total > peak.total) peak = b
      if (b.hour >= 6 && b.hour < 12) morning += b.total
      else if (b.hour >= 12 && b.hour < 18) afternoon += b.total
      else if (b.hour >= 18 && b.hour < 24) evening += b.total
      else night += b.total
    }

    return {
      buckets,
      peak,
      hasData: filteredStore.pageViews.length > 0 || filteredStore.clicks.length > 0,
      periods: [
        { label: 'Morning', range: '6a–12p', count: morning },
        { label: 'Afternoon', range: '12p–6p', count: afternoon },
        { label: 'Evening', range: '6p–12a', count: evening },
        { label: 'Night', range: '12a–6a', count: night },
      ],
    }
  }, [filteredStore.pageViews, filteredStore.clicks])

  // SPATIAL UI LOGIN SCREEN WITH INTERACTIVE LIQUID WATER BUBBLES
  if (!unlocked) {
    return (
      <div
        className="admin-shell admin-login-mode d-flex align-items-center justify-content-center p-3 position-relative overflow-hidden"
        style={{
          minHeight: '100vh',
          perspective: 1200,
          background:
            'radial-gradient(circle at 20% 20%, rgba(191, 219, 254, 0.65) 0%, transparent 45%), radial-gradient(circle at 82% 24%, rgba(221, 214, 254, 0.58) 0%, transparent 42%), radial-gradient(circle at 50% 88%, rgba(186, 230, 253, 0.52) 0%, transparent 48%), linear-gradient(145deg, #f8fbff 0%, #eef3fb 50%, #f5f7fd 100%)',
        }}
      >
        <LiquidBubbles />

        {/* Floating Spatial Glass Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.94, rotateX: 8 }}
          animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          whileHover={{ y: -4 }}
          className="position-relative z-1 p-4 p-md-5"
          style={{
            width: '100%',
            maxWidth: 440,
            borderRadius: 34,
            background: 'rgba(255, 255, 255, 0.58)',
            backdropFilter: 'blur(28px) saturate(180%)',
            WebkitBackdropFilter: 'blur(28px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.9)',
            boxShadow:
              '0 30px 70px -20px rgba(15, 23, 42, 0.14), 0 10px 28px -12px rgba(37, 99, 235, 0.12), inset 0 2px 1px rgba(255, 255, 255, 1), inset 0 -1px 0 rgba(255, 255, 255, 0.4)',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-4">
            <div className="admin-brand-row mb-0 pb-0 border-0" style={{ padding: 0 }}>
              <div className="admin-logo-box">
                <img src={logoAmit} alt="Amit Chavda Logo" className="admin-logo-img" />
              </div>
              <div className="d-flex flex-column justify-content-center">
                <div className="admin-brand-name">Chavda Amit</div>
                <div
                  style={{
                    fontSize: '0.66rem',
                    color: '#64748b',
                    fontWeight: 600,
                    letterSpacing: '0.09em',
                    textTransform: 'uppercase',
                  }}
                >
                  Admin Panel
                </div>
              </div>
            </div>
            <span
              className="clay-badge"
              style={{
                background: 'rgba(255,255,255,0.75)',
                color: '#1d4ed8',
                border: '1px solid rgba(255,255,255,0.9)',
              }}
            >
              <ShieldCheck size={14} /> Secure
            </span>
          </div>

          <h2 className="fw-bold mb-1" style={{ fontSize: '1.55rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
            {authStep === 'pin' ? 'Welcome Back' : 'Verify Email OTP'}
          </h2>
          <p className="mb-4" style={{ color: '#475569', fontSize: '0.9rem' }}>
            {authStep === 'pin'
              ? 'Enter your admin PIN to receive a 6-digit OTP on the admin email.'
              : 'A 6-digit OTP has been sent to the admin email. Valid for 60 seconds.'}
          </p>

          <form onSubmit={handleUnlock} className="d-flex flex-column gap-3">
            <AnimatePresence mode="wait">
              {authStep === 'pin' ? (
                <motion.div
                  key="step-pin"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.22 }}
                >
                  <label className="form-label fw-semibold small" style={{ color: '#334155' }}>
                    Admin PIN
                  </label>
                  <div className="position-relative">
                    <input
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={8}
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value)
                        if (pinError) setPinError('')
                      }}
                      placeholder={isBlocked ? 'IP Blocked' : 'Enter 4-digit PIN'}
                      disabled={isBlocked}
                      className="w-100 ps-4 pe-5 py-3"
                      style={{
                        borderRadius: 999,
                        background: 'rgba(255, 255, 255, 0.72)',
                        border: '1px solid rgba(255, 255, 255, 0.95)',
                        color: '#0f172a',
                        outline: 'none',
                        letterSpacing: showPin ? '0.28em' : '0.2em',
                        boxShadow:
                          'inset 0 2px 8px rgba(148, 163, 184, 0.16), 0 4px 12px -6px rgba(15, 23, 42, 0.08)',
                      }}
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                      title={showPin ? 'Hide PIN' : 'Show PIN'}
                      className="border-0 bg-transparent position-absolute d-inline-flex align-items-center justify-content-center p-2"
                      style={{
                        right: 12,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#64748b',
                        cursor: 'pointer',
                      }}
                    >
                      {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="step-otp"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <label className="form-label fw-semibold small mb-3" style={{ color: '#334155' }}>
                    6-Digit Email OTP
                  </label>
                  <div className="d-flex align-items-center justify-content-between gap-2 px-1 pb-1">
                    {[0, 1, 2, 3, 4, 5].map((idx) => {
                      const digit = otpInput[idx] || ''
                      return (
                        <div key={idx} className="position-relative flex-grow-1" style={{ maxWidth: 52 }}>
                          {/* Minimal dot placeholder matching screenshot in white theme */}
                          {!digit && (
                            <span
                              aria-hidden
                              style={{
                                position: 'absolute',
                                top: '44%',
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: '#cbd5e1',
                                pointerEvents: 'none',
                              }}
                            />
                          )}
                          <input
                            ref={(el) => {
                              otpRefs.current[idx] = el
                            }}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            autoFocus={idx === 0}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(-1)
                              const chars = otpInput.padEnd(6, '').split('').slice(0, 6)
                              chars[idx] = val
                              setOtpInput(chars.join('').replace(/\s/g, ''))
                              if (pinError) setPinError('')
                              if (val && idx < 5) {
                                otpRefs.current[idx + 1]?.focus()
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Backspace' && !digit && idx > 0) {
                                otpRefs.current[idx - 1]?.focus()
                              }
                            }}
                            onPaste={(e) => {
                              e.preventDefault()
                              const pasted = e.clipboardData
                                .getData('text')
                                .replace(/\D/g, '')
                                .slice(0, 6)
                              if (pasted) {
                                setOtpInput(pasted)
                                if (pinError) setPinError('')
                                const focusIdx = Math.min(5, pasted.length - 1)
                                otpRefs.current[focusIdx]?.focus()
                              }
                            }}
                            onFocus={(e) => {
                              e.currentTarget.style.borderBottomColor = '#2563eb'
                            }}
                            onBlur={(e) => {
                              e.currentTarget.style.borderBottomColor = digit ? '#1d4ed8' : '#cbd5e1'
                            }}
                            className="w-100 text-center fw-bold bg-transparent pb-2"
                            style={{
                              height: 46,
                              fontSize: '1.35rem',
                              color: '#0f172a',
                              outline: 'none',
                              borderTop: 'none',
                              borderLeft: 'none',
                              borderRight: 'none',
                              borderBottom: `2px solid ${digit ? '#1d4ed8' : '#94a3b8'}`,
                              borderRadius: 0,
                              transition: 'border-color 0.2s ease',
                              caretColor: 'transparent',
                            }}
                            aria-label={`OTP digit ${idx + 1}`}
                          />
                        </div>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {pinError && (
              <p className="mb-0 small fw-medium" style={{ color: '#dc2626' }}>
                {pinError}
              </p>
            )}

            <MotionButton type="submit" variant="primary" disabled={authLoading || isBlocked} className="w-100 py-3">
              <Unlock size={17} />
              {isBlocked
                ? 'IP Blocked'
                : authLoading
                ? authStep === 'pin'
                  ? 'Sending OTP...'
                  : 'Verifying OTP...'
                : authStep === 'pin'
                ? 'Verify PIN & Send OTP'
                : 'Verify OTP & Unlock'}
            </MotionButton>

            {authStep === 'otp' && (
              <div className="d-flex align-items-center justify-content-between px-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthStep('pin')
                    setOtpInput('')
                    setPinError('')
                  }}
                  className="border-0 bg-transparent small fw-semibold"
                  style={{ color: '#64748b', cursor: 'pointer' }}
                >
                  ← Change PIN
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || authLoading || resendsLeft <= 0}
                  onClick={() => void requestOtp(pinInput.trim(), true)}
                  className="border-0 bg-transparent small fw-semibold"
                  style={{
                    color: resendCooldown > 0 || resendsLeft <= 0 ? '#94a3b8' : '#2563eb',
                    cursor: resendCooldown > 0 || resendsLeft <= 0 ? 'default' : 'pointer',
                  }}
                >
                  {resendsLeft <= 0
                    ? 'No resends left'
                    : resendCooldown > 0
                    ? `Resend in ${resendCooldown}s (${resendsLeft} left)`
                    : `Resend OTP (${resendsLeft} left)`}
                </button>
              </div>
            )}
          </form>

          <div
            className="d-flex align-items-center justify-content-between mt-4 pt-3"
            style={{ borderTop: '1px solid rgba(148,163,184,0.2)' }}
          >
            <span className="small" style={{ color: '#64748b' }}>
              2-Step Email OTP Security
            </span>
            <a
              href={
                typeof window !== 'undefined' &&
                window.location.hostname.toLowerCase().startsWith('admin.')
                  ? 'https://chavdaamit.in'
                  : '/'
              }
              className="text-decoration-none small fw-semibold d-inline-flex align-items-center gap-1"
              style={{ color: '#2563eb' }}
            >
              <ArrowLeft size={14} /> Back to Portfolio
            </a>
          </div>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="admin-shell">
      {/* Same continuous interactive liquid bubbles floating behind the dashboard */}
      <LiquidBubbles />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.95 }}
            className="glass-panel position-fixed px-4 py-2 d-flex align-items-center gap-2"
            style={{
              top: 24,
              right: 24,
              zIndex: 1100,
              borderRadius: 999,
              color: '#0f172a',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            <CheckCircle2 size={16} color="#16a34a" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clickable User Journey Drawer */}
      <VisitorJourneyModal
        visitor={selectedVisitor}
        pageViews={store.pageViews}
        clicks={store.clicks}
        onClose={() => setSelectedVisitor(null)}
        onCopy={handleCopy}
        copiedId={copiedId}
      />

      <div className="admin-layout">
        {/* FIXED GLASSMORPHIC SIDEBAR */}
        <aside className="glass-panel admin-sidebar">
          <div className="admin-brand-row">
            <div className="admin-logo-box">
              <img src={logoAmit} alt="Amit Chavda Logo" className="admin-logo-img" />
            </div>
            <div className="d-flex flex-column justify-content-center overflow-hidden">
              <div className="admin-brand-name text-truncate">
                Chavda Amit
              </div>
              <div
                style={{
                  fontSize: '0.68rem',
                  color: '#64748b',
                  fontWeight: 600,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  lineHeight: 1.2,
                  marginTop: 2,
                }}
              >
                Admin Panel
              </div>
            </div>
          </div>

          <nav className="admin-nav-list">
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.97 }}
                  className="position-relative border-0 bg-transparent d-flex align-items-center gap-2 px-3 py-2 text-start flex-shrink-0 w-100"
                  style={{
                    borderRadius: 16,
                    cursor: 'pointer',
                    color: isActive ? '#1d4ed8' : '#475569',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.9rem',
                    whiteSpace: 'nowrap',
                    transition: 'color 0.2s ease',
                  }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="admin-active-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 16,
                        background: 'linear-gradient(145deg, #ffffff 0%, #eff6ff 100%)',
                        boxShadow:
                          '0 10px 20px -10px rgba(37, 99, 235, 0.24), inset 0 2px 3px rgba(255,255,255,0.95)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span className="position-relative z-1 d-inline-flex align-items-center gap-2">
                    <Icon size={18} strokeWidth={isActive ? 2.4 : 2} />
                    <span>{tab.label}</span>
                  </span>
                </motion.button>
              )
            })}
          </nav>

          {/* Bottom Sidebar Actions */}
          <div
            className="mt-auto pt-3 d-none d-lg-flex flex-column gap-2"
            style={{ borderTop: '1px solid rgba(148,163,184,0.16)' }}
          >
            <a
              href={
                typeof window !== 'undefined' &&
                window.location.hostname.toLowerCase().startsWith('admin.')
                  ? 'https://chavdaamit.in'
                  : '/'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="text-decoration-none"
            >
              <MotionButton className="w-100 justify-content-center">
                <Globe size={16} /> View Portfolio
              </MotionButton>
            </a>
            <MotionButton
              variant="danger"
              className="w-100 justify-content-center"
              onClick={() => {
                askConfirm({
                  title: 'Sign out of Admin Panel?',
                  message: 'You will need your PIN and email OTP to sign back in.',
                  confirmLabel: 'Logout',
                  tone: 'danger',
                  icon: 'logout',
                  onConfirm: () => {
                    const sessionId = sessionStorage.getItem(ADMIN_SESSION_ID_KEY) || ''
                    if (sessionId) {
                      void fetch('/api/security/sessions', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'revoke', sessionId }),
                      }).catch(() => {})
                    }
                    sessionStorage.removeItem(AUTH_SESSION_KEY)
                    sessionStorage.removeItem(ADMIN_SESSION_ID_KEY)
                    setUnlocked(false)
                    setPinInput('')
                    setSelectedVisitor(null)
                  },
                })
              }}
            >
              <LogOut size={16} /> Logout
            </MotionButton>
          </div>
        </aside>

        {/* FULLSCREEN UNIFIED ANALYTICS CONTENT */}
        <main className="admin-main">
          {/* FIXED GLASS TOP HEADER */}
          <header className="glass-panel admin-header-fixed p-3 px-md-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <h1 className="fw-bold mb-0" style={{ fontSize: '1.32rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                {ADMIN_TABS.find((t) => t.id === activeTab)?.label}
              </h1>
              <p className="mb-0 small d-none d-sm-block" style={{ color: '#64748b' }}>
                {ADMIN_TABS.find((t) => t.id === activeTab)?.subtitle}
              </p>
            </div>

            {(activeTab === 'overview' || activeTab === 'analytics') && (
              <div className="d-flex flex-wrap align-items-center gap-2">
                <DateRangeFilter value={dateRange} onChange={setDateRange} />
                {activeTab === 'analytics' && (
                  <>
                    <MotionButton onClick={() => exportAnalyticsJSON()}>
                      <Download size={15} /> Export
                    </MotionButton>
                    <MotionButton
                      variant="danger"
                      onClick={() => {
                        askConfirm({
                          title: 'Clear all analytics data?',
                          message:
                            'This will permanently delete all visitors, page views, and button clicks from MongoDB.',
                          confirmLabel: 'Yes, Clear All',
                          tone: 'danger',
                          icon: 'trash',
                          onConfirm: () => {
                            clearAnalyticsStore()
                            setStore(getAnalyticsStore())
                            setSelectedVisitor(null)
                            showToast('Analytics data cleared')
                          },
                        })
                      }}
                    >
                      <Trash2 size={15} /> Clear
                    </MotionButton>
                    <Link to="/" className="d-lg-none text-decoration-none">
                      <MotionButton>
                        <ArrowLeft size={15} />
                      </MotionButton>
                    </Link>
                  </>
                )}
              </div>
            )}
          </header>

          {/* TAB CONTENT */}
          <AnimatePresence mode="wait">
            {activeTab === 'overview' ? (
              <AdminOverview
                key="overview"
                store={filteredStore}
                stats={stats}
                content={content}
                onNavigate={(tab) => setActiveTab(tab)}
                onToast={showToast}
              />
            ) : activeTab === 'analytics' ? (
              <motion.div
                key="analytics-tab"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="d-flex flex-column gap-4"
              >
            {/* 1. KPI CARDS */}
            <div className="row g-3">
              {[
                {
                  label: 'Unique Visitors',
                  value: stats.totalVisitors,
                  sub: 'Click any user for journey',
                  icon: Users,
                  iconBg: 'linear-gradient(145deg, #eff6ff, #dbeafe)',
                  iconColor: '#2563eb',
                },
                {
                  label: 'Page Views',
                  value: stats.totalPageViews,
                  sub: `${stats.pageBreakdown.length} active pages`,
                  icon: Eye,
                  iconBg: 'linear-gradient(145deg, #f5f3ff, #ede9fe)',
                  iconColor: '#7c3aed',
                },
                {
                  label: 'Avg. Time / Page',
                  value: formatDuration(stats.avgDuration),
                  sub: `${formatDuration(stats.totalDuration)} total`,
                  icon: Clock,
                  iconBg: 'linear-gradient(145deg, #ecfeff, #cffafe)',
                  iconColor: '#0284c7',
                },
                {
                  label: 'Button Clicks',
                  value: stats.totalClicks,
                  sub: `${stats.topButtons.length} unique actions`,
                  icon: MousePointerClick,
                  iconBg: 'linear-gradient(145deg, #fef3c7, #fde68a)',
                  iconColor: '#d97706',
                },
              ].map((kpi, idx) => {
                const Icon = kpi.icon
                return (
                  <div key={kpi.label} className="col-6 col-xl-3">
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04, duration: 0.32 }}
                      whileHover={{ y: -4 }}
                      className="clay-card p-3 p-md-4 h-100"
                    >
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="small fw-semibold" style={{ color: '#64748b' }}>
                          {kpi.label}
                        </span>
                        <div
                          className="clay-icon"
                          style={{ width: 42, height: 42, background: kpi.iconBg, color: kpi.iconColor }}
                        >
                          <Icon size={19} />
                        </div>
                      </div>
                      <div
                        className="fw-bold mb-1"
                        style={{ fontSize: '1.8rem', color: '#0f172a', letterSpacing: '-0.03em' }}
                      >
                        {kpi.value}
                      </div>
                      <div className="small" style={{ color: '#64748b', fontSize: '0.78rem' }}>
                        {kpi.sub}
                      </div>
                    </motion.div>
                  </div>
                )
              })}
            </div>

            {/* 2. ACTIVITY TREND CHART */}
            <ActivityTrendChart pageViews={filteredStore.pageViews} clicks={filteredStore.clicks} />

            {/* 3. CLICKABLE VISITORS & DEVICES TABLE (Main User Journey Entry) */}
            <div className="clay-card p-4">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
                <div>
                  <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>Visitors &amp; User Journeys</h5>
                  <span className="small" style={{ color: '#64748b' }}>
                    Click any visitor row to inspect which pages they visited, how long they stayed, and which buttons they clicked
                  </span>
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <div className="position-relative" style={{ minWidth: 220 }}>
                    <Search
                      size={15}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      value={visitorSearch}
                      onChange={(e) => setVisitorSearch(e.target.value)}
                      placeholder="Search device, OS, source..."
                      className="clay-input w-100 py-2 ps-5 pe-3 small"
                    />
                  </div>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    {(['All', 'Desktop', 'Mobile', 'Tablet'] as const).map((type) => {
                      const isActive = deviceFilter === type
                      return (
                        <motion.button
                          key={type}
                          type="button"
                          onClick={() => setDeviceFilter(type)}
                          whileHover={{ y: -2, scale: 1.03 }}
                          whileTap={{ scale: 0.94, y: 0 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                          className={`clay-btn position-relative py-2 px-3 ${isActive ? 'text-white border-transparent' : ''}`}
                          style={{
                            zIndex: 1,
                            background: isActive ? 'transparent' : undefined,
                            boxShadow: isActive ? 'none' : undefined,
                          }}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="device-filter-active-pill"
                              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                              style={{
                                position: 'absolute',
                                inset: 0,
                                borderRadius: 999,
                                background: 'linear-gradient(135deg, #4f8ff7 0%, #2563eb 55%, #1d4ed8 100%)',
                                boxShadow:
                                  '0 14px 26px -10px rgba(37, 99, 235, 0.55), inset 0 2px 5px rgba(255, 255, 255, 0.45), inset 0 -4px 8px rgba(15, 23, 42, 0.2)',
                                zIndex: -1,
                              }}
                            />
                          )}
                          {type}
                        </motion.button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="admin-scroll">
                <table className="admin-table w-100 mb-0">
                  <thead>
                    <tr>
                      <th>Device ID</th>
                      <th>Device / OS</th>
                      <th>Browser &amp; Screen</th>
                      <th>Source</th>
                      <th>Visits</th>
                      <th>Time Spent</th>
                      <th>Clicks</th>
                      <th>Last Seen</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVisitors.length > 0 ? (
                      filteredVisitors.map((v) => (
                        <tr
                          key={v.deviceId}
                          className="admin-clickable-row"
                          onClick={() => setSelectedVisitor(v)}
                          title="Click to view full user journey"
                        >
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <code className="small fw-semibold" style={{ color: '#1d4ed8' }}>
                                {v.deviceId}
                              </code>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleCopy(v.deviceId, v.deviceId)
                                }}
                                className="border-0 bg-transparent p-1"
                                style={{ color: '#64748b', cursor: 'pointer' }}
                                title="Copy Device ID"
                              >
                                {copiedId === v.deviceId ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                              </button>
                            </div>
                          </td>
                          <td>
                            <span className="d-inline-flex align-items-center gap-2 fw-medium">
                              <DeviceIcon type={v.deviceType} /> {v.deviceType} • {v.os}
                            </span>
                          </td>
                          <td className="small" style={{ color: '#475569' }}>
                            {v.browser} ({v.screen})
                          </td>
                          <td>
                            <span className="clay-badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                              <Globe size={12} /> {v.referrer}
                            </span>
                          </td>
                          <td className="fw-bold">{v.totalVisits}</td>
                          <td className="fw-semibold" style={{ color: '#0284c7' }}>
                            {formatDuration(v.totalDurationSec)}
                          </td>
                          <td className="fw-semibold" style={{ color: '#7c3aed' }}>
                            {v.totalClicks}
                          </td>
                          <td className="small" style={{ color: '#64748b' }}>
                            {formatRelativeTime(v.lastSeen)}
                          </td>
                          <td className="text-end">
                            <span className="d-inline-flex align-items-center gap-1 small fw-semibold" style={{ color: '#2563eb' }}>
                              Journey <ChevronRight size={15} />
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="text-center py-4" style={{ color: '#94a3b8' }}>
                          No visitors found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. DEVICE BREAKDOWN + TOP CLICKED BUTTONS */}
            <div className="row g-3 g-lg-4">
              <div className="col-lg-5">
                <div className="clay-card p-4 h-100 d-flex flex-column">
                  <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Device Breakdown</h5>
                  <span className="small mb-3" style={{ color: '#64748b' }}>Unique visitor devices</span>
                  <div className="d-flex flex-column gap-3 my-auto">
                    {stats.deviceData.map((d, i) => {
                      const pct =
                        stats.totalVisitors > 0 ? Math.round((d.count / stats.totalVisitors) * 100) : 0
                      return (
                        <div key={d.name}>
                          <div className="d-flex align-items-center justify-content-between mb-1 small">
                            <span
                              className="d-inline-flex align-items-center gap-2 fw-semibold"
                              style={{ color: '#334155' }}
                            >
                              <DeviceIcon type={d.name as 'Desktop' | 'Mobile' | 'Tablet'} />
                              {d.name}
                            </span>
                            <span className="fw-bold" style={{ color: '#0f172a' }}>
                              {d.count} <span className="fw-normal" style={{ color: '#64748b' }}>({pct}%)</span>
                            </span>
                          </div>
                          <div style={{ height: 10, borderRadius: 999, background: '#e8eef7', overflow: 'hidden' }}>
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                              style={{
                                height: '100%',
                                borderRadius: 999,
                                background: BAR_COLORS[i % BAR_COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="col-lg-7">
                <div className="clay-card p-4 h-100">
                  <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Top Clicked Buttons</h5>
                  <span className="small d-block mb-3" style={{ color: '#64748b' }}>
                    Most interacted CTAs, links &amp; downloads
                  </span>
                  {stats.topButtons.length > 0 ? (
                    <div className="d-flex flex-column gap-2">
                      {stats.topButtons.slice(0, 6).map((btn) => (
                        <div
                          key={btn.label}
                          className="d-flex align-items-center justify-content-between p-2 px-3"
                          style={{ borderRadius: 16, background: 'rgba(241,245,251,0.85)' }}
                        >
                          <div className="d-flex align-items-center gap-2 text-truncate">
                            <MousePointerClick size={15} color="#2563eb" />
                            <span className="fw-semibold small text-truncate" style={{ color: '#1e293b' }}>
                              {btn.label}
                            </span>
                            <span className="clay-badge" style={{ background: '#ffffff', color: '#64748b', fontSize: '0.68rem' }}>
                              {btn.type}
                            </span>
                          </div>
                          <span className="clay-badge flex-shrink-0" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
                            {btn.count} clicks
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="small mb-0" style={{ color: '#94a3b8' }}>No button clicks recorded yet.</p>
                  )}
                </div>
              </div>
            </div>

            {/* 5. PAGE DURATION + BUTTON CLICKS SUMMARY */}
            <div className="row g-3 g-lg-4">
              <div className="col-xl-5">
                <div className="clay-card p-4 h-100">
                  <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Time Spent by Page</h5>
                  <p className="small mb-3" style={{ color: '#64748b' }}>
                    Total seconds visitors stayed on each route
                  </p>
                  <div style={{ width: '100%', height: 210 }}>
                    {stats.pageBreakdown.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stats.pageBreakdown}
                          margin={{ top: 10, right: 16, left: -10, bottom: 6 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#cbd5e1"
                            strokeOpacity={0.75}
                          />
                          <XAxis
                            dataKey="page"
                            tick={{ fill: '#6b7280', fontSize: 11 }}
                            axisLine={{ stroke: '#9ca3af', strokeWidth: 1 }}
                            tickLine={{ stroke: '#9ca3af', strokeWidth: 1 }}
                            tickSize={4}
                            interval={0}
                            minTickGap={16}
                          />
                          <YAxis
                            domain={[0, 'auto']}
                            allowDecimals={false}
                            tick={{ fill: '#6b7280', fontSize: 11 }}
                            axisLine={{ stroke: '#9ca3af', strokeWidth: 1 }}
                            tickLine={{ stroke: '#9ca3af', strokeWidth: 1 }}
                            tickSize={4}
                          />
                          <Tooltip
                            cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                            contentStyle={{
                              background: '#ffffff',
                              border: '1px solid #e5e7eb',
                              borderRadius: 8,
                              boxShadow: 'none',
                              fontSize: '0.78rem',
                              color: '#111827',
                              padding: '6px 10px',
                            }}
                            labelStyle={{ fontWeight: 700, color: '#111827', marginBottom: 2 }}
                          />
                          <Bar
                            dataKey="totalSec"
                            name="Total Seconds"
                            fill="#0f172a"
                            barSize={6}
                            radius={[0, 0, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-100 d-flex align-items-center justify-content-center small" style={{ color: '#94a3b8' }}>
                        No page duration data yet
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="col-xl-7">
                <div className="clay-card p-4 h-100 d-flex flex-column">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div>
                      <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>Peak Traffic by Hour</h5>
                      <span className="small" style={{ color: '#64748b' }}>
                        Most active hours based on page views &amp; clicks
                      </span>
                    </div>
                    {hourlyTraffic.hasData && (
                      <span
                        className="px-3 py-1 rounded-pill small fw-semibold"
                        style={{
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: '0.76rem',
                        }}
                      >
                        Peak: {hourlyTraffic.peak.fullLabel} ({hourlyTraffic.peak.total})
                      </span>
                    )}
                  </div>

                  <div className="flex-grow-1" style={{ width: '100%', minHeight: 205 }}>
                    {hourlyTraffic.hasData ? (
                      <ResponsiveContainer width="100%" height={205}>
                        <BarChart
                          data={hourlyTraffic.buckets}
                          margin={{ top: 8, right: 8, left: -24, bottom: 2 }}
                        >
                          <CartesianGrid
                            stroke="#e5e7eb"
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fill: '#64748b', fontSize: 10 }}
                            axisLine={{ stroke: '#e2e8f0' }}
                            tickLine={false}
                            interval={2}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fill: '#64748b', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: 'rgba(15, 23, 42, 0.05)' }}
                            contentStyle={{
                              background: '#ffffff',
                              border: '1px solid #e5e7eb',
                              borderRadius: 8,
                              boxShadow: 'none',
                              fontSize: '0.78rem',
                              color: '#111827',
                              padding: '6px 10px',
                            }}
                            labelFormatter={(_, payload) =>
                              payload?.[0]?.payload?.fullLabel || ''
                            }
                            formatter={(val, name) => [
                              String(val ?? 0),
                              name === 'total' ? 'Total Events' : String(name ?? ''),
                            ]}
                            labelStyle={{ fontWeight: 700, color: '#111827', marginBottom: 2 }}
                          />
                          <Bar
                            dataKey="total"
                            name="Total Events"
                            fill="#0f172a"
                            barSize={8}
                            radius={[3, 3, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-100 d-flex align-items-center justify-content-center small" style={{ color: '#94a3b8' }}>
                        No hourly traffic data recorded yet.
                      </div>
                    )}
                  </div>

                  {/* Period breakdown summary */}
                  <div
                    className="row g-2 pt-3 mt-2"
                    style={{ borderTop: '1px solid rgba(226,232,240,0.8)' }}
                  >
                    {hourlyTraffic.periods.map((p) => (
                      <div key={p.label} className="col-6 col-sm-3">
                        <div
                          className="rounded-3 px-2.5 py-2 text-center"
                          style={{ background: 'rgba(248,250,252,0.9)' }}
                        >
                          <div className="fw-bold small" style={{ color: '#0f172a' }}>
                            {p.count}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                            {p.label} ({p.range})
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
              </motion.div>
            ) : activeTab === 'leads' ? (
              <AdminContactLeads key="leads" onToast={showToast} onConfirm={askConfirm} />
            ) : activeTab === 'resume' ? (
              <AdminResumeManager key="resume" onToast={showToast} onConfirm={askConfirm} />
            ) : activeTab === 'security' ? (
              <AdminSecurityManager
                key="security"
                onToast={showToast}
                onConfirm={askConfirm}
                currentSessionId={
                  typeof window !== 'undefined'
                    ? sessionStorage.getItem(ADMIN_SESSION_ID_KEY) || ''
                    : ''
                }
                currentDeviceId={getOrCreateAdminDeviceId()}
              />
            ) : (
              <AdminContentManager
                key={activeTab}
                section={activeTab}
                content={content}
                onUpdate={handleContentUpdate}
                onToast={showToast}
                onConfirm={askConfirm}
              />
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Global Confirmation Popup Modal */}
      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  )
}
