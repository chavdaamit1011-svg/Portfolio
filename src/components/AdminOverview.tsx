import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Users,
  Eye,
  MousePointerClick,
  Clock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  FolderGit2,
  Code2,
  Award,
  Briefcase,
  GraduationCap,
  FileText,
  ArrowUpRight,
  RefreshCw,
  Inbox,
} from 'lucide-react'
import ActivityTrendChart from './ActivityTrendChart'
import MotionButton from './MotionButton'
import {
  formatDuration,
  formatRelativeTime,
  type AnalyticsStore,
} from '../utils/analytics'
import type { PortfolioContentStore, ContentSectionKey } from '../utils/portfolioContent'

type OverviewNavTarget = 'analytics' | 'leads' | ContentSectionKey | 'resume' | 'security'

interface ContactLeadSummary {
  id: string
  name: string
  email: string
  message: string
  status: 'new' | 'read' | 'replied'
  createdAt: string
}

interface SecurityAttemptSummary {
  id: string
  ip: string
  os: string
  browser: string
  action: string
  attemptedPin?: string
  timestamp: string
}

interface BlockedIpSummary {
  ip: string
  blockedAt: string
}

interface AdminOverviewProps {
  store: AnalyticsStore
  stats: {
    totalVisitors: number
    totalPageViews: number
    totalClicks: number
    totalDuration: number
    avgDuration: number
  }
  content: PortfolioContentStore
  onNavigate: (tab: OverviewNavTarget) => void
  onToast: (msg: string) => void
}

function formatDisplayIp(ip?: string): string {
  if (!ip) return 'Unknown'
  const clean = ip.trim().replace(/^::ffff:/, '')
  if (clean === '::1' || clean === '127.0.0.1') return '127.0.0.1 (Local)'
  return clean
}

const LEAD_BADGE: Record<'new' | 'read' | 'replied', { bg: string; color: string; label: string }> = {
  new: { bg: '#dbeafe', color: '#1d4ed8', label: 'New' },
  read: { bg: '#f1f5f9', color: '#475569', label: 'Read' },
  replied: { bg: '#dcfce7', color: '#15803d', label: 'Replied' },
}

const SECURITY_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  IP_BLOCKED: { bg: '#fee2e2', color: '#b91c1c', label: 'IP Blocked' },
  PIN_FAILED: { bg: '#fef3c7', color: '#b45309', label: 'Wrong PIN' },
  PIN_SUCCESS: { bg: '#eff6ff', color: '#1d4ed8', label: 'PIN Verified' },
  OTP_RESENT: { bg: '#f5f3ff', color: '#6d28d9', label: 'OTP Resent' },
  OTP_FAILED: { bg: '#ffedd5', color: '#c2410c', label: 'Wrong OTP' },
  OTP_SUCCESS: { bg: '#dcfce7', color: '#15803d', label: 'Login OK' },
  RATE_LIMITED: { bg: '#fee2e2', color: '#dc2626', label: 'Rate Limit' },
}

