import React, { useEffect, useState, useCallback, useMemo } from 'react'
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
  LogOut,
  Ban,
  Laptop,
  Wifi,
} from 'lucide-react'
import MotionButton from './MotionButton'
import type { ConfirmModalState } from './ConfirmModal'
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

interface BlockedDeviceRecord {
  deviceId: string
  os: string
  browser: string
  deviceType: string
  lastIp: string
  reason: string
  blockedAt: string
}

interface AdminSessionRecord {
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

interface LoginAttemptRecord {
  id: string
  ip: string
  deviceId?: string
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
  onConfirm: (cfg: Omit<ConfirmModalState, 'open'>) => void
  currentSessionId?: string
  currentDeviceId?: string
}

function formatDisplayIp(ip?: string): string {
  if (!ip) return 'Unknown'
  const clean = ip.trim().replace(/^::ffff:/, '')
  if (clean === '::1' || clean === '127.0.0.1') return '127.0.0.1 (Local)'
  return clean
}

function DeviceIcon({ type, size = 15 }: { type: string; size?: number }) {
  if (type === 'Mobile') return <Smartphone size={size} />
  if (type === 'Tablet') return <Tablet size={size} />
  return <Monitor size={size} />
}

const ACTION_BADGES: Record<string, { bg: string; color: string; label: string }> = {
  IP_BLOCKED: { bg: '#fee2e2', color: '#b91c1c', label: 'IP Blocked' },
  PIN_FAILED: { bg: '#fef3c7', color: '#b45309', label: 'Wrong PIN' },
  PIN_SUCCESS: { bg: '#eff6ff', color: '#1d4ed8', label: 'PIN Verified' },
  OTP_RESENT: { bg: '#f5f3ff', color: '#6d28d9', label: 'OTP Resent' },
  OTP_FAILED: { bg: '#ffedd5', color: '#c2410c', label: 'Wrong OTP' },
  OTP_SUCCESS: { bg: '#dcfce7', color: '#15803d', label: 'Login OK' },
  RATE_LIMITED: { bg: '#fee2e2', color: '#dc2626', label: 'Rate Limited' },
}

export default function AdminSecurityManager({
  onToast,
  onConfirm,
  currentSessionId = '',
  currentDeviceId = '',
}: AdminSecurityManagerProps) {
  const [blockedIps, setBlockedIps] = useState<BlockedIpRecord[]>([])
  const [blockedDevices, setBlockedDevices] = useState<BlockedDeviceRecord[]>([])
  const [activeSessions, setActiveSessions] = useState<AdminSessionRecord[]>([])
  const [attempts, setAttempts] = useState<LoginAttemptRecord[]>([])
  const [showRawLogs, setShowRawLogs] = useState(false)
  const [loading, setLoading] = useState(false)

  const loadLogs = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/security/logs', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed')
      const data = (await res.json()) as {
        blockedIps?: BlockedIpRecord[]
        blockedDevices?: BlockedDeviceRecord[]
        activeSessions?: AdminSessionRecord[]
        attempts?: LoginAttemptRecord[]
      }
      setBlockedIps(Array.isArray(data.blockedIps) ? data.blockedIps : [])
      setBlockedDevices(Array.isArray(data.blockedDevices) ? data.blockedDevices : [])
      setActiveSessions(Array.isArray(data.activeSessions) ? data.activeSessions : [])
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

