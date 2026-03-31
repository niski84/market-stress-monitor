package api

import (
	"context"
	"encoding/json"
	"log"
	"market-stress-monitor/internal/cache"
	"market-stress-monitor/internal/fred"
	"market-stress-monitor/internal/stress"
	"net/http"
	"time"
)

const cacheTTL = 6 * time.Hour

// Server holds shared dependencies for all handlers.
type Server struct {
	fred  *fred.Client
	cache *cache.Cache
}

// NewServer constructs an API server.
func NewServer(fredClient *fred.Client, pgCache *cache.Cache) *Server {
	return &Server{fred: fredClient, cache: pgCache}
}

// DataPoint is a single chart observation for the frontend.
type DataPoint struct {
	Date  string  `json:"date"`
	Value float64 `json:"value"`
}

// ── Health ────────────────────────────────────────────────────────────────────

func HandleHealth(w http.ResponseWriter, r *http.Request) {
	respond(w, map[string]string{"status": "ok", "service": "market-stress-monitor"}, http.StatusOK)
}

// ── GET /api/v1/tech-hiring ────────────────────────────────────────────────────
//
// Returns IHLIDXUSTPSOFTDEVE observations with a 12-week moving average and
// momentum classification (Recovering / Stable / Cooling).

func (s *Server) HandleTechHiring(w http.ResponseWriter, r *http.Request) {
	const seriesID = "IHLIDXUSTPSOFTDEVE"
	const limit = 78 // ~18 months of weekly data

	obs, err := s.fetchCached(r.Context(), seriesID, limit)
	if err != nil {
		log.Printf("[API] tech-hiring: %v", err)
		respondErr(w, err.Error(), http.StatusBadGateway)
		return
	}

	pts := toPoints(obs)
	ma12 := computeMA(pts, 12)

	var momentum string
	if len(pts) >= 12 {
		cur := pts[len(pts)-1].Value
		switch {
		case cur > ma12*1.02:
			momentum = "Recovering"
		case cur < ma12*0.98:
			momentum = "Cooling"
		default:
			momentum = "Stable"
		}
	} else {
		momentum = "Stable"
	}

	respond(w, map[string]any{
		"series_id": seriesID,
		"current":   lastVal(pts),
		"date":      lastDate(pts),
		"ma_3month": ma12,
		"momentum":  momentum,
		"data":      pts,
		"note":      "Index base: Feb 2020 = 100. Weekly, seasonally adjusted. Source: Indeed via FRED.",
	}, http.StatusOK)
}

// ── GET /api/v1/stress-scenarios ──────────────────────────────────────────────
//
// Returns the static 2026 scenario parameters and all loan type definitions.

func (s *Server) HandleStressScenarios(w http.ResponseWriter, r *http.Request) {
	respond(w, map[string]any{
		"scenarios":  []stress.Scenario{stress.SeverelyAdverse2026},
		"loan_types": stress.LoanTypes,
	}, http.StatusOK)
}

// ── POST /api/v1/stress-test ──────────────────────────────────────────────────
//
// Calculates ECL for the supplied portfolio under the 2026 Severely Adverse scenario.
// Body: { "portfolio_billions": 10, "loan_type_key": "ci", "custom_pd": 0.09 }

func (s *Server) HandleStressTest(w http.ResponseWriter, r *http.Request) {
	var input stress.CalculateInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		respondErr(w, "invalid body: "+err.Error(), http.StatusBadRequest)
		return
	}
	if input.PortfolioBillions <= 0 {
		respondErr(w, "portfolio_billions must be > 0", http.StatusBadRequest)
		return
	}
	log.Printf("[API] stress-test portfolio=%.1fB loan=%s", input.PortfolioBillions, input.LoanTypeKey)
	result := stress.Calculate(input)
	respond(w, result, http.StatusOK)
}

// ── GET /api/v1/industry-momentum ─────────────────────────────────────────────
//
// Returns month-over-month employment momentum for Information (USINFO) and
// Financial Activities (USFIRE) — the two sectors highlighted in the 2026 data.

