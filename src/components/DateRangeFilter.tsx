import React from 'react'
import { Calendar } from 'lucide-react'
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

  // Custom date range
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

interface DateRangeFilterProps {
  value: DateRangeState
  onChange: (next: DateRangeState) => void
}

export default function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  return (
    <div className="d-flex flex-wrap align-items-center gap-2">
      <div
        className="d-inline-flex align-items-center gap-1 p-1 rounded-pill"
        style={{
          background: 'rgba(241,245,249,0.95)',
          boxShadow: 'inset 0 1px 3px rgba(15,23,42,0.06)',
        }}
      >
        <span className="ps-2 pe-1 d-inline-flex align-items-center" style={{ color: '#64748b' }}>
          <Calendar size={14} />
        </span>
        {PRESETS.map((p) => {
          const active = value.preset === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange({ ...value, preset: p.id })}
              className="border-0 px-3 py-1 rounded-pill small fw-semibold"
              style={{
                fontSize: '0.76rem',
                background: active ? 'linear-gradient(145deg, #2563eb, #1d4ed8)' : 'transparent',
                color: active ? '#ffffff' : '#475569',
                boxShadow: active ? '0 4px 12px -3px rgba(37,99,235,0.45)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.18s ease',
              }}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      {value.preset === 'custom' && (
        <div className="d-flex flex-wrap align-items-center gap-2">
          <input
            type="date"
            value={value.from}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="clay-input py-1 px-2 small"
            style={{ fontSize: '0.78rem' }}
            aria-label="From date"
          />
          <span className="small" style={{ color: '#94a3b8' }}>to</span>
          <input
            type="date"
            value={value.to}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="clay-input py-1 px-2 small"
            style={{ fontSize: '0.78rem' }}
            aria-label="To date"
          />
        </div>
      )}
    </div>
  )
}
