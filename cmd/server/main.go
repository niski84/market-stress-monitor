package main

import (
	"fmt"
	"log"
	"market-stress-monitor/internal/api"
	"market-stress-monitor/internal/cache"
	"market-stress-monitor/internal/fred"
	"net/http"
	"os"
	"time"
)

func main() {
	fredKey := os.Getenv("FRED_API_KEY")
	if fredKey == "" {
		log.Fatal("FRED_API_KEY environment variable is required")
	}
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL environment variable is required")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	// In dev: point FRONTEND_DIR at frontend/dist after running `npm run build`.
	// In prod: same — the binary is co-located with frontend/dist/.
	frontendDir := os.Getenv("FRONTEND_DIR")
	if frontendDir == "" {
		frontendDir = "./frontend/dist"
	}

	fredClient := fred.NewClient(fredKey, 15*time.Second)

	pgCache, err := cache.New(dbURL)
	if err != nil {
		log.Fatalf("postgres cache: %v", err)
	}
	defer pgCache.Close()

	srv := api.NewServer(fredClient, pgCache)

	mux := http.NewServeMux()

	// API — Go 1.22 method-prefixed patterns
	mux.HandleFunc("GET /api/v1/health",            api.HandleHealth)
	mux.HandleFunc("GET /api/v1/tech-hiring",        srv.HandleTechHiring)
	mux.HandleFunc("GET /api/v1/stress-scenarios",   srv.HandleStressScenarios)
	mux.HandleFunc("POST /api/v1/stress-test",       srv.HandleStressTest)
	mux.HandleFunc("GET /api/v1/industry-momentum",  srv.HandleIndustryMomentum)

	// Frontend static files — served from frontend/dist/ (built by Vite)
	fs := os.DirFS(frontendDir)
	mux.Handle("/", http.FileServer(http.FS(fs)))

	addr := fmt.Sprintf(":%s", port)
	log.Printf("[SERVER] Market Stress Monitor — http://localhost%s", addr)
	log.Printf("[SERVER] Frontend from: %s", frontendDir)
	if err := http.ListenAndServe(addr, mux); err != nil {
		log.Fatalf("[SERVER] Fatal: %v", err)
	}
}