export default function AdminOverview({
  store,
  stats,
  content,
  onNavigate,
  onToast,
}: AdminOverviewProps) {
  const [leads, setLeads] = useState<ContactLeadSummary[]>([])
  const [blockedIps, setBlockedIps] = useState<BlockedIpSummary[]>([])
  const [attempts, setAttempts] = useState<SecurityAttemptSummary[]>([])
  const [loading, setLoading] = useState(false)

  const loadLiveFeeds = useCallback(async () => {
    setLoading(true)
    try {
      const [leadsRes, secRes] = await Promise.all([
        fetch('/api/contact', { cache: 'no-store' }).catch(() => null),
        fetch('/api/security/logs', { cache: 'no-store' }).catch(() => null),
      ])

      if (leadsRes && leadsRes.ok) {
        const data = (await leadsRes.json()) as { leads?: ContactLeadSummary[] }
        setLeads(Array.isArray(data.leads) ? data.leads : [])
      }
      if (secRes && secRes.ok) {
        const data = (await secRes.json()) as {
          blockedIps?: BlockedIpSummary[]
          attempts?: SecurityAttemptSummary[]
        }
        setBlockedIps(Array.isArray(data.blockedIps) ? data.blockedIps : [])
        setAttempts(Array.isArray(data.attempts) ? data.attempts : [])
      }
    } catch {
      onToast('Some live overview metrics could not be refreshed.')
    } finally {
      setLoading(false)
    }
  }, [onToast])

  useEffect(() => {
    void loadLiveFeeds()
  }, [loadLiveFeeds])

  const leadStats = useMemo(() => {
    const total = leads.length
    const unread = leads.filter((l) => l.status === 'new').length
    const replied = leads.filter((l) => l.status === 'replied').length
    return { total, unread, replied }
  }, [leads])

  const securityStats = useMemo(() => {
    const failedPins = attempts.filter((a) => a.action === 'PIN_FAILED' || a.action === 'IP_BLOCKED').length
    return {
      blocked: blockedIps.length,
      attempts: attempts.length,
      failedPins,
    }
  }, [blockedIps, attempts])

  const totalContentItems =
    content.projects.length +
    content.skills.length +
    content.certificates.length +
    content.experience.length +
    content.education.length

  const primaryKpis = [
    {
      label: 'Unique Visitors',
      value: stats.totalVisitors,
      sub: `${stats.totalPageViews} total page views`,
      icon: Users,
      iconBg: 'linear-gradient(145deg, #eff6ff, #dbeafe)',
      iconColor: '#2563eb',
      target: 'analytics' as OverviewNavTarget,
    },
    {
      label: 'Page Views',
      value: stats.totalPageViews,
      sub: `${formatDuration(stats.totalDuration)} total time`,
      icon: Eye,
      iconBg: 'linear-gradient(145deg, #f0f9ff, #e0f2fe)',
      iconColor: '#0284c7',
      target: 'analytics' as OverviewNavTarget,
    },
    {
      label: 'Button Clicks',
      value: stats.totalClicks,
      sub: `${formatDuration(stats.avgDuration)} avg / visitor`,
      icon: MousePointerClick,
      iconBg: 'linear-gradient(145deg, #f5f3ff, #ede9fe)',
      iconColor: '#7c3aed',
      target: 'analytics' as OverviewNavTarget,
    },
    {
      label: 'Contact Leads',
      value: leadStats.total,
      sub: `${leadStats.unread} unread • ${leadStats.replied} replied`,
      icon: Mail,
      iconBg: 'linear-gradient(145deg, #dcfce7, #bbf7d0)',
      iconColor: '#15803d',
      target: 'leads' as OverviewNavTarget,
    },
    {
      label: 'Avg. Time Spent',
      value: formatDuration(stats.avgDuration),
      sub: 'Across all tracked visitors',
      icon: Clock,
      iconBg: 'linear-gradient(145deg, #ecfeff, #cffafe)',
      iconColor: '#0e7490',
      target: 'analytics' as OverviewNavTarget,
    },
    {
      label: 'Portfolio Items',
      value: totalContentItems,
      sub: `${content.projects.length} projects • ${content.skills.length} skills`,
      icon: FolderGit2,
      iconBg: 'linear-gradient(145deg, #eef2ff, #e0e7ff)',
      iconColor: '#4f46e5',
      target: 'projects' as OverviewNavTarget,
    },
    {
      label: 'Blocked IPs',
      value: securityStats.blocked,
      sub: `${securityStats.failedPins} failed PIN events`,
      icon: securityStats.blocked > 0 ? ShieldAlert : ShieldCheck,
      iconBg:
        securityStats.blocked > 0
          ? 'linear-gradient(145deg, #fee2e2, #fecaca)'
          : 'linear-gradient(145deg, #dcfce7, #bbf7d0)',
      iconColor: securityStats.blocked > 0 ? '#dc2626' : '#16a34a',
      target: 'security' as OverviewNavTarget,
    },
    {
      label: 'Login Attempts',
      value: securityStats.attempts,
      sub: 'Recorded security events',
      icon: ShieldCheck,
      iconBg: 'linear-gradient(145deg, #fef3c7, #fde68a)',
      iconColor: '#b45309',
      target: 'security' as OverviewNavTarget,
    },
  ]

  const contentCards: {
    label: string
    count: number | string
    icon: React.ComponentType<{ size?: number }>
    color: string
    bg: string
    target: OverviewNavTarget
  }[] = [
    {
      label: 'Projects',
      count: content.projects.length,
      icon: FolderGit2,
      color: '#2563eb',
      bg: '#eff6ff',
      target: 'projects',
    },
    {
      label: 'Skills',
      count: content.skills.length,
      icon: Code2,
      color: '#7c3aed',
      bg: '#f5f3ff',
      target: 'skills',
    },
    {
      label: 'Certificates',
      count: content.certificates.length,
      icon: Award,
      color: '#d97706',
      bg: '#fffbeb',
      target: 'certificates',
    },
    {
      label: 'Experience',
      count: content.experience.length,
      icon: Briefcase,
      color: '#0891b2',
      bg: '#ecfeff',
      target: 'experience',
    },
    {
      label: 'Education',
      count: content.education.length,
      icon: GraduationCap,
      color: '#059669',
      bg: '#ecfdf5',
      target: 'education',
    },
    {
      label: 'Resume',
      count: 'Live',
      icon: FileText,
      color: '#475569',
      bg: '#f1f5f9',
      target: 'resume',
    },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="d-flex flex-column gap-4"
    >
      {/* Refresh bar */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="small fw-medium" style={{ color: '#64748b' }}>
          Live snapshot across Analytics, Contact Leads, Content CMS &amp; Security
        </div>
        <MotionButton onClick={() => void loadLiveFeeds()} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh KPIs
        </MotionButton>
      </div>

      {/* 1. ALL REAL KPI CARDS (8-card responsive grid) */}
      <div className="row g-3">
        {primaryKpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="col-sm-6 col-xl-3">
              <button
                type="button"
                onClick={() => onNavigate(kpi.target)}
                className="clay-card p-4 w-100 h-100 text-start border-0 d-flex align-items-start justify-content-between gap-3"
                style={{ cursor: 'pointer', transition: 'transform 0.18s ease' }}
              >
                <div className="min-w-0">
                  <div className="small fw-semibold mb-1" style={{ color: '#64748b' }}>
                    {kpi.label}
                  </div>
                  <div
                    className="fw-bold"
                    style={{ fontSize: '1.65rem', color: '#0f172a', lineHeight: 1.15 }}
                  >
                    {kpi.value}
                  </div>
                  <div className="small mt-1 text-truncate" style={{ color: '#94a3b8' }}>
                    {kpi.sub}
                  </div>
                </div>
                <div
                  className="d-flex align-items-center justify-content-center rounded-4 flex-shrink-0"
                  style={{
                    width: 44,
                    height: 44,
                    background: kpi.iconBg,
                    color: kpi.iconColor,
                    boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.85)',
                  }}
                >
                  <Icon size={20} />
                </div>
              </button>
            </div>
          )
        })}
      </div>

      {/* 2. ACTIVITY TREND + CONTENT BREAKDOWN */}
      <div className="row g-4">
        <div className="col-xl-8">
          <div className="clay-card p-4 h-100">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>
                  Activity Trend
                </h5>
                <span className="small" style={{ color: '#64748b' }}>
                  Combined daily page views &amp; button clicks
                </span>
              </div>
              <MotionButton onClick={() => onNavigate('analytics')}>
                Full Analytics <ArrowUpRight size={14} />
              </MotionButton>
            </div>
            <ActivityTrendChart pageViews={store.pageViews} clicks={store.clicks} />
          </div>
        </div>

        <div className="col-xl-4">
          <div className="clay-card p-4 h-100 d-flex flex-column">
            <div className="mb-3">
              <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>
                Portfolio Content
              </h5>
              <span className="small" style={{ color: '#64748b' }}>
                Click any section to manage
              </span>
            </div>
            <div className="d-flex flex-column gap-2 flex-grow-1 justify-content-between">
              {contentCards.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="border-0 w-100 d-flex align-items-center justify-content-between px-3 py-2.5 rounded-3"
                    style={{
                      background: 'rgba(248,250,252,0.92)',
                      boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.9)',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    <span className="d-inline-flex align-items-center gap-2.5 fw-semibold small" style={{ color: '#1e293b' }}>
                      <span
                        className="d-inline-flex align-items-center justify-content-center rounded-2"
                        style={{ width: 30, height: 30, background: item.bg, color: item.color }}
                      >
                        <Icon size={15} />
                      </span>
                      {item.label}
                    </span>
                    <span className="d-inline-flex align-items-center gap-1 fw-bold small" style={{ color: '#0f172a' }}>
                      {item.count}
                      <ArrowUpRight size={14} color="#94a3b8" />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. RECENT CONTACT LEADS + RECENT SECURITY LOGS */}
      <div className="row g-4">
        <div className="col-xl-6">
          <div className="clay-card p-4 h-100">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>
                  Recent Contact Leads
                </h5>
                <span className="small" style={{ color: '#64748b' }}>
                  Latest inquiries from portfolio contact form
                </span>
              </div>
              <MotionButton onClick={() => onNavigate('leads')}>
                View All <ArrowUpRight size={14} />
              </MotionButton>
            </div>

            {leads.length === 0 ? (
              <div className="text-center py-4 small" style={{ color: '#94a3b8' }}>
                <Inbox size={26} className="mb-2 d-block mx-auto" />
                No contact leads yet.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {leads.slice(0, 4).map((lead) => {
                  const badge = LEAD_BADGE[lead.status] || LEAD_BADGE.new
                  return (
                    <div
                      key={lead.id}
                      className="p-3 rounded-3"
                      style={{
                        background: 'rgba(248,250,252,0.9)',
                        border: '1px solid rgba(226,232,240,0.85)',
                      }}
                    >
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                        <span className="fw-bold small text-truncate" style={{ color: '#0f172a' }}>
                          {lead.name}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-pill fw-semibold flex-shrink-0"
                          style={{ fontSize: '0.68rem', background: badge.bg, color: badge.color }}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="small text-truncate mb-1" style={{ color: '#475569' }}>
                        {lead.message}
                      </div>
                      <div className="small" style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                        {lead.email} • {formatRelativeTime(lead.createdAt)}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="col-xl-6">
          <div className="clay-card p-4 h-100">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>
                  Recent Security Activity
                </h5>
                <span className="small" style={{ color: '#64748b' }}>
                  Latest PIN, OTP &amp; IP events
                </span>
              </div>
              <MotionButton onClick={() => onNavigate('security')}>
                View Security <ArrowUpRight size={14} />
              </MotionButton>
            </div>

            {attempts.length === 0 ? (
              <div className="text-center py-4 small" style={{ color: '#94a3b8' }}>
                <ShieldCheck size={26} className="mb-2 d-block mx-auto" />
                No security events recorded yet.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {attempts.slice(0, 4).map((ev) => {
                  const badge = SECURITY_BADGE[ev.action] || {
                    bg: '#f1f5f9',
                    color: '#475569',
                    label: ev.action,
                  }
                  return (
                    <div
                      key={ev.id}
                      className="p-3 rounded-3 d-flex align-items-center justify-content-between gap-2"
                      style={{
                        background: 'rgba(248,250,252,0.9)',
                        border: '1px solid rgba(226,232,240,0.85)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="d-flex align-items-center gap-2 mb-1">
                          <code className="small fw-semibold" style={{ color: '#0f172a' }}>
                            {formatDisplayIp(ev.ip)}
                          </code>
                          <span className="small text-truncate" style={{ color: '#64748b' }}>
                            {ev.os} / {ev.browser}
                          </span>
                        </div>
                        <div className="small" style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                          {ev.attemptedPin ? `PIN: ${ev.attemptedPin} • ` : ''}
                          {formatRelativeTime(ev.timestamp)}
                        </div>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-pill fw-semibold flex-shrink-0"
                        style={{ fontSize: '0.68rem', background: badge.bg, color: badge.color }}
                      >
                        {badge.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
