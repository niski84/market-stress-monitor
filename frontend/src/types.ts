export interface DataPoint {
  date: string;
  value: number;
}

// ── Pillar I: Tech Hiring ────────────────────────────────────────────────────

export type Momentum = 'Recovering' | 'Stable' | 'Cooling';

export interface TechHiringData {
  series_id: string;
  current: number;
  date: string;
  ma_3month: number;
  momentum: Momentum;
  data: DataPoint[];
  note: string;
}

// ── Pillar II: Stress Test ───────────────────────────────────────────────────

export interface Scenario {
  name: string;
  year: number;
  unemployment_peak_pct: number;
  gdp_decline_pct: number;
  cre_decline_pct: number;
  res_re_decline_pct: number;
  bbb_spread_bps: number;
  equity_decline_pct: number;
  notes: string[];
}

export interface LoanType {
  key: string;
  name: string;
  pd: number;
  lgd: number;
  note: string;
}

export interface ScenariosData {
  scenarios: Scenario[];
  loan_types: LoanType[];
}

export interface StressTestInput {
  portfolio_billions: number;
  loan_type_key: string;
  custom_pd?: number;
  custom_lgd?: number;
}

export type RiskTier = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE';

export interface StressTestResult {
  portfolio_usd: number;
  pd: number;
  lgd: number;
  ecl: number;
  ecl_pct: number;
  capital_required: number;
  risk_tier: RiskTier;
  scenario_name: string;
  formula: string;
  interpretation: string;
}

// ── Pillar III: Industry Momentum ────────────────────────────────────────────

export interface SectorData {
  key: string;
  name: string;
  series_id: string;
  current: number;
  date: string;
  net_change: number;
  trend_3m: number;
  label: string;
  data: DataPoint[];
}

export interface IndustryMomentumData {
  sectors: SectorData[];
  as_of: string;
  unit: string;
}
