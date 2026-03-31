// Package stress implements the DIY Bank Stress Test calculator.
//
// Methodology: Expected Credit Loss (ECL) under the Federal Reserve's
// 2026 Severely Adverse Scenario, following Basel III IRB conventions.
//
//	ECL = Portfolio × PD × LGD
//
// PD (Probability of Default) and LGD (Loss Given Default) are drawn from
// scenario-consistent approximations calibrated to the Fed's published
// severely adverse macro variables (DFAST 2026, released Feb 2026).
package stress

import "fmt"

// Scenario holds the Fed's published macro stress-test variables.
type Scenario struct {
	Name               string   `json:"name"`
	Year               int      `json:"year"`
	UnemploymentPeakPct float64 `json:"unemployment_peak_pct"` // 10.0
	GDPDeclinePct      float64  `json:"gdp_decline_pct"`       // -8.5 peak cumulative
	CREDeclinePct      float64  `json:"cre_decline_pct"`       // -39.0
	ResREDeclinePct    float64  `json:"res_re_decline_pct"`    // -30.0
	BBBSpreadBps       int      `json:"bbb_spread_bps"`        // 550
	EquityDeclinePct   float64  `json:"equity_decline_pct"`    // -55.0
	Notes              []string `json:"notes"`
}

// LoanType defines PD and LGD defaults for a category of loans
// under the 2026 Severely Adverse scenario.
type LoanType struct {
	Key  string  `json:"key"`
	Name string  `json:"name"`
	PD   float64 `json:"pd"`  // Probability of Default (0–1)
	LGD  float64 `json:"lgd"` // Loss Given Default (0–1)
	Note string  `json:"note"`
}

// CalculateInput is the POST /api/v1/stress-test request body.
type CalculateInput struct {
	PortfolioBillions float64  `json:"portfolio_billions"`
	LoanTypeKey       string   `json:"loan_type_key"`
	CustomPD          *float64 `json:"custom_pd,omitempty"`  // overrides LoanType.PD if set
	CustomLGD         *float64 `json:"custom_lgd,omitempty"` // overrides LoanType.LGD if set
}

// CalculateResult is the stress test output.
type CalculateResult struct {
	PortfolioUSD    float64  `json:"portfolio_usd"`
	PD              float64  `json:"pd"`
	LGD             float64  `json:"lgd"`
	ECL             float64  `json:"ecl"`              // Expected Credit Loss, USD
	ECLPct          float64  `json:"ecl_pct"`           // ECL as % of portfolio
	CapitalRequired float64  `json:"capital_required"`  // simplified: ECL × 1.5 (Basel III buffer)
	RiskTier        string   `json:"risk_tier"`         // LOW / MODERATE / HIGH / SEVERE
	ScenarioName    string   `json:"scenario_name"`
	Formula         string   `json:"formula"`
	Interpretation  string   `json:"interpretation"`
}

// SeverelyAdverse2026 encodes the Federal Reserve's 2026 Severely Adverse
// scenario (published February 2026). Source:
// https://www.federalreserve.gov/supervisionreg/dfa-stress-tests.htm
var SeverelyAdverse2026 = Scenario{
	Name:               "2026 Severely Adverse",
	Year:               2026,
	UnemploymentPeakPct: 10.0,
	GDPDeclinePct:      -8.5,
	CREDeclinePct:      -39.0,
	ResREDeclinePct:    -30.0,
	BBBSpreadBps:       550,
	EquityDeclinePct:   -55.0,
	Notes: []string{
		"Source: Federal Reserve Board DFAST 2026 (released Feb 2026)",
		"CRE: 39% price decline drives elevated PD for CRE-secured portfolios",
		"Unemployment peaks at 10.0% — last seen Oct 2009 (GFC)",
		"GDP cumulative peak decline: ~8.5% (severely adverse, not baseline)",
		"PD/LGD values are scenario-consistent IRB approximations (not official Fed outputs)",
	},
}

