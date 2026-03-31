import { useEffect, useState } from 'react'
import { TechHiringIndex } from './components/TechHiringIndex'
import { StressTestCalculator } from './components/StressTestCalculator'
import { IndustryMomentum } from './components/IndustryMomentum'
import { CreditAnalystNote } from './components/CreditAnalystNote'

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

export default function App() {
  const now = useNow()

  return (
    <div className="min-h-screen bg-terminal-bg text-terminal-text">
      {/* Bloomberg-style header bar */}
      <header className="border-b border-terminal-border bg-terminal-card px-4 py-2 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <div className="text-terminal-amber font-bold text-sm tracking-widest">
            MKT-STRESS
          </div>
          <div className="hidden sm:block text-terminal-dim text-xs tracking-wider">
            MARKET STRESS MONITOR · PUBLIC EDITION
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          {/* Live indicator */}
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-terminal-green opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-terminal-green" />
            </span>
            <span className="text-terminal-green font-bold tracking-widest">LIVE</span>
          </div>

          <div className="text-terminal-dim hidden md:block">
            {now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            {' '}
            {now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>

          <div className="border border-terminal-muted px-2 py-0.5 text-terminal-dim tracking-widest">
            FRED · BLS · FED DFAST 2026
          </div>
        </div>
      </header>

      {/* Pillar labels strip */}
      <div className="border-b border-terminal-border bg-terminal-surface px-4 py-1.5 flex gap-6 text-xs text-terminal-dim overflow-x-auto">
        {[
          ['I',   'TECH HIRING INDEX',       'IHLIDXUSTPSOFTDEVE'],
          ['II',  'DIY STRESS TEST',          'FED DFAST 2026'],
          ['III', 'INDUSTRY MOMENTUM',        'BLS PAYROLLS'],
        ].map(([num, label, sub]) => (
          <div key={num} className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-terminal-amber font-bold">PILLAR {num}</span>
            <span className="tracking-wide">{label}</span>
            <span className="text-terminal-muted hidden sm:inline">· {sub}</span>
          </div>
        ))}
      </div>

      {/* Main grid */}
      <main className="p-4 grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 xl:grid-rows-[auto_auto] items-start">
        {/* Pillar I */}
        <TechHiringIndex />

        {/* Pillar II */}
        <StressTestCalculator />

        {/* Pillar III — spans two rows on xl so it lines up with the taller stress test */}
        <div className="md:col-span-2 xl:col-span-1 xl:row-span-2">
          <IndustryMomentum />
        </div>

        {/* Credit Analyst Note — full width below I & II on xl */}
        <div className="md:col-span-2">
          <CreditAnalystNote />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-terminal-border px-4 py-2 text-xs text-terminal-muted flex flex-wrap gap-4 justify-between">
        <div>
          Data: FRED (Federal Reserve Bank of St. Louis) · BLS Table B-1 · Fed DFAST 2026 Severely Adverse Scenario
        </div>
        <div>
          Not investment advice · Educational use only · Cache TTL 6h
        </div>
      </footer>
    </div>
  )
}
