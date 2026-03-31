import { useEffect, useState } from 'react'
import type { TechHiringData, ScenariosData, IndustryMomentumData } from '../types'

function currentQuarter(): string {
  const now = new Date()
  const q = Math.floor(now.getMonth() / 3) + 1
  return `Q${q} ${now.getFullYear()}`
}

// Prose maps — keeps the note readable without hardcoding observations
const MOMENTUM_PROSE: Record<string, string> = {
  Recovering: 'recovering — postings have re-accelerated above the 12-week moving average',
  Stable:     'stable — postings are tracking near the 12-week moving average',
  Cooling:    'cooling — postings have softened below the 12-week moving average',
}

const LABEL_PROSE: Record<string, string> = {
  Expanding:   'expanding strongly',
  Growing:     'growing modestly',
  Flat:        'flat',
  Contracting: 'contracting',
  Declining:   'declining sharply',
}

export function CreditAnalystNote() {
  const [hiring, setHiring]       = useState<TechHiringData | null>(null)
  const [scenarios, setScenarios] = useState<ScenariosData | null>(null)
  const [momentum, setMomentum]   = useState<IndustryMomentumData | null>(null)

  useEffect(() => {
    fetch('/api/v1/tech-hiring')
      .then(r => r.json()).then(setHiring).catch(() => {})
    fetch('/api/v1/stress-scenarios')
      .then(r => r.json()).then(setScenarios).catch(() => {})
    fetch('/api/v1/industry-momentum')
      .then(r => r.json()).then(setMomentum).catch(() => {})
  }, [])

  const scenario   = scenarios?.scenarios[0]
  const infoSector = momentum?.sectors.find(s => s.key === 'information')
  const finSector  = momentum?.sectors.find(s => s.key === 'financial')

  // Derived values — everything computed from live API data
  const indexValue   = hiring ? hiring.current.toFixed(1) : '…'
  const momText      = MOMENTUM_PROSE[hiring?.momentum ?? ''] ?? 'unknown'
  const infoLabel    = LABEL_PROSE[infoSector?.label ?? ''] ?? 'tracking mixed'
  const finLabel     = LABEL_PROSE[finSector?.label  ?? ''] ?? 'tracking mixed'
  const infoTrend3m  = infoSector ? `${infoSector.trend_3m >= 0 ? '+' : ''}${infoSector.trend_3m.toFixed(1)}K/mo` : '…'
  const unempPeak    = scenario ? `${scenario.unemployment_peak_pct}%` : '…'
  const crePct       = scenario ? `${scenario.cre_decline_pct}%`      : '…'

  return (
    <div className="panel flex flex-col gap-3">
      <div className="panel-header">
        <div>
          <div className="panel-label">Analyst Commentary · San Antonio, TX</div>
          <div className="panel-title">Credit Analyst Note</div>
        </div>
        <div className="text-terminal-dim text-xs">{currentQuarter()}</div>
      </div>

      <div className="analyst-note">
        <p className="mb-2">
          <span className="text-terminal-amber font-bold">NATIONAL HEADWINDS:</span>{' '}
          The tech hiring index currently reads{' '}
          <span className="text-terminal-text font-bold">{indexValue}</span>{' '}
          (Feb 2020 = 100), and is{' '}
          <span className="text-terminal-text italic">{momText}</span>.{' '}
          C&I credit loss estimates under the Fed severely adverse scenario (unemployment
          peak {unempPeak}, CRE {crePct}) imply material capital consumption for
          concentrated tech-sector lenders.
        </p>

        <p className="mb-2">
          <span className="text-terminal-amber font-bold">TEXAS DIVERGENCE:</span>{' '}
          Texas continues to rank among the top states for net tech job growth, insulated
          in part by defense, cybersecurity, and intelligence contracting around JBSA
          (Joint Base San Antonio). These roles are structurally less sensitive to
          commercial tech hiring cycles and provide a floor on local professional services
          demand regardless of the national index direction.
        </p>

        <p className="mb-2">
          <span className="text-terminal-amber font-bold">SECTOR POSITIONING:</span>{' '}
          The Information sector is currently{' '}
          <span className="text-terminal-text font-bold">{infoLabel}</span>{' '}
          ({infoTrend3m} 3-month average). Financial Activities is{' '}
          <span className="text-terminal-text font-bold">{finLabel}</span>.{' '}
          For a software engineer in San Antonio, hybrid roles at USAA, H-E-B Digital,
          and DoD/intel contractors offer the strongest near-term positioning — these
          verticals carry lower correlation to the national Information sector trend.
        </p>

        <p>
          <span className="text-terminal-amber font-bold">RISK WATCH:</span>{' '}
          Monitor the 12-week MA on the Indeed postings index for a sustained directional
          break. A re-acceleration of commercial CRE distress (DFAST severe: {crePct})
          could compress credit availability for smaller SA tech employers. Current
          momentum is{' '}
          <span className="text-terminal-dim italic">
            {hiring?.momentum?.toLowerCase() ?? '…'}
          </span>{' '}
          — act accordingly.
        </p>
      </div>

      <div className="text-xs text-terminal-dim">
        Sources: FRED · BLS · Fed DFAST · Texas Workforce Commission
        {hiring && (
          <span> · index as of {hiring.date}</span>
        )}
      </div>
    </div>
  )
}
