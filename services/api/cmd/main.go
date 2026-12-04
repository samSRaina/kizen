package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/samSRaina/kizen/api/internal/adapter/auth/dev"
	"github.com/samSRaina/kizen/api/internal/adapter/auth/jwt"
	"github.com/samSRaina/kizen/api/internal/adapter/auth/union"
	repoPostgres "github.com/samSRaina/kizen/api/internal/adapter/repository/postgres"
	appProject "github.com/samSRaina/kizen/api/internal/application/project"
	appTask "github.com/samSRaina/kizen/api/internal/application/task"
	appTrack "github.com/samSRaina/kizen/api/internal/application/track"
	appWorkspace "github.com/samSRaina/kizen/api/internal/application/workspace"
	"github.com/samSRaina/kizen/api/internal/domain/auth"
	transportHTTP "github.com/samSRaina/kizen/api/internal/transport/http"
	"github.com/samSRaina/kizen/api/internal/transport/http/handler"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}))

	ctx := context.Background()

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgres://postgres:postgres@localhost:5432/kizen?sslmode=disable"
	}
	// Fall back from docker host "database:5432" to "localhost:5432" if running on host
	if _, err := os.Stat("/.dockerenv"); os.IsNotExist(err) {
		if strings.Contains(dbURL, "@database:5432") {
			dbURL = strings.Replace(dbURL, "@database:5432", "@localhost:5432", 1)
		}
	}

	pool, err := repoPostgres.NewPool(ctx, dbURL)
	if err != nil {
		logger.Error("failed to initialize postgresql connection pool", slog.Any("error", err))
		os.Exit(1)
	}
	defer pool.Close()

	logger.Info("connected to postgresql successfully")

	wsRepo := repoPostgres.NewRepository(pool)
	projectRepo := repoPostgres.NewProjectRepository(pool)
	taskRepo := repoPostgres.NewTaskRepository(pool)
	trackRepo := repoPostgres.NewTrackRepository(pool)

	wsService := appWorkspace.NewService(wsRepo, logger)
	projectService := appProject.NewService(projectRepo, logger)
	taskService := appTask.NewService(taskRepo, logger)
	trackService := appTrack.NewService(trackRepo, logger)

	wsHandler := handler.NewWorkspaceHandler(wsService)
	projectHandler := handler.NewProjectHandler(projectService)
	taskHandler := handler.NewTaskHandler(taskService)
	trackHandler := handler.NewTrackHandler(trackService)
	server := handler.NewServer(wsHandler, projectHandler, taskHandler, trackHandler)

	// Assemble Kubernetes-style Union authenticator chain
	var authHandlers []auth.Request

	// 1. Dev Authenticator (active in development or non-production environments)
	if os.Getenv("ENV") != "production" {
		devUser := os.Getenv("AUTH_DEV_USER_ID")
		if devUser == "" {
			devUser = "usr_dev"
		}
		authHandlers = append(authHandlers, dev.New(auth.UserID(devUser)))
		logger.Info("registered dev authenticator", slog.String("default_user", devUser))
	}

	// 2. JWT Authenticator (validates Better-Auth signed tokens against JWKS)
	jwksURL := os.Getenv("AUTH_JWKS_URL")
	if jwksURL == "" {
		jwksURL = "http://localhost:3000/api/auth/jwks"
	}
	// If AUTH_JWKS_URL is pointing to docker internal "web:3000" but we are running on host, fall back to localhost:3000
	if _, err := os.Stat("/.dockerenv"); os.IsNotExist(err) {
		if strings.Contains(jwksURL, "web:3000") {
			jwksURL = strings.Replace(jwksURL, "web:3000", "localhost:3000", 1)
		}
	}

	jwtAuth, err := jwt.NewAuthenticator(ctx, jwksURL)
	if err != nil {
		logger.Warn("jwks authenticator initialized in lazy mode", slog.Any("error", err), slog.String("jwks_url", jwksURL))
	} else {
		authHandlers = append(authHandlers, jwtAuth)
		logger.Info("registered jwt authenticator", slog.String("jwks_url", jwksURL))
	}

	unionAuth := union.New(authHandlers...)

	router := transportHTTP.NewRouter(transportHTTP.RouterConfig{
		Authenticator: unionAuth,
		Server:        server,
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	httpServer := &http.Server{
		Addr:         ":" + port,
		Handler:      router,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		logger.Info("starting HTTP server", slog.String("addr", httpServer.Addr))
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server listener encountered fatal error", slog.Any("error", err))
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	logger.Info("shutting down HTTP server gracefully")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		logger.Error("server forced to shutdown", slog.Any("error", err))
		os.Exit(1)
	}

	logger.Info("server exited cleanly")
}