func (s *Server) HandleIndustryMomentum(w http.ResponseWriter, r *http.Request) {
	type sector struct {
		key      string
		name     string
		seriesID string
	}
	sectors := []sector{
		{"information",          "Information",          "USINFO"},
		{"financial_activities", "Financial Activities", "USFIRE"},
	}

	type result struct {
		Key       string      `json:"key"`
		Name      string      `json:"name"`
		SeriesID  string      `json:"series_id"`
		Current   float64     `json:"current"`
		Date      string      `json:"date"`
		NetChange float64     `json:"net_change"`  // MoM, thousands
		Trend3M   float64     `json:"trend_3m"`    // avg MoM, last 3 months
		Label     string      `json:"label"`
		Data      []DataPoint `json:"data"`
	}

	var out []result
	for _, sec := range sectors {
		obs, err := s.fetchCached(r.Context(), sec.seriesID, 16)
		if err != nil {
			log.Printf("[API] industry-momentum %s: %v", sec.seriesID, err)
			continue
		}
		pts := toPoints(obs)
		if len(pts) < 2 {
			continue
		}
		last := pts[len(pts)-1]
		prev := pts[len(pts)-2]
		netChange := last.Value - prev.Value

		var trend3M float64
		if len(pts) >= 4 {
			for i := len(pts) - 3; i < len(pts); i++ {
				trend3M += pts[i].Value - pts[i-1].Value
			}
			trend3M /= 3
		}

		label := momentumLabel(trend3M)

		out = append(out, result{
			Key:       sec.key,
			Name:      sec.name,
			SeriesID:  sec.seriesID,
			Current:   last.Value,
			Date:      last.Date,
			NetChange: netChange,
			Trend3M:   trend3M,
			Label:     label,
			Data:      pts,
		})
	}

	respond(w, map[string]any{
		"sectors": out,
		"as_of":   time.Now().Format(time.RFC3339),
		"unit":    "thousands of employees, seasonally adjusted",
	}, http.StatusOK)
}

// ── helpers ───────────────────────────────────────────────────────────────────

func (s *Server) fetchCached(ctx context.Context, seriesID string, limit int) ([]fred.Observation, error) {
	if obs, _, ok := s.cache.Get(ctx, seriesID, cacheTTL); ok {
		log.Printf("[CACHE] hit: %s", seriesID)
		return obs, nil
	}
	log.Printf("[CACHE] miss: %s — fetching from FRED", seriesID)
	obs, err := s.fred.FetchSeries(seriesID, limit)
	if err != nil {
		return nil, err
	}
	if cerr := s.cache.Set(ctx, seriesID, obs); cerr != nil {
		log.Printf("[CACHE] write %s: %v", seriesID, cerr)
	}
	return obs, nil
}

// toPoints converts FRED observations (desc order) to chronological DataPoints.
func toPoints(obs []fred.Observation) []DataPoint {
	pts := make([]DataPoint, 0, len(obs))
	for i := len(obs) - 1; i >= 0; i-- {
		v, err := fred.ParseFloat(obs[i].Value)
		if err != nil {
			continue
		}
		pts = append(pts, DataPoint{Date: obs[i].Date, Value: v})
	}
	return pts
}

func computeMA(pts []DataPoint, window int) float64 {
	n := len(pts)
	if n == 0 {
		return 0
	}
	if window > n {
		window = n
	}
	sum := 0.0
	for _, p := range pts[n-window:] {
		sum += p.Value
	}
	return sum / float64(window)
}

func lastVal(pts []DataPoint) float64 {
	if len(pts) == 0 {
		return 0
	}
	return pts[len(pts)-1].Value
}

func lastDate(pts []DataPoint) string {
	if len(pts) == 0 {
		return ""
	}
	return pts[len(pts)-1].Date
}

func momentumLabel(trend3M float64) string {
	switch {
	case trend3M > 30:
		return "Expanding"
	case trend3M > 5:
		return "Growing"
	case trend3M > -5:
		return "Flat"
	case trend3M > -15:
		return "Contracting"
	default:
		return "Declining"
	}
}

func respond(w http.ResponseWriter, payload any, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(payload) //nolint:errcheck
}

func respondErr(w http.ResponseWriter, msg string, status int) {
	respond(w, map[string]string{"error": msg}, status)
}
