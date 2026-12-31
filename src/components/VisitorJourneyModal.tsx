import React, { useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Monitor,
  Smartphone,
  Tablet,
  Clock,
  MousePointerClick,
  ArrowRight,
  Globe,
  Compass,
  Calendar,
  Copy,
  Check,
  Navigation,
} from 'lucide-react'
import {
  formatDuration,
  formatRelativeTime,
  type VisitorRecord,
  type PageViewRecord,
  type ClickRecord,
} from '../utils/analytics'
import MotionButton from './MotionButton'

interface VisitorJourneyModalProps {
  visitor: VisitorRecord | null
  pageViews: PageViewRecord[]
  clicks: ClickRecord[]
  onClose: () => void
  onCopy: (text: string, id: string) => void
  copiedId: string | null
}

function DeviceIcon({ type }: { type: 'Desktop' | 'Mobile' | 'Tablet' }) {
  if (type === 'Mobile') return <Smartphone size={18} />
  if (type === 'Tablet') return <Tablet size={18} />
  return <Monitor size={18} />
}

interface JourneyStep {
  id: string
  pagePath: string
  pageTitle: string
  enteredAt: string
  durationSec: number
  nextPagePath?: string
  clicksOnPage: ClickRecord[]
}

export default function VisitorJourneyModal({
  visitor,
  pageViews,
  clicks,
  onClose,
  onCopy,
  copiedId,
}: VisitorJourneyModalProps) {
  const { journeySteps, pageSummary } = useMemo(() => {
    if (!visitor) return { journeySteps: [] as JourneyStep[], pageSummary: [] as { path: string; title: string; totalSec: number; visits: number }[] }

    const vPages = pageViews
      .filter((p) => p.deviceId === visitor.deviceId)
      .sort((a, b) => new Date(a.enteredAt).getTime() - new Date(b.enteredAt).getTime())

    const vClicks = clicks
      .filter((c) => c.deviceId === visitor.deviceId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

    // Assign each click to the page view window it belongs to
    const steps: JourneyStep[] = vPages.map((pv, index) => {
      const startMs = new Date(pv.enteredAt).getTime()
      const nextPv = vPages[index + 1]
      const endMs = nextPv
        ? new Date(nextPv.enteredAt).getTime()
        : pv.leftAt
        ? new Date(pv.leftAt).getTime() + 5000
        : Date.now() + 5000

      const matchedClicks = vClicks.filter((clk) => {
        const t = new Date(clk.timestamp).getTime()
        return t >= startMs - 2000 && t <= endMs && clk.path === pv.path
      })

      return {
        id: pv.id,
        pagePath: pv.path,
        pageTitle: pv.pageTitle || pv.path,
        enteredAt: pv.enteredAt,
        durationSec: pv.durationSec || 0,
        nextPagePath: nextPv?.path,
        clicksOnPage: matchedClicks,
      }
    })

    // Per-page cumulative duration summary
    const map = new Map<string, { path: string; title: string; totalSec: number; visits: number }>()
    for (const pv of vPages) {
      const existing = map.get(pv.path) || {
        path: pv.path,
        title: pv.pageTitle || pv.path,
        totalSec: 0,
        visits: 0,
      }
      existing.totalSec += pv.durationSec || 0
      existing.visits += 1
      map.set(pv.path, existing)
    }

    const summary = Array.from(map.values()).sort((a, b) => b.totalSec - a.totalSec)
    return { journeySteps: steps, pageSummary: summary }
  }, [visitor, pageViews, clicks])

  return (
    <AnimatePresence>
      {visitor && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-end"
          style={{ zIndex: 1090 }}
        >
          {/* Blurred backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.22)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
            }}
          />

          {/* Slide-over White Glass/Clay Journey Panel */}
          <motion.aside
            initial={{ x: '100%', opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="position-relative h-100 d-flex flex-column admin-scroll"
            style={{
              width: '100%',
              maxWidth: 620,
              background: 'linear-gradient(160deg, rgba(255,255,255,0.96) 0%, rgba(241,245,251,0.96) 100%)',
              backdropFilter: 'blur(24px)',
              borderLeft: '1px solid rgba(255,255,255,0.95)',
              boxShadow: '-24px 0 60px -20px rgba(15, 23, 42, 0.18)',
              padding: '24px',
              overflowY: 'auto',
            }}
          >
            {/* Header */}
            <div className="d-flex align-items-start justify-content-between gap-3 mb-4">
              <div className="d-flex align-items-center gap-3">
                <div
                  className="clay-icon"
                  style={{
                    width: 48,
                    height: 48,
                    background: 'linear-gradient(145deg, #eff6ff, #dbeafe)',
                    color: '#2563eb',
                  }}
                >
                  <DeviceIcon type={visitor.deviceType} />
                </div>
                <div>
                  <h4 className="fw-bold mb-1" style={{ color: '#0f172a', fontSize: '1.2rem' }}>
                    User Journey
                  </h4>
                  <div className="d-flex align-items-center gap-2">
                    <code className="small fw-semibold" style={{ color: '#1d4ed8' }}>
                      {visitor.deviceId}
                    </code>
                    <button
                      type="button"
                      onClick={() => onCopy(visitor.deviceId, `modal_${visitor.deviceId}`)}
                      className="border-0 bg-transparent p-0"
                      style={{ color: '#64748b', cursor: 'pointer' }}
                      title="Copy Device ID"
                    >
                      {copiedId === `modal_${visitor.deviceId}` ? (
                        <Check size={14} color="#16a34a" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <MotionButton onClick={onClose} className="px-3 py-2" aria-label="Close">
                <X size={17} />
              </MotionButton>
            </div>

            {/* Quick Stats Strip */}
            <div className="row g-2 mb-4">
              {[
                { label: 'Total Time', value: formatDuration(visitor.totalDurationSec), color: '#0284c7' },
                { label: 'Visits', value: visitor.totalVisits, color: '#2563eb' },
                { label: 'Clicks', value: visitor.totalClicks, color: '#7c3aed' },
                { label: 'Last Seen', value: formatRelativeTime(visitor.lastSeen), color: '#0f172a' },
              ].map((stat) => (
                <div key={stat.label} className="col-6 col-sm-3">
                  <div
                    className="p-2 px-3 h-100"
                    style={{
                      borderRadius: 18,
                      background: '#ffffff',
                      border: '1px solid rgba(255,255,255,0.9)',
                      boxShadow: '0 8px 18px -10px rgba(15,23,42,0.08)',
                    }}
                  >
                    <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>{stat.label}</div>
                    <div className="fw-bold" style={{ fontSize: '0.98rem', color: stat.color }}>
                      {stat.value}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Device Details */}
            <div className="clay-card p-3 mb-4">
              <div className="d-flex flex-wrap gap-3 small" style={{ color: '#475569' }}>
                <span className="d-inline-flex align-items-center gap-1">
                  <Compass size={14} color="#2563eb" /> {visitor.browser} • {visitor.os} ({visitor.screen})
                </span>
                <span className="d-inline-flex align-items-center gap-1">
                  <Globe size={14} color="#2563eb" /> Source: <strong style={{ color: '#0f172a' }}>{visitor.referrer}</strong>
                </span>
                <span className="d-inline-flex align-items-center gap-1">
                  <Calendar size={14} color="#2563eb" /> {visitor.timezone}
                </span>
              </div>
            </div>

            {/* Per-Page Time Breakdown */}
            {pageSummary.length > 0 && (
              <div className="mb-4">
                <h6 className="fw-bold mb-2" style={{ color: '#0f172a', fontSize: '0.9rem' }}>
                  Time Spent Per Page
                </h6>
                <div className="d-flex flex-wrap gap-2">
                  {pageSummary.map((p) => (
                    <div
                      key={p.path}
                      className="d-inline-flex align-items-center gap-2 px-3 py-2"
                      style={{
                        borderRadius: 999,
                        background: '#ffffff',
                        border: '1px solid rgba(191,219,254,0.8)',
                        boxShadow: '0 6px 14px -8px rgba(37,99,235,0.14)',
                        fontSize: '0.8rem',
                      }}
                    >
                      <span className="fw-bold" style={{ color: '#0f172a' }}>{p.title}</span>
                      <span className="clay-badge py-1 px-2" style={{ background: '#eff6ff', color: '#1d4ed8', fontSize: '0.72rem' }}>
                        <Clock size={11} /> {formatDuration(p.totalSec)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step-by-Step Navigation Timeline */}
            <div>
              <h6 className="fw-bold mb-3 d-flex align-items-center gap-2" style={{ color: '#0f172a', fontSize: '0.95rem' }}>
                <Navigation size={16} color="#2563eb" />
                Complete Page-to-Page Journey
              </h6>

              {journeySteps.length > 0 ? (
                <div className="d-flex flex-column gap-3 position-relative ps-3" style={{ borderLeft: '2px solid rgba(59,130,246,0.28)' }}>
                  {journeySteps.map((step, idx) => (
                    <motion.div
                      key={step.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(idx * 0.04, 0.3), duration: 0.25 }}
                      className="clay-card p-3 position-relative"
                    >
                      {/* Timeline dot */}
                      <span
                        style={{
                          position: 'absolute',
                          left: -23,
                          top: 18,
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          background: '#2563eb',
                          border: '3px solid #eff6ff',
                          boxShadow: '0 0 0 2px rgba(37,99,235,0.2)',
                        }}
                      />

                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <span className="fw-bold" style={{ color: '#0f172a', fontSize: '0.95rem' }}>
                            {step.pageTitle}
                          </span>
                          <code className="small" style={{ color: '#64748b' }}>
                            {step.pagePath}
                          </code>
                        </div>
                        <span className="clay-badge" style={{ background: '#ecfeff', color: '#0284c7' }}>
                          <Clock size={12} /> {formatDuration(step.durationSec)}
                        </span>
                      </div>

                      <div className="small mb-2" style={{ color: '#64748b', fontSize: '0.75rem' }}>
                        Entered {formatRelativeTime(step.enteredAt)} ({new Date(step.enteredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                      </div>

                      {/* Buttons clicked on this page */}
                      {step.clicksOnPage.length > 0 ? (
                        <div className="d-flex flex-column gap-1 mt-2">
                          {step.clicksOnPage.map((clk) => (
                            <div
                              key={clk.id}
                              className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2"
                              style={{ borderRadius: 14, background: 'rgba(239,246,255,0.85)', fontSize: '0.8rem' }}
                            >
                              <span className="d-inline-flex align-items-center gap-2 fw-semibold" style={{ color: '#1e293b' }}>
                                <MousePointerClick size={14} color="#2563eb" />
                                Clicked: {clk.label}
                              </span>
                              {clk.target && (
                                <span className="small text-truncate" style={{ color: '#1d4ed8', maxWidth: 190 }}>
                                  <ArrowRight size={12} className="me-1" />
                                  {clk.target}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="small" style={{ color: '#94a3b8', fontSize: '0.76rem' }}>
                          No button clicks on this page
                        </div>
                      )}

                      {/* Moved to next page indicator */}
                      {step.nextPagePath && (
                        <div
                          className="mt-2 pt-2 d-inline-flex align-items-center gap-1 small fw-semibold"
                          style={{ color: '#2563eb', fontSize: '0.78rem' }}
                        >
                          <ArrowRight size={13} /> Navigated to <code>{step.nextPagePath}</code>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="clay-card p-4 text-center small" style={{ color: '#94a3b8' }}>
                  No page navigation history recorded for this visitor yet.
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
