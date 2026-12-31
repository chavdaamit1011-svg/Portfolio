import React, { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Monitor,
  Smartphone,
  Tablet,
  Unlock,
  KeyRound,
} from 'lucide-react'
import MotionButton from './MotionButton'
import { formatRelativeTime } from '../utils/analytics'

interface BlockedIpRecord {
  ip: string
  reason: string
  wrongAttempts: number
  lastAttemptedPin: string
  os: string
  browser: string
  deviceType: string
  blockedAt: string
}

interface LoginAttemptRecord {
  id: string
  ip: string
  os: string
  browser: string
  deviceType: string
  action: string
  attemptedPin?: string
  note?: string
  timestamp: string
}

interface AdminSecurityManagerProps {
  onToast: (msg: string) => void
}

function DeviceIcon({ type }: { type: string }) {
  if (type === 'Mobile') return <Smartphone size={15} />
  if (type === 'Tablet') return <Tablet size={15} />
  return <Monitor size={15} />
}

const ACTION_BADGES: Record<string, { bg: string; color: string; label: string }> = {
  IP_BLOCKED: { bg: '#fee2e2', color: '#b91c1c', label: 'IP Blocked' },
  PIN_FAILED: { bg: '#fef3c7', color: '#b45309', label: 'Wrong PIN' },
  PIN_SUCCESS: { bg: '#eff6ff', color: '#1d4ed8', label: 'PIN Verified' },
  OTP_RESENT: { bg: '#f5f3ff', color: '#6d28d9', label: 'OTP Resent' },
  OTP_FAILED: { bg: '#ffedd5', color: '#c2410c', label: 'Wrong OTP' },
  OTP_SUCCESS: { bg: '#dcfce7', color: '#15803d', label: 'Login Success' },
  RATE_LIMITED: { bg: '#fee2e2', color: '#dc2626', label: 'Rate Limited' },
}

