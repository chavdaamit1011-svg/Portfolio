import React, { useState, useRef, useEffect } from 'react'
import { CalendarDays, X } from 'lucide-react'
import type { AnalyticsStore } from '../utils/analytics'

export type DateRangePreset = '7d' | 'month' | 'year' | 'all' | 'custom'

export interface DateRangeState {
  preset: DateRangePreset
  from: string // YYYY-MM-DD
  to: string   // YYYY-MM-DD
}

export const DEFAULT_DATE_RANGE: DateRangeState = {
  preset: 'all',
  from: '',
  to: '',
}

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: '7d', label: '7D' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'Custom' },
]

function getBounds(range: DateRangeState): { startMs: number | null; endMs: number | null } {
  const now = new Date()
  if (range.preset === 'all') return { startMs: null, endMs: null }

  if (range.preset === '7d') {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - 6)
    return { startMs: start.getTime(), endMs: null }
  }

  if (range.preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
    return { startMs: start.getTime(), endMs: null }
  }

  if (range.preset === 'year') {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)
    return { startMs: start.getTime(), endMs: null }
  }

  const startMs = range.from ? new Date(`${range.from}T00:00:00`).getTime() : null
  const endMs = range.to ? new Date(`${range.to}T23:59:59.999`).getTime() : null
  return {
    startMs: startMs !== null && Number.isFinite(startMs) ? startMs : null,
    endMs: endMs !== null && Number.isFinite(endMs) ? endMs : null,
  }
}

function inRange(iso: string | undefined, startMs: number | null, endMs: number | null): boolean {
  if (startMs === null && endMs === null) return true
  if (!iso) return false
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return false
  if (startMs !== null && t < startMs) return false
  if (endMs !== null && t > endMs) return false
  return true
}

export function filterAnalyticsByDateRange(
  store: AnalyticsStore,
  range: DateRangeState
): AnalyticsStore {
  const { startMs, endMs } = getBounds(range)
  if (startMs === null && endMs === null) return store

  const pageViews = store.pageViews.filter((pv) => inRange(pv.enteredAt, startMs, endMs))
  const clicks = store.clicks.filter((c) => inRange(c.timestamp, startMs, endMs))

  const activeDeviceIds = new Set<string>()
  for (const pv of pageViews) activeDeviceIds.add(pv.deviceId)
  for (const c of clicks) activeDeviceIds.add(c.deviceId)

  const visitors = store.visitors.filter(
    (v) =>
      activeDeviceIds.has(v.deviceId) ||
      inRange(v.lastSeen, startMs, endMs) ||
      inRange(v.firstSeen, startMs, endMs)
  )

  return {
    ...store,
    visitors,
    pageViews,
    clicks,
  }
}

function formatShortDate(iso: string): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}/${m}`
}

interface DateRangeFilterProps {
  value: DateRangeState
  onChange: (next: DateRangeState) => void
}

export default function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const [popoverOpen, setPopoverOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!popoverOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopoverOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [popoverOpen])

  const customLabel =
    value.preset === 'custom' && (value.from || value.to)
      ? `${formatShortDate(value.from) || '...'} - ${formatShortDate(value.to) || '...'}`
      : 'Custom'

  return (
    <div ref={wrapRef} className="position-relative d-inline-flex align-items-center">
      <div
        className="d-inline-flex align-items-center flex-nowrap gap-1 p-1 rounded-pill"
        style={{
          background: 'rgba(241,245,249,0.95)',
          boxShadow: 'inset 0 1px 3px rgba(15,23,42,0.06)',
        }}
      >
        {PRESETS.map((p) => {
          const active = value.preset === p.id
          const isCustom = p.id === 'custom'
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                if (isCustom) {
                  onChange({ ...value, preset: 'custom' })
                  setPopoverOpen((o) => (value.preset === 'custom' ? !o : true))
                } else {
                  setPopoverOpen(false)
                  onChange({ ...value, preset: p.id })
                }
              }}
              className="border-0 px-3 py-1 rounded-pill small fw-semibold d-inline-flex align-items-center gap-1.5 text-nowrap"
              style={{
                fontSize: '0.76rem',
                background: active ? 'linear-gradient(145deg, #2563eb, #1d4ed8)' : 'transparent',
                color: active ? '#ffffff' : '#475569',
                boxShadow: active ? '0 4px 12px -3px rgba(37,99,235,0.45)' : 'none',
                cursor: 'pointer',
                transition: 'background 0.16s ease, color 0.16s ease',
              }}
            >
              {isCustom && <CalendarDays size={13} strokeWidth={2.2} />}
              <span>{isCustom ? customLabel : p.label}</span>
            </button>
          )
        })}
      </div>

      {/* Floating Custom Date Range Popover (keeps header cleanly on 1 line!) */}
      {popoverOpen && (
        <div
          className="position-absolute p-3 rounded-4"
          style={{
            top: 'calc(100% + 10px)',
            right: 0,
            width: 280,
            zIndex: 80,
            background: '#ffffff',
            border: '1px solid rgba(226,232,240,0.95)',
            boxShadow: '0 20px 40px -14px rgba(15,23,42,0.18), 0 4px 12px rgba(15,23,42,0.06)',
          }}
        >
          <div className="d-flex align-items-center justify-content-between mb-2.5">
            <span className="small fw-bold" style={{ color: '#0f172a' }}>
              Custom Date Range
            </span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="border-0 bg-transparent p-0 d-inline-flex align-items-center"
              style={{ color: '#64748b', cursor: 'pointer' }}
              aria-label="Close"
            >
              <X size={15} />
            </button>
          </div>

          <div className="d-flex flex-column gap-2 mb-3">
            <div>
              <label className="form-label mb-1 fw-semibold" style={{ fontSize: '0.72rem', color: '#64748b' }}>
                From Date
              </label>
              <input
                type="date"
                value={value.from}
                onChange={(e) => onChange({ ...value, preset: 'custom', from: e.target.value })}
                className="clay-input admin-date-input w-100 py-1.5 px-2.5 small"
              />
            </div>
            <div>
              <label className="form-label mb-1 fw-semibold" style={{ fontSize: '0.72rem', color: '#64748b' }}>
                To Date
              </label>
              <input
                type="date"
                value={value.to}
                onChange={(e) => onChange({ ...value, preset: 'custom', to: e.target.value })}
                className="clay-input admin-date-input w-100 py-1.5 px-2.5 small"
              />
            </div>
          </div>

          <div className="d-flex align-items-center justify-content-between gap-2">
            <button
              type="button"
              onClick={() => {
                onChange({ preset: 'all', from: '', to: '' })
                setPopoverOpen(false)
              }}
              className="border-0 bg-transparent px-2 py-1 small fw-semibold"
              style={{ color: '#64748b', cursor: 'pointer' }}
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="border-0 px-3 py-1.5 rounded-pill small fw-semibold"
              style={{
                background: 'linear-gradient(145deg, #2563eb, #1d4ed8)',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
