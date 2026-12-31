import React, { useMemo } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import type { PageViewRecord, ClickRecord } from '../utils/analytics'

interface ActivityTrendChartProps {
  pageViews: PageViewRecord[]
  clicks: ClickRecord[]
}

interface TrendPoint {
  date: string
  observed: number
  smoothed: number
}

function toISODate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d.toISOString())
}

export default function ActivityTrendChart({
  pageViews,
  clicks,
}: ActivityTrendChartProps) {
  const { data, trendLabel } = useMemo(() => {
    const counts = new Map<string, number>()

    for (const pv of pageViews) {
      const day = toISODate(pv.enteredAt)
      if (!day) continue
      counts.set(day, (counts.get(day) || 0) + 1)
    }

    for (const clk of clicks) {
      const day = toISODate(clk.timestamp)
      if (!day) continue
      counts.set(day, (counts.get(day) || 0) + 1)
    }

    const today = toISODate(new Date().toISOString())
    const recordedDays = Array.from(counts.keys()).sort()

    // Build a continuous date range so quiet periods stay at 0 and sharp peaks stand out
    let startDay: string
    const endDay = today

    if (recordedDays.length === 0) {
      startDay = addDays(today, -29)
    } else {
      const earliest = recordedDays[0]
      const minStart = addDays(today, -29)
      startDay = earliest < minStart ? earliest : minStart
    }

    const rawSeries: { date: string; observed: number }[] = []
    let cursor = startDay
    let safety = 0
    while (cursor <= endDay && safety < 400) {
      rawSeries.push({
        date: cursor,
        observed: counts.get(cursor) || 0,
      })
      cursor = addDays(cursor, 1)
      safety += 1
    }

    // Compute smoothed trend line (moving average window = 4)
    const windowSize = 4
    const points: TrendPoint[] = rawSeries.map((pt, idx) => {
      const from = Math.max(0, idx - windowSize + 1)
      const slice = rawSeries.slice(from, idx + 1)
      const avg = slice.reduce((acc, item) => acc + item.observed, 0) / slice.length
      return {
        date: pt.date,
        observed: pt.observed,
        smoothed: Number(avg.toFixed(2)),
      }
    })

    // Derive trend label from actual observed data (compare first half vs second half)
    const totalEvents = points.reduce((acc, p) => acc + p.observed, 0)
    let label: 'INCREASING' | 'DECREASING' | 'STABLE' = 'STABLE'

    if (totalEvents > 0 && points.length >= 2) {
      const mid = Math.floor(points.length / 2)
      const firstHalf = points.slice(0, mid)
      const secondHalf = points.slice(mid)
      const firstAvg =
        firstHalf.reduce((acc, p) => acc + p.observed, 0) / Math.max(1, firstHalf.length)
      const secondAvg =
        secondHalf.reduce((acc, p) => acc + p.observed, 0) / Math.max(1, secondHalf.length)

      if (secondAvg > firstAvg * 1.15) {
        label = 'INCREASING'
      } else if (secondAvg < firstAvg * 0.85) {
        label = 'DECREASING'
      } else {
        label = 'STABLE'
      }
    }

    return { data: points, trendLabel: label }
  }, [pageViews, clicks])

  return (
    <div
      style={{
        background: '#fafbfc',
        border: '1px solid #e5e7eb',
        borderRadius: 16,
        padding: '18px 20px 14px',
      }}
    >
      {/* Clean Header matching screenshot */}
      <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <div
          style={{
            fontSize: '0.95rem',
            fontWeight: 700,
            color: '#111827',
            letterSpacing: '-0.01em',
          }}
        >
          Activity Trend: {trendLabel}
        </div>
        <span
          style={{
            background: '#e8f3fe',
            color: '#0369a1',
            border: '1px solid rgba(56, 189, 248, 0.28)',
            borderRadius: 999,
            padding: '4px 12px',
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            lineHeight: 1.2,
          }}
        >
          OBSERVED
        </span>
      </div>

      {/* Wide, shallow line chart — zero gridlines, fills, shadows, or gradients */}
      <div style={{ width: '100%', height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 6, right: 12, left: -12, bottom: 2 }}
          >
            <XAxis
              dataKey="date"
              tick={{ fill: '#6b7280', fontSize: 11 }}
              axisLine={{ stroke: '#6b7280', strokeWidth: 1 }}
              tickLine={{ stroke: '#6b7280', strokeWidth: 1 }}
              tickSize={5}
              minTickGap={44}
            />
            <YAxis
              domain={[0, 'auto']}
              allowDecimals={false}
              tick={{ fill: '#6b7280', fontSize: 11 }}
              axisLine={{ stroke: '#6b7280', strokeWidth: 1 }}
              tickLine={{ stroke: '#6b7280', strokeWidth: 1 }}
              tickSize={5}
            />
            <Tooltip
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
            <Line
              type="linear"
              dataKey="observed"
              name="Observed"
              stroke="#111827"
              strokeWidth={1.25}
              dot={false}
              activeDot={{ r: 3, fill: '#111827', stroke: 'none' }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="smoothed"
              name="Smoothed Trend"
              stroke="#2563eb"
              strokeWidth={1.25}
              dot={false}
              activeDot={{ r: 3, fill: '#2563eb', stroke: 'none' }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