export default function AdminSecurityManager({ onToast }: AdminSecurityManagerProps) {
  const [blockedIps, setBlockedIps] = useState<BlockedIpRecord[]>([])
  const [attempts, setAttempts] = useState<LoginAttemptRecord[]>([])
  const [loading, setLoading] = useState(false)

  const loadLogs = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/security/logs', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed')
      const data = (await res.json()) as {
        blockedIps?: BlockedIpRecord[]
        attempts?: LoginAttemptRecord[]
      }
      setBlockedIps(Array.isArray(data.blockedIps) ? data.blockedIps : [])
      setAttempts(Array.isArray(data.attempts) ? data.attempts : [])
    } catch {
      onToast('Could not load security logs.')
    } finally {
      setLoading(false)
    }
  }, [onToast])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  const handleUnblock = async (ip: string) => {
    try {
      const res = await fetch('/api/security/unblock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip }),
      })
      if (!res.ok) throw new Error('Failed')
      setBlockedIps((prev) => prev.filter((item) => item.ip !== ip))
      onToast(`Unblocked IP: ${ip}`)
    } catch {
      onToast('Failed to unblock IP.')
    }
  }

  return (
    <motion.div
      key="security-tab"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="d-flex flex-column gap-4"
    >
      {/* Top Action Strip */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2">
          <ShieldCheck size={18} color="#2563eb" />
          <span className="fw-bold" style={{ color: '#0f172a', fontSize: '0.98rem' }}>
            Security Center
          </span>
          <span
            className="clay-badge"
            style={{
              background: blockedIps.length > 0 ? '#fee2e2' : '#dcfce7',
              color: blockedIps.length > 0 ? '#b91c1c' : '#15803d',
            }}
          >
            {blockedIps.length} Blocked IP{blockedIps.length === 1 ? '' : 's'}
          </span>
        </div>
        <MotionButton onClick={() => void loadLogs()} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
        </MotionButton>
      </div>

      {/* Blocked IPs Card */}
      <div className="clay-card p-4">
        <div className="d-flex align-items-center gap-2 mb-3">
          <ShieldAlert size={19} color="#dc2626" />
          <h5 className="fw-bold mb-0" style={{ color: '#0f172a' }}>Blocked IP Addresses</h5>
        </div>

        <div className="admin-scroll">
          <table className="admin-table w-100 mb-0">
            <thead>
              <tr>
                <th>IP Address</th>
                <th>Device / OS</th>
                <th>Last Wrong PIN</th>
                <th>Reason</th>
                <th>Blocked</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {blockedIps.length > 0 ? (
                blockedIps.map((b) => (
                  <tr key={b.ip}>
                    <td>
                      <code className="fw-bold small" style={{ color: '#dc2626' }}>
                        {b.ip === '::1' || b.ip === '127.0.0.1' ? '127.0.0.1 (Local)' : b.ip}
                      </code>
                    </td>
                    <td>
                      <span className="d-inline-flex align-items-center gap-2 small fw-medium">
                        <DeviceIcon type={b.deviceType} /> {b.os} • {b.browser}
                      </span>
                    </td>
                    <td>
                      <span className="clay-badge" style={{ background: '#fee2e2', color: '#991b1b' }}>
                        <KeyRound size={12} /> {b.lastAttemptedPin || '—'}
                      </span>
                    </td>
                    <td className="small" style={{ color: '#475569' }}>{b.reason}</td>
                    <td className="small" style={{ color: '#64748b' }}>
                      {formatRelativeTime(b.blockedAt)}
                    </td>
                    <td className="text-end">
                      <MotionButton
                        variant="primary"
                        className="py-1 px-3"
                        onClick={() => void handleUnblock(b.ip)}
                      >
                        <Unlock size={13} /> Unblock
                      </MotionButton>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-4 small" style={{ color: '#94a3b8' }}>
                    No blocked IP addresses right now.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Login Attempts & Wrong PIN History */}
      <div className="clay-card p-4">
        <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Login Attempts &amp; Wrong PIN Log</h5>
        <p className="small mb-3" style={{ color: '#64748b' }}>
          Tracks every PIN, OTP, resend &amp; rate-limit event with IP, OS, browser, and attempted wrong PIN.
        </p>

        <div className="admin-scroll" style={{ maxHeight: 420 }}>
          <table className="admin-table w-100 mb-0">
            <thead>
              <tr>
                <th>Status</th>
                <th>IP Address</th>
                <th>Device / OS</th>
                <th>Wrong PIN Entered</th>
                <th>Details</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {attempts.length > 0 ? (
                attempts.map((a) => {
                  const badge = ACTION_BADGES[a.action] || { bg: '#eff6ff', color: '#1d4ed8', label: a.action }
                  return (
                    <tr key={a.id}>
                      <td>
                        <span className="clay-badge" style={{ background: badge.bg, color: badge.color }}>
                          {badge.label}
                        </span>
                      </td>
                      <td>
                        <code className="small fw-semibold" style={{ color: '#0f172a' }}>
                          {a.ip === '::1' ? '127.0.0.1 (Local)' : a.ip === '127.0.0.1' ? '127.0.0.1 (Local)' : a.ip}
                        </code>
                      </td>
                      <td>
                        <span className="d-inline-flex align-items-center gap-2 small" style={{ color: '#475569' }}>
                          <DeviceIcon type={a.deviceType} /> {a.os} • {a.browser}
                        </span>
                      </td>
                      <td>
                        {a.attemptedPin ? (
                          <code className="fw-bold small" style={{ color: '#b91c1c' }}>{a.attemptedPin}</code>
                        ) : (
                          <span className="small" style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td className="small" style={{ color: '#64748b' }}>{a.note || '—'}</td>
                      <td className="small" style={{ color: '#64748b' }}>{formatRelativeTime(a.timestamp)}</td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-4 small" style={{ color: '#94a3b8' }}>
                    No login attempts recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  )
}
