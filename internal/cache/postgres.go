// Package cache provides a PostgreSQL-backed store for FRED API responses.
//
// Schema (auto-migrated on startup):
//
//	fred_cache(series_id TEXT PK, data JSONB, fetched_at TIMESTAMPTZ)
//
// Maintenance: run pg_repack periodically to reclaim bloat from UPSERT churn:
//
//	pg_repack -t fred_cache -d $DATABASE_URL
package cache

import (
	"context"
	"encoding/json"
	"fmt"
	"market-stress-monitor/internal/fred"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Cache wraps a pgxpool.Pool with get/set helpers keyed by FRED series ID.
type Cache struct {
	pool *pgxpool.Pool
}

// New connects to Postgres and auto-migrates the cache table.
func New(connString string) (*Cache, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, connString)
	if err != nil {
		return nil, fmt.Errorf("pgxpool.New: %w", err)
	}

	c := &Cache{pool: pool}
	if err := c.migrate(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("migrate: %w", err)
	}
	return c, nil
}

func (c *Cache) migrate(ctx context.Context) error {
	_, err := c.pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS fred_cache (
			series_id  TEXT PRIMARY KEY,
			data       JSONB        NOT NULL,
			fetched_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
		);
		CREATE INDEX IF NOT EXISTS idx_fred_cache_fetched_at ON fred_cache (fetched_at);
	`)
	return err
}

// Get returns cached observations if they exist and are fresher than maxAge.
// Returns (obs, fetchedAt, true) on hit; (nil, zero, false) on miss or stale.
func (c *Cache) Get(ctx context.Context, seriesID string, maxAge time.Duration) ([]fred.Observation, time.Time, bool) {
	var raw []byte
	var fetchedAt time.Time
	err := c.pool.QueryRow(ctx,
		`SELECT data, fetched_at FROM fred_cache WHERE series_id = $1`,
		seriesID,
	).Scan(&raw, &fetchedAt)
	if err != nil {
		return nil, time.Time{}, false
	}
	if time.Since(fetchedAt) > maxAge {
		return nil, fetchedAt, false
	}
	var obs []fred.Observation
	if err := json.Unmarshal(raw, &obs); err != nil {
		return nil, time.Time{}, false
	}
	return obs, fetchedAt, true
}

// Set upserts observations for seriesID.
func (c *Cache) Set(ctx context.Context, seriesID string, obs []fred.Observation) error {
	raw, err := json.Marshal(obs)
	if err != nil {
		return fmt.Errorf("marshal %s: %w", seriesID, err)
	}
	_, err = c.pool.Exec(ctx, `
		INSERT INTO fred_cache (series_id, data, fetched_at)
		VALUES ($1, $2, NOW())
		ON CONFLICT (series_id) DO UPDATE
		  SET data = EXCLUDED.data, fetched_at = EXCLUDED.fetched_at
	`, seriesID, raw)
	return err
}

// Close releases the connection pool.
func (c *Cache) Close() { c.pool.Close() }