// LoanTypes catalogs supported loan categories with scenario-consistent
// PD and LGD under the 2026 Severely Adverse scenario.
var LoanTypes = []LoanType{
	{
		Key: "ci", Name: "C&I (Commercial & Industrial)",
		PD: 0.08, LGD: 0.45,
		Note: "8% PD reflects broad corporate stress at 10% unemployment. 45% LGD per senior unsecured recovery history.",
	},
	{
		Key: "cre", Name: "Commercial Real Estate",
		PD: 0.15, LGD: 0.50,
		Note: "39% CRE price decline materially raises PD. 50% LGD assumes collateral realized at distressed (not market) pricing.",
	},
	{
		Key: "res_re", Name: "Residential Real Estate",
		PD: 0.12, LGD: 0.35,
		Note: "More resilient than CRE. 35% LGD reflects first-lien collateral; residential depreciates less than commercial in this scenario.",
	},
	{
		Key: "consumer", Name: "Consumer / Credit Card",
		PD: 0.14, LGD: 0.65,
		Note: "Unsecured, so LGD is high. 14% PD at 10% unemployment reflects historical GFC consumer default rates.",
	},
	{
		Key: "leveraged", Name: "Leveraged Loans",
		PD: 0.18, LGD: 0.55,
		Note: "Highest PD: thin interest coverage in leveraged capital structures. 55% LGD reflects limited asset recovery at distressed valuations.",
	},
}

// GetLoanType returns the LoanType for the given key, defaulting to C&I.
func GetLoanType(key string) LoanType {
	for _, lt := range LoanTypes {
		if lt.Key == key {
			return lt
		}
	}
	return LoanTypes[0]
}

// Calculate performs the ECL computation using the 2026 Severely Adverse scenario.
func Calculate(input CalculateInput) CalculateResult {
	lt := GetLoanType(input.LoanTypeKey)

	pd := lt.PD
	if input.CustomPD != nil {
		pd = *input.CustomPD
	}
	lgd := lt.LGD
	if input.CustomLGD != nil {
		lgd = *input.CustomLGD
	}

	portfolio := input.PortfolioBillions * 1e9
	ecl := portfolio * pd * lgd
	eclPct := pd * lgd * 100
	capital := ecl * 1.5 // Basel III: capital floor above ECL under stress

	var riskTier string
	switch {
	case eclPct >= 10.0:
		riskTier = "SEVERE"
	case eclPct >= 6.0:
		riskTier = "HIGH"
	case eclPct >= 3.0:
		riskTier = "MODERATE"
	default:
		riskTier = "LOW"
	}

	formula := fmt.Sprintf(
		"ECL = $%.1fB × %.1f%% PD × %.1f%% LGD = $%.0fM (%.2f%% of portfolio)",
		input.PortfolioBillions, pd*100, lgd*100, ecl/1e6, eclPct,
	)

	return CalculateResult{
		PortfolioUSD:    portfolio,
		PD:              pd,
		LGD:             lgd,
		ECL:             ecl,
		ECLPct:          eclPct,
		CapitalRequired: capital,
		RiskTier:        riskTier,
		ScenarioName:    SeverelyAdverse2026.Name,
		Formula:         formula,
		Interpretation:  buildInterpretation(eclPct, riskTier),
	}
}

func buildInterpretation(eclPct float64, tier string) string {
	switch tier {
	case "SEVERE":
		return "Under the 2026 Severely Adverse scenario, this portfolio faces critical loss levels exceeding typical pre-provision earnings capacity. Immediate regulatory escalation, Tier 1 capital verification, and potential capital raise planning are warranted. Loss absorption at this level approaches systemic threshold."
	case "HIGH":
		return "Expected Credit Losses exceed normal provisioning ranges and would require drawing on capital reserves. Board-level Risk Committee escalation recommended. Covenant compliance monitoring and collateral re-appraisals should begin immediately. Monitor quarterly."
	case "MODERATE":
		return "Manageable under the Severely Adverse scenario, but provisioning above base-case is required. CRE LTV ratios and borrower DSCR coverage should be stress-tested individually. Capital buffer remains adequate; no immediate action required beyond enhanced monitoring."
	default:
		return "This portfolio demonstrates relative resilience under the 2026 Severely Adverse scenario. Losses fall within normal provisioning and would not require capital actions. Continue standard quarterly credit review and sensitivity analysis."
	}
}