  const handleUnblockIp = async (ip: string) => {
    try {
      const res = await fetch('/api/security/unblock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip }),
      })
      if (!res.ok) throw new Error('Failed')
      setBlockedIps((prev) => prev.filter((item) => item.ip !== ip))
      onToast(`Unblocked IP: ${formatDisplayIp(ip)}`)
    } catch {
      onToast('Failed to unblock IP.')
    }
  }

  const handleSessionAction = async (
    action: 'revoke' | 'block_device' | 'unblock_device',
    payload: { sessionId?: string; deviceId?: string }
  ) => {
    try {
      const res = await fetch('/api/security/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      })
      if (!res.ok) throw new Error('Failed')

      if (action === 'revoke') {
        setActiveSessions((prev) => prev.filter((s) => s.sessionId !== payload.sessionId))
        onToast('Device signed out. It will auto-logout automatically.')
      } else if (action === 'block_device') {
        setActiveSessions((prev) => prev.filter((s) => s.deviceId !== payload.deviceId))
        onToast('Device blocked & signed out.')
        void loadLogs()
      } else if (action === 'unblock_device') {
        setBlockedDevices((prev) => prev.filter((d) => d.deviceId !== payload.deviceId))
        onToast('Device unblocked.')
      }
    } catch {
      onToast('Failed to update device session.')
    }
  }

  // Deduplicate redundant PIN_SUCCESS noise by default so 1 login = 1 clean event
  const visibleAttempts = useMemo(() => {
    if (showRawLogs) return attempts
    return attempts.filter((a) => a.action !== 'PIN_SUCCESS')
  }, [attempts, showRawLogs])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="d-flex flex-column gap-4"
    >
      {/* Top Stats */}
      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <div className="clay-card p-3 p-md-4 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="small fw-semibold mb-1" style={{ color: '#64748b' }}>Active Devices</div>
              <div className="fw-bold fs-2" style={{ color: '#2563eb' }}>{activeSessions.length}</div>
            </div>
            <div className="clay-icon" style={{ width: 44, height: 44, background: '#eff6ff', color: '#2563eb' }}>
              <Laptop size={21} />
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-xl-3">
          <div className="clay-card p-3 p-md-4 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="small fw-semibold mb-1" style={{ color: '#64748b' }}>Blocked Devices</div>
              <div className="fw-bold fs-2" style={{ color: blockedDevices.length > 0 ? '#dc2626' : '#0f172a' }}>
                {blockedDevices.length}
              </div>
            </div>
            <div
              className="clay-icon"
              style={{
                width: 44,
                height: 44,
                background: blockedDevices.length > 0 ? '#fee2e2' : '#f1f5f9',
                color: blockedDevices.length > 0 ? '#dc2626' : '#64748b',
              }}
            >
              <Ban size={20} />
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-xl-3">
          <div className="clay-card p-3 p-md-4 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="small fw-semibold mb-1" style={{ color: '#64748b' }}>Blocked IPs</div>
              <div className="fw-bold fs-2" style={{ color: blockedIps.length > 0 ? '#dc2626' : '#0f172a' }}>
                {blockedIps.length}
              </div>
            </div>
            <div
              className="clay-icon"
              style={{
                width: 44,
                height: 44,
                background: blockedIps.length > 0 ? '#fee2e2' : '#dcfce7',
                color: blockedIps.length > 0 ? '#dc2626' : '#16a34a',
              }}
            >
              <ShieldAlert size={21} />
            </div>
          </div>
        </div>
        <div className="col-sm-6 col-xl-3">
          <div className="clay-card p-3 p-md-4 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="small fw-semibold mb-1" style={{ color: '#64748b' }}>Security Events</div>
              <div className="fw-bold fs-2" style={{ color: '#0f172a' }}>{visibleAttempts.length}</div>
            </div>
            <MotionButton onClick={() => void loadLogs()}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
            </MotionButton>
          </div>
        </div>
      </div>

      {/* 1. GMAIL-STYLE ACTIVE DEVICES & SESSIONS */}
      <div className="clay-card p-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>
              Your Devices (Where you&apos;re signed in)
            </h5>
            <p className="small mb-0" style={{ color: '#64748b' }}>
              Same device on a new Wi-Fi updates its saved IP history instead of creating a duplicate login.
              Removing or blocking another device signs it out automatically.
            </p>
          </div>
        </div>

        <div className="d-flex flex-column gap-3">
          {activeSessions.length > 0 ? (
            activeSessions.map((s) => {
              const isCurrent =
                (currentSessionId && s.sessionId === currentSessionId) ||
                (currentDeviceId && s.deviceId === currentDeviceId)
              const history = Array.isArray(s.ipHistory) && s.ipHistory.length > 0 ? s.ipHistory : [s.currentIp]

              return (
                <div
                  key={s.sessionId}
                  className="p-3 p-md-4 rounded-4 d-flex flex-wrap align-items-center justify-content-between gap-3"
                  style={{
                    background: isCurrent ? 'rgba(239,246,255,0.75)' : 'rgba(248,250,252,0.92)',
                    border: isCurrent
                      ? '1px solid rgba(59,130,246,0.35)'
                      : '1px solid rgba(226,232,240,0.9)',
                  }}
                >
                  <div className="d-flex align-items-start gap-3">
                    <div
                      className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                      style={{
                        width: 44,
                        height: 44,
                        background: isCurrent ? '#dbeafe' : '#e2e8f0',
                        color: isCurrent ? '#1d4ed8' : '#334155',
                      }}
                    >
                      <DeviceIcon type={s.deviceType} size={20} />
                    </div>
                    <div>
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                        <span className="fw-bold" style={{ color: '#0f172a' }}>
                          {s.os} • {s.browser} ({s.deviceType})
                        </span>
                        {isCurrent && (
                          <span
                            className="px-2.5 py-0.5 rounded-pill fw-semibold"
                            style={{ fontSize: '0.7rem', background: '#2563eb', color: '#ffffff' }}
                          >
                            This device
                          </span>
                        )}
                      </div>
                      <div className="small mb-2" style={{ color: '#64748b' }}>
                        Last active: <strong>{formatRelativeTime(s.lastActiveAt)}</strong> • Signed in:{' '}
                        {formatRelativeTime(s.createdAt)}
                      </div>
                      {/* Saved IP History (handles Wi-Fi changes cleanly on same device) */}
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <span
                          className="d-inline-flex align-items-center gap-1 small fw-semibold"
                          style={{ color: '#475569', fontSize: '0.74rem' }}
                        >
                          <Wifi size={12} /> Saved IPs ({history.length}):
                        </span>
                        {history.map((ipVal) => (
                          <code
                            key={ipVal}
                            className="px-2 py-0.5 rounded-2"
                            style={{
                              fontSize: '0.72rem',
                              background: '#ffffff',
                              border: '1px solid rgba(203,213,225,0.8)',
                              color: ipVal === s.currentIp ? '#0f172a' : '#64748b',
                            }}
                          >
                            {formatDisplayIp(ipVal)}
                            {ipVal === s.currentIp ? ' (current)' : ''}
                          </code>
                        ))}
                      </div>
                    </div>
                  </div>

                  {!isCurrent && (
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <MotionButton
                        onClick={() =>
                          onConfirm({
                            title: 'Remove this device?',
                            message: `${s.os} • ${s.browser} (${formatDisplayIp(s.currentIp)}) will be signed out automatically.`,
                            confirmLabel: 'Remove & Sign Out',
                            tone: 'warning',
                            icon: 'logout',
                            onConfirm: () =>
                              void handleSessionAction('revoke', { sessionId: s.sessionId }),
                          })
                        }
                      >
                        <LogOut size={14} /> Remove
                      </MotionButton>
                      <MotionButton
                        variant="danger"
                        onClick={() =>
                          onConfirm({
                            title: 'Block this device permanently?',
                            message: `${s.os} • ${s.browser} (${formatDisplayIp(s.currentIp)}) will be auto-logged out and blocked from signing in even on a different Wi-Fi/IP.`,
                            confirmLabel: 'Block Device',
                            tone: 'danger',
                            icon: 'block',
                            onConfirm: () =>
                              void handleSessionAction('block_device', { deviceId: s.deviceId }),
                          })
                        }
                      >
                        <Ban size={14} /> Block Device
                      </MotionButton>
                    </div>
                  )}
                </div>
              )
            })
          ) : (
            <div className="text-center py-4 small" style={{ color: '#94a3b8' }}>
              <ShieldCheck size={28} className="mb-2 d-block mx-auto" />
              No active sessions tracked yet. Sign out and sign back in once to register this device.
            </div>
          )}
        </div>
      </div>

      {/* 2. BLOCKED DEVICES */}
      {blockedDevices.length > 0 && (
        <div className="clay-card p-4">
          <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Blocked Devices</h5>
          <p className="small mb-3" style={{ color: '#64748b' }}>
            These devices are permanently blocked from logging in, even if they switch Wi-Fi or IP.
          </p>
          <div className="admin-scroll" style={{ maxHeight: 260 }}>
            <table className="admin-table w-100 mb-0">
              <thead>
                <tr>
                  <th>Device / OS</th>
                  <th>Last IP</th>
                  <th>Blocked</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {blockedDevices.map((d) => (
                  <tr key={d.deviceId}>
                    <td>
                      <span className="d-inline-flex align-items-center gap-2 small fw-semibold">
                        <DeviceIcon type={d.deviceType} /> {d.os} • {d.browser}
                      </span>
                    </td>
                    <td>
                      <code className="small">{formatDisplayIp(d.lastIp)}</code>
                    </td>
                    <td className="small" style={{ color: '#64748b' }}>
                      {formatRelativeTime(d.blockedAt)}
                    </td>
                    <td className="text-end">
                      <MotionButton
                        variant="primary"
                        className="py-1 px-3"
                        onClick={() =>
                          onConfirm({
                            title: 'Unblock this device?',
                            message: `${d.os} • ${d.browser} will be allowed to log in again with PIN & OTP.`,
                            confirmLabel: 'Unblock',
                            tone: 'primary',
                            icon: 'alert',
                            onConfirm: () =>
                              void handleSessionAction('unblock_device', { deviceId: d.deviceId }),
                          })
                        }
                      >
                        <Unlock size={13} /> Unblock
                      </MotionButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. BLOCKED IPS */}
      <div className="clay-card p-4">
        <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Blocked IP Addresses</h5>
        <p className="small mb-3" style={{ color: '#64748b' }}>
          IPs automatically blocked after 3 consecutive wrong PIN attempts.
        </p>

        <div className="admin-scroll" style={{ maxHeight: 280 }}>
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
                        {formatDisplayIp(b.ip)}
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
                        onClick={() =>
                          onConfirm({
                            title: 'Unblock this IP address?',
                            message: `${formatDisplayIp(b.ip)} will be allowed to attempt Admin login again.`,
                            confirmLabel: 'Unblock IP',
                            tone: 'primary',
                            icon: 'alert',
                            onConfirm: () => void handleUnblockIp(b.ip),
                          })
                        }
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

      {/* 4. LOGIN ATTEMPTS & WRONG PIN HISTORY (Deduplicated by default) */}
      <div className="clay-card p-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <h5 className="fw-bold mb-1" style={{ color: '#0f172a' }}>Login Attempts &amp; Wrong PIN Log</h5>
            <p className="small mb-0" style={{ color: '#64748b' }}>
              Shows clean login, wrong PIN, OTP &amp; block events without duplicate &quot;PIN Verified&quot; clutter.
            </p>
          </div>
          <label className="d-inline-flex align-items-center gap-2 small fw-medium" style={{ color: '#475569', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showRawLogs}
              onChange={(e) => setShowRawLogs(e.target.checked)}
            />
            Show raw PIN events
          </label>
        </div>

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
              {visibleAttempts.length > 0 ? (
                visibleAttempts.map((a) => {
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
                          {formatDisplayIp(a.ip)}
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
