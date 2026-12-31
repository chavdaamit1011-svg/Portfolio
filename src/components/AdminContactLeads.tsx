import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Mail,
  MailOpen,
  CheckCheck,
  RefreshCw,
  Search,
  Trash2,
  Copy,
  Check,
  Monitor,
  Smartphone,
  Tablet,
  Reply,
  Inbox,
} from 'lucide-react'
import MotionButton from './MotionButton'
import type { ConfirmModalState } from './ConfirmModal'
import { formatRelativeTime } from '../utils/analytics'

export type LeadStatus = 'new' | 'read' | 'replied'

export interface ContactLeadRecord {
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

interface AdminContactLeadsProps {
  onToast: (msg: string) => void
  onConfirm: (cfg: Omit<ConfirmModalState, 'open'>) => void
}

function formatDisplayIp(ip?: string): string {
  if (!ip) return 'Unknown'
  const clean = ip.trim().replace(/^::ffff:/, '')
  if (clean === '::1' || clean === '127.0.0.1') return '127.0.0.1 (Local)'
  return clean
}

function DeviceIcon({ type }: { type: string }) {
  if (type === 'Mobile') return <Smartphone size={14} />
  if (type === 'Tablet') return <Tablet size={14} />
  return <Monitor size={14} />
}

const STATUS_BADGES: Record<LeadStatus, { bg: string; color: string; label: string }> = {
  new: { bg: '#dbeafe', color: '#1d4ed8', label: 'New' },
  read: { bg: '#f1f5f9', color: '#475569', label: 'Read' },
  replied: { bg: '#dcfce7', color: '#15803d', label: 'Replied' },
}

export default function AdminContactLeads({ onToast, onConfirm }: AdminContactLeadsProps) {
  const [leads, setLeads] = useState<ContactLeadRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const loadLeads = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/contact', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed')
      const data = (await res.json()) as { leads?: ContactLeadRecord[] }
      setLeads(Array.isArray(data.leads) ? data.leads : [])
    } catch {
      onToast('Could not load contact leads.')
    } finally {
      setLoading(false)
    }
  }, [onToast])

  useEffect(() => {
    void loadLeads()
  }, [loadLeads])

  const updateStatus = async (id: string, status: LeadStatus) => {
    try {
      const res = await fetch('/api/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      })
      if (!res.ok) throw new Error('Failed')
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)))
      onToast(`Lead marked as ${STATUS_BADGES[status].label}`)
    } catch {
      onToast('Failed to update lead status.')
    }
  }

  const deleteLead = async (id: string) => {
    try {
      const res = await fetch(`/api/contact?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) throw new Error('Failed')
      setLeads((prev) => prev.filter((l) => l.id !== id))
      onToast('Contact lead deleted.')
    } catch {
      onToast('Failed to delete contact lead.')
    }
  }

  const copyEmail = (id: string, email: string) => {
    void navigator.clipboard.writeText(email)
    setCopiedId(id)
    onToast('Email copied to clipboard')
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600)
  }

  const stats = useMemo(() => {
    const total = leads.length
    const unread = leads.filter((l) => l.status === 'new').length
    const replied = leads.filter((l) => l.status === 'replied').length
    return { total, unread, replied }
  }, [leads])

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase()
    return leads.filter((lead) => {
      if (statusFilter !== 'all' && lead.status !== statusFilter) return false
      if (!q) return true
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.message.toLowerCase().includes(q) ||
        (lead.ip || '').toLowerCase().includes(q)
      )
    })
  }, [leads, search, statusFilter])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="d-flex flex-column gap-4"
    >
      {/* KPI CARDS */}
      <div className="row g-3">
        {[
          {
            label: 'Total Leads',
            value: stats.total,
            sub: 'Messages from Contact page',
            icon: Inbox,
            iconBg: 'linear-gradient(145deg, #eff6ff, #dbeafe)',
            iconColor: '#2563eb',
          },
          {
            label: 'New / Unread',
            value: stats.unread,
            sub: 'Awaiting your review',
            icon: Mail,
            iconBg: 'linear-gradient(145deg, #fef3c7, #fde68a)',
            iconColor: '#b45309',
          },
          {
            label: 'Replied',
            value: stats.replied,
            sub: 'Follow-up completed',
            icon: CheckCheck,
            iconBg: 'linear-gradient(145deg, #dcfce7, #bbf7d0)',
            iconColor: '#15803d',
          },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="col-md-4">
              <div className="clay-card p-4 h-100 d-flex align-items-center justify-content-between gap-3">
                <div>
                  <div className="small fw-semibold mb-1" style={{ color: '#64748b' }}>
                    {card.label}
                  </div>
                  <div className="fw-bold" style={{ fontSize: '1.8rem', color: '#0f172a', lineHeight: 1.1 }}>
                    {card.value}
                  </div>
                  <div className="small mt-1" style={{ color: '#94a3b8' }}>
                    {card.sub}
                  </div>
                </div>
                <div
                  className="d-flex align-items-center justify-content-center rounded-4 flex-shrink-0"
                  style={{
                    width: 48,
                    height: 48,
                    background: card.iconBg,
                    color: card.iconColor,
                    boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.8)',
                  }}
                >
                  <Icon size={22} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* FILTER BAR */}
      <div className="clay-card p-3 p-md-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          {(['all', 'new', 'read', 'replied'] as const).map((st) => {
            const active = statusFilter === st
            const label = st === 'all' ? 'All' : STATUS_BADGES[st].label
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`clay-pill border-0 px-3 py-1.5 small fw-semibold ${active ? 'active' : ''}`}
                style={{
                  borderRadius: 999,
                  background: active
                    ? 'linear-gradient(145deg, #2563eb, #1d4ed8)'
                    : 'rgba(241,245,249,0.9)',
                  color: active ? '#ffffff' : '#475569',
                  boxShadow: active
                    ? '0 8px 18px -6px rgba(37,99,235,0.45)'
                    : 'inset 0 1px 2px rgba(255,255,255,0.9)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="position-relative" style={{ minWidth: 220 }}>
            <Search
              size={14}
              color="#94a3b8"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email or message..."
              className="clay-input w-100 py-2 ps-5 pe-3 small"
            />
          </div>
          <MotionButton onClick={() => void loadLeads()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
          </MotionButton>
        </div>
      </div>

      {/* LEADS LIST */}
      <div className="d-flex flex-column gap-3">
        {loading && leads.length === 0 ? (
          <div className="clay-card p-5 text-center small" style={{ color: '#64748b' }}>
            Loading contact leads...
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="clay-card p-5 text-center">
            <Inbox size={32} color="#94a3b8" className="mb-2" />
            <div className="fw-semibold" style={{ color: '#334155' }}>
              No contact leads found
            </div>
            <div className="small mt-1" style={{ color: '#94a3b8' }}>
              When someone submits the Contact form on your portfolio, their message will appear here.
            </div>
          </div>
        ) : (
          filteredLeads.map((lead) => {
            const badge = STATUS_BADGES[lead.status] || STATUS_BADGES.new
            const replySubject = encodeURIComponent(`Re: Your inquiry on chavdaamit.in`)
            const replyBody = encodeURIComponent(`Hi ${lead.name},\n\nThank you for reaching out!\n\n`)
            return (
              <div
                key={lead.id}
                className="clay-card p-4"
                style={{
                  borderLeft: lead.status === 'new' ? '4px solid #2563eb' : '4px solid transparent',
                }}
              >
                <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-2">
                  <div>
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                      <span className="fw-bold fs-6" style={{ color: '#0f172a' }}>
                        {lead.name}
                      </span>
                      <span
                        className="px-2.5 py-0.5 rounded-pill fw-semibold"
                        style={{
                          fontSize: '0.72rem',
                          background: badge.bg,
                          color: badge.color,
                        }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="d-flex flex-wrap align-items-center gap-2 small" style={{ color: '#64748b' }}>
                      <a
                        href={`mailto:${lead.email}`}
                        className="text-decoration-none fw-medium"
                        style={{ color: '#2563eb' }}
                      >
                        {lead.email}
                      </a>
                      <button
                        type="button"
                        onClick={() => copyEmail(lead.id, lead.email)}
                        className="border-0 bg-transparent p-0 d-inline-flex align-items-center"
                        style={{ color: '#64748b', cursor: 'pointer' }}
                        title="Copy email"
                      >
                        {copiedId === lead.id ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                      </button>
                      <span>•</span>
                      <span>{formatRelativeTime(lead.createdAt)}</span>
                      <span>•</span>
                      <span className="d-inline-flex align-items-center gap-1">
                        <DeviceIcon type={lead.deviceType} />
                        {lead.os} / {lead.browser}
                      </span>
                      {lead.ip && (
                        <>
                          <span>•</span>
                          <code className="small" style={{ color: '#475569' }}>
                            {formatDisplayIp(lead.ip)}
                          </code>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <a
                      href={`mailto:${lead.email}?subject=${replySubject}&body=${replyBody}`}
                      onClick={() => {
                        if (lead.status !== 'replied') void updateStatus(lead.id, 'replied')
                      }}
                      className="text-decoration-none"
                    >
                      <MotionButton variant="primary">
                        <Reply size={14} /> Reply
                      </MotionButton>
                    </a>
                    {lead.status === 'new' && (
                      <MotionButton onClick={() => void updateStatus(lead.id, 'read')}>
                        <MailOpen size={14} /> Mark Read
                      </MotionButton>
                    )}
                    {lead.status !== 'replied' && (
                      <MotionButton onClick={() => void updateStatus(lead.id, 'replied')}>
                        <CheckCheck size={14} /> Replied
                      </MotionButton>
                    )}
                    <MotionButton
                      variant="danger"
                      onClick={() =>
                        onConfirm({
                          title: 'Delete contact lead?',
                          message: `Message from "${lead.name}" will be permanently removed from MongoDB.`,
                          confirmLabel: 'Delete',
                          tone: 'danger',
                          icon: 'trash',
                          onConfirm: () => void deleteLead(lead.id),
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </MotionButton>
                  </div>
                </div>

                <div
                  className="p-3 rounded-3 mt-2"
                  style={{
                    background: 'rgba(248,250,252,0.9)',
                    border: '1px solid rgba(226,232,240,0.9)',
                    color: '#1e293b',
                    fontSize: '0.9rem',
                    lineHeight: 1.55,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {lead.message}
                </div>
              </div>
            )
          })
        )}
      </div>
    </motion.div>
  )
}
