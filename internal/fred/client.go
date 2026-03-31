package fred

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"
)

// Client wraps the FRED API with a simple retry-safe HTTP client.
type Client struct {
	APIKey string
	http   *http.Client
}

// Observation is a single date+value pair from FRED.
type Observation struct {
	Date  string `json:"date"`
	Value string `json:"value"`
}

type fredResponse struct {
	Observations []Observation `json:"observations"`
}

func NewClient(apiKey string, timeout time.Duration) *Client {
	return &Client{
		APIKey: apiKey,
		http:   &http.Client{Timeout: timeout},
	}
}

// FetchSeries fetches up to limit observations for seriesID, returned in
// descending date order (most recent first) — caller reverses to chronological.
func (c *Client) FetchSeries(seriesID string, limit int) ([]Observation, error) {
	url := fmt.Sprintf(
		"https://api.stlouisfed.org/fred/series/observations?series_id=%s&api_key=%s&file_type=json&sort_order=desc&limit=%d",
		seriesID, c.APIKey, limit,
	)
	resp, err := c.http.Get(url)
	if err != nil {
		return nil, fmt.Errorf("fred fetch %s: %w", seriesID, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("fred %s: HTTP %d", seriesID, resp.StatusCode)
	}
	var result fredResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("fred decode %s: %w", seriesID, err)
	}
	return result.Observations, nil
}

// ParseFloat parses a FRED observation value; "." means missing.
func ParseFloat(s string) (float64, error) {
	if s == "." {
		return 0, fmt.Errorf("missing value")
	}
	return strconv.ParseFloat(s, 64)
}
