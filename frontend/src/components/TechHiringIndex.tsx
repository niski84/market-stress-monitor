import { useEffect, useState } from 'react'
import {
  ComposedChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts'
import type { TechHiringData } from '../types'

type ChartRow = { date: string; value: number; ma: number | null }

export function TechHiringIndex() {
  const [data, setData] = useState<TechHiringData | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/v1/tech-hiring')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((d: TechHiringData) => { setData(d); setLoading(false) })
      .catch((e: Error) => { setErr(e.message); setLoading(false) })
  }, [])

  // Build chart rows: last 26 obs + rolling 12-week MA
  const chartRows: ChartRow[] = (() => {
    if (!data) return []
    const all = data.data
    const window = 12
    return all.slice(-26).map((p, i, _arr26) => {
      const globalIdx = all.length - 26 + i
      let ma: number | null = null
      if (globalIdx >= window - 1) {
        const slice = all.slice(globalIdx - window + 1, globalIdx + 1)
        ma = parseFloat((slice.reduce((s, x) => s + x.value, 0) / window).toFixed(2))
      }
      return { date: p.date.slice(5), value: p.value, ma }
    })
  })()

  const momentumBadge = {
    Recovering: 'status-badge-recovering',
    Stable:     'status-badge-stable',
    Cooling:    'status-badge-cooling',
  }[data?.momentum ?? 'Stable']

  const delta = data ? data.current - data.ma_3month : 0
  const deltaSign = delta >= 0 ? '+' : ''

  return (
    <div className="panel flex flex-col gap-3">
      <div className="panel-header">
        <div>
          <div className="panel-label">Pillar I · FRED: IHLIDXUSTPSOFTDEVE</div>
          <div className="panel-title">Tech Hiring Index</div>
        </div>
        <div className="text-terminal-dim text-xs">Indeed · Weekly · SA</div>
      </div>

      {loading && (
        <div className="text-terminal-dim text-xs animate-pulse">
          Fetching FRED data…
        </div>
      )}
      {err && <div className="text-terminal-red text-xs">⚠ {err}</div>}

      {data && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="metric-label">Current</div>
              <div className="metric-value">{data.current.toFixed(1)}</div>
              <div className="text-terminal-dim text-xs">{data.date}</div>
            </div>
            <div>
              <div className="metric-label">12-Wk MA</div>
              <div className="metric-value text-terminal-blue">{data.ma_3month.toFixed(1)}</div>
              <div className={`text-xs ${delta >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                {deltaSign}{delta.toFixed(2)} vs MA
              </div>
            </div>
            <div>
              <div className="metric-label">Momentum</div>
              <div className={`status-badge mt-1 ${momentumBadge}`}>
                {data.momentum.toUpperCase()}
              </div>
            </div>
          </div>

          {/* Chart */}
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartRows} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="#1e1e35" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#5a5a7a', fontSize: 9, fontFamily: 'Space Mono' }}
                  interval={4}
                />
                <YAxis
                  tick={{ fill: '#5a5a7a', fontSize: 9, fontFamily: 'Space Mono' }}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0e0e1a', border: '1px solid #1e1e35',
                    fontSize: 11, fontFamily: 'Space Mono',
                  }}
                  labelStyle={{ color: '#5a5a7a' }}
                  itemStyle={{ color: '#d4d4e8' }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 9, fontFamily: 'Space Mono', color: '#5a5a7a' }}
                />
                <ReferenceLine
                  y={100}
                  stroke="#2a2a45"
                  strokeDasharray="3 3"
                  label={{ value: 'Feb 2020=100', fill: '#5a5a7a', fontSize: 8, position: 'insideTopRight' }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#f5c842"
                  dot={false}
                  strokeWidth={2}
                  name="Postings Index"
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="ma"
                  stroke="#7aa2f7"
                  dot={false}
                  strokeWidth={1.5}
                  strokeDasharray="5 3"
                  name="12-Wk MA"
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Footnote */}
          <div className="text-xs text-terminal-dim border-t border-terminal-border pt-2">
            {data.note}
          </div>
        </>
      )}
    </div>
  )
}
