import { useEffect, useState } from 'react'
import type { ScenariosData, StressTestResult, RiskTier } from '../types'

const TIER_CLASS: Record<RiskTier, string> = {
  LOW:      'status-badge-low',
  MODERATE: 'status-badge-moderate',
  HIGH:     'status-badge-high',
  SEVERE:   'status-badge-severe',
}

const TIER_BAR_COLOR: Record<RiskTier, string> = {
  LOW:      'bg-terminal-green',
  MODERATE: 'bg-terminal-amber',
  HIGH:     'bg-terminal-orange',
  SEVERE:   'bg-terminal-red',
}

const TIER_WIDTH: Record<RiskTier, string> = {
  LOW: 'w-1/4', MODERATE: 'w-2/4', HIGH: 'w-3/4', SEVERE: 'w-full',
}

export function StressTestCalculator() {
  const [scenarios, setScenarios] = useState<ScenariosData | null>(null)
  const [portfolio, setPortfolio] = useState('10')
  const [loanType, setLoanType] = useState('ci')
  const [customPD, setCustomPD]   = useState('')
  const [customLGD, setCustomLGD] = useState('')
  const [result, setResult]       = useState<StressTestResult | null>(null)
  const [running, setRunning]     = useState(false)
  const [runErr, setRunErr]       = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/v1/stress-scenarios')
      .then(r => r.json())
      .then((d: ScenariosData) => setScenarios(d))
      .catch(() => {/* non-blocking */})
  }, [])

  const selectedLT = scenarios?.loan_types.find(l => l.key === loanType)
  const scenario   = scenarios?.scenarios[0]

  const runTest = async () => {
    setRunning(true)
    setRunErr(null)
    try {
      const body: Record<string, number | string | undefined> = {
        portfolio_billions: parseFloat(portfolio) || 10,
        loan_type_key:      loanType,
      }
      if (customPD)  body.custom_pd  = parseFloat(customPD)  / 100
      if (customLGD) body.custom_lgd = parseFloat(customLGD) / 100

      const res = await fetch('/api/v1/stress-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: StressTestResult = await res.json()
      setResult(data)
    } catch (e: unknown) {
      setRunErr(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setRunning(false)
    }
  }

  const fmt = (n: number, decimals = 0) =>
    (n / 1e6).toLocaleString(undefined, { maximumFractionDigits: decimals })

  return (
    <div className="panel flex flex-col gap-3">
      <div className="panel-header">
        <div>
          <div className="panel-label">Pillar II · Fed DFAST 2026</div>
          <div className="panel-title">DIY Bank Stress Test</div>
        </div>
        <div className="text-terminal-dim text-xs">ECL = P × PD × LGD</div>
      </div>

      {/* Scenario snapshot */}
      {scenario && (
        <div className="bg-terminal-surface border border-terminal-muted p-2">
          <div className="text-xs text-terminal-dim mb-1.5 tracking-wider">
            2026 SEVERELY ADVERSE SCENARIO INPUTS
          </div>
          <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-xs">
            {[
              ['Unemp. Peak',  `${scenario.unemployment_peak_pct}%`,    'text-terminal-red'],
              ['CRE Decline',  `${scenario.cre_decline_pct}%`,           'text-terminal-red'],
              ['GDP Peak Δ',   `${scenario.gdp_decline_pct}%`,           'text-terminal-red'],
              ['BBB Spread',   `${scenario.bbb_spread_bps}bps`,          'text-terminal-orange'],
              ['Equity Δ',     `${scenario.equity_decline_pct}%`,        'text-terminal-red'],
              ['Res RE Δ',     `${scenario.res_re_decline_pct}%`,        'text-terminal-orange'],
            ].map(([label, val, cls]) => (
              <div key={label}>
                <span className="text-terminal-dim">{label}</span>
                <br />
                <span className={`font-bold ${cls}`}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Inputs */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="metric-label block mb-1">Portfolio ($B)</label>
          <input
            type="number" value={portfolio} min="0.1" step="0.5"
            onChange={e => setPortfolio(e.target.value)}
            className="w-full"
          />
        </div>
        <div>
          <label className="metric-label block mb-1">Loan Type</label>
          <select value={loanType} onChange={e => setLoanType(e.target.value)} className="w-full">
            {(scenarios?.loan_types ?? []).map(lt => (
              <option key={lt.key} value={lt.key}>{lt.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="metric-label block mb-1">
            Override PD %&nbsp;
            <span className="text-terminal-muted normal-case">
              (def: {selectedLT ? `${(selectedLT.pd * 100).toFixed(0)}%` : '—'})
            </span>
          </label>
          <input
            type="number" value={customPD} min="0.1" max="100" step="0.5"
            placeholder="optional"
            onChange={e => setCustomPD(e.target.value)}
            className="w-full"
          />
        </div>
        <div>
          <label className="metric-label block mb-1">
            Override LGD %&nbsp;
            <span className="text-terminal-muted normal-case">
              (def: {selectedLT ? `${(selectedLT.lgd * 100).toFixed(0)}%` : '—'})
            </span>
          </label>
          <input
            type="number" value={customLGD} min="0.1" max="100" step="0.5"
            placeholder="optional"
            onChange={e => setCustomLGD(e.target.value)}
            className="w-full"
          />
        </div>
      </div>

      {selectedLT && (
        <div className="text-xs text-terminal-dim border-l border-terminal-muted pl-2">
          {selectedLT.note}
        </div>
      )}

      <button
        onClick={runTest}
        disabled={running}
        className="bg-terminal-amber text-terminal-bg font-bold py-2 text-xs tracking-widest
                   hover:bg-yellow-300 active:scale-95 transition-all disabled:opacity-40"
      >
        {running ? 'CALCULATING…' : '▶  RUN STRESS TEST'}
      </button>

      {runErr && <div className="text-terminal-red text-xs">⚠ {runErr}</div>}

      {result && (
        <div className="space-y-2">
          {/* Risk tier header */}
          <div className="flex items-center justify-between">
            <div>
              <div className="metric-label">Risk Tier</div>
              <div className={`status-badge text-sm mt-0.5 ${TIER_CLASS[result.risk_tier]}`}>
                {result.risk_tier}
              </div>
            </div>
            <div className="text-right">
              <div className="metric-label">Scenario</div>
              <div className="text-xs text-terminal-dim">{result.scenario_name}</div>
            </div>
          </div>

          {/* Tier bar */}
          <div className="w-full h-1.5 bg-terminal-surface rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${TIER_BAR_COLOR[result.risk_tier]} ${TIER_WIDTH[result.risk_tier]}`} />
          </div>

          {/* Formula */}
          <div className="font-mono text-xs text-terminal-teal bg-terminal-surface border border-terminal-border px-3 py-2">
            {result.formula}
          </div>

          {/* KPI row */}
          <div className="grid grid-cols-3 gap-2">
            {[
              ['ECL ($M)',      `$${fmt(result.ecl)}M`,              'text-terminal-red'],
              ['ECL %',        `${result.ecl_pct.toFixed(2)}%`,      'text-terminal-red'],
              ['Capital Req.', `$${fmt(result.capital_required)}M`,  'text-terminal-orange'],
            ].map(([label, val, cls]) => (
              <div key={label} className="bg-terminal-surface border border-terminal-border p-2">
                <div className="metric-label">{label}</div>
                <div className={`font-bold text-base tabular-nums ${cls}`}>{val}</div>
              </div>
            ))}
          </div>

          {/* Interpretation */}
          <div className="text-xs text-terminal-dim leading-relaxed border-l-2 border-terminal-muted pl-3">
            {result.interpretation}
          </div>
        </div>
      )}
    </div>
  )
}
