import { useEffect, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Cell,
} from 'recharts'
import type { IndustryMomentumData, SectorData } from '../types'

const LABEL_CLASS: Record<string, string> = {
  Expanding:   'text-terminal-green  border-terminal-green  bg-green-900/20',
  Growing:     'text-terminal-teal   border-terminal-teal   bg-teal-900/20',
  Flat:        'text-terminal-dim    border-terminal-muted  bg-terminal-muted/20',
  Contracting: 'text-terminal-orange border-terminal-orange bg-orange-900/20',
  Declining:   'text-terminal-red    border-terminal-red    bg-red-900/20',
}

function SectorCard({ sector }: { sector: SectorData }) {
  // MoM delta bars from 12-month history
  type Bar = { date: string; change: number }
  const bars: Bar[] = sector.data.slice(-13).reduce<Bar[]>((acc, p, i, arr) => {
    if (i === 0) return acc
    acc.push({ date: p.date.slice(0, 7), change: parseFloat((p.value - arr[i - 1].value).toFixed(1)) })
    return acc
  }, [])

  const isPos = (n: number) => n >= 0
  const sign  = (n: number) => (n >= 0 ? '+' : '')

  const labelCls = LABEL_CLASS[sector.label] ?? LABEL_CLASS.Flat

  return (
    <div className="bg-terminal-surface border border-terminal-border p-3 flex flex-col gap-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-terminal-amber text-xs font-bold tracking-wide">
            {sector.name.toUpperCase()}
          </div>
          <div className="text-terminal-dim text-xs">{sector.series_id} · {sector.date}</div>
        </div>
        <div className={`status-badge text-xs ${labelCls}`}>
          {sector.label.toUpperCase()}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <div className="metric-label">Level</div>
          <div className="font-bold text-terminal-text tabular-nums">
            {sector.current.toLocaleString()}K
          </div>
        </div>
        <div>
          <div className="metric-label">MoM Δ</div>
          <div className={`font-bold tabular-nums ${isPos(sector.net_change) ? 'text-terminal-green' : 'text-terminal-red'}`}>
            {sign(sector.net_change)}{sector.net_change.toFixed(1)}K
          </div>
        </div>
        <div>
          <div className="metric-label">3M Avg</div>
          <div className={`font-bold tabular-nums ${isPos(sector.trend_3m) ? 'text-terminal-green' : 'text-terminal-red'}`}>
            {sign(sector.trend_3m)}{sector.trend_3m.toFixed(1)}K/mo
          </div>
        </div>
      </div>

      {/* MoM bar chart */}
      <div className="h-24">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bars} margin={{ top: 2, right: 2, left: -28, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 4" stroke="#1e1e35" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#5a5a7a', fontSize: 8, fontFamily: 'Space Mono' }}
              interval={2}
            />
            <YAxis tick={{ fill: '#5a5a7a', fontSize: 8, fontFamily: 'Space Mono' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0e0e1a', border: '1px solid #1e1e35',
                fontSize: 10, fontFamily: 'Space Mono',
              }}
              formatter={(v: number) => [`${v >= 0 ? '+' : ''}${v}K`, 'Net Δ Jobs']}
            />
            <ReferenceLine y={0} stroke="#2a2a45" />
            <Bar dataKey="change" isAnimationActive={false} maxBarSize={18}>
              {bars.map((b, i) => (
                <Cell key={i} fill={b.change >= 0 ? '#3ddc84' : '#ff4d6a'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function IndustryMomentum() {
  const [data, setData]     = useState<IndustryMomentumData | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr]       = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/v1/industry-momentum')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((d: IndustryMomentumData) => { setData(d); setLoading(false) })
      .catch((e: Error) => { setErr(e.message); setLoading(false) })
  }, [])

  return (
    <div className="panel flex flex-col gap-3">
      <div className="panel-header">
        <div>
          <div className="panel-label">Pillar III · BLS via FRED</div>
          <div className="panel-title">Industry-Specific Momentum</div>
        </div>
        <div className="text-terminal-dim text-xs">MoM net job change</div>
      </div>

      {loading && (
        <div className="text-terminal-dim text-xs animate-pulse">
          Fetching BLS payroll data…
        </div>
      )}
      {err && <div className="text-terminal-red text-xs">⚠ {err}</div>}

      {data && (
        <>
          <div className="space-y-3">
            {data.sectors.map(s => (
              <SectorCard key={s.key} sector={s} />
            ))}
          </div>
          <div className="text-xs text-terminal-dim border-t border-terminal-border pt-2">
            {data.unit} · as of {new Date(data.as_of).toLocaleString()}
          </div>
        </>
      )}
    </div>
  )
}
