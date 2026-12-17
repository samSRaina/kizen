package main

import (
	"cmp"
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/samsraina/kizen/internal/adapters/authn/betterauth"
	"github.com/samsraina/kizen/internal/adapters/repository/postgres"
	"github.com/samsraina/kizen/internal/service"

	httptransport "github.com/samsraina/kizen/internal/transport/http"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

var logLevel = os.Getenv("LOG_LEVEL")
var serverAddr = os.Getenv("API_ADDR")
var trustedOrigin = os.Getenv("TRUSTED_ORIGIN")
var cookieName = cmp.Or(os.Getenv("AUTH_SESSION_COOKIE_NAME"), "better-auth.session_token")
var authServer = os.Getenv("AUTH_INTERNAL_URL")

func main() {
	var level slog.LevelVar

	// Level Logging
	logger := slog.New(slog.NewJSONHandler(os.Stderr, &slog.HandlerOptions{Level: &level}))
	if err := level.UnmarshalText([]byte(cmp.Or(logLevel, "INFO"))); err != nil {
		logger.Error("Invalid LOG_LEVEL", "error", err)
		os.Exit(1)
	}
	slog.SetDefault(logger)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if err := run(ctx, logger); err != nil {
		logger.Error("API server failed", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, logger *slog.Logger) error {
	verifier, err := betterauth.New(authServer, cookieName)
	if err != nil {
		return fmt.Errorf("configure session verifier: %w", err)
	}
	auth := middleware.NewCookieSession(cookieName, verifier)

	pool, err := pgxpool.New(ctx, "")
	if err != nil {
		return fmt.Errorf("configure PostgreSQL pool: %w", err)
	}
	defer pool.Close()

	if err := pingDatabase(ctx, pool.Ping); err != nil {
		return fmt.Errorf("connect to PostgreSQL: %w", err)
	}

	workspaces := service.NewWorkspaceService(postgres.NewWorkspaceRepository(pool))
	projects := service.NewService(postgres.NewRepository(pool))
	tasks := postgres.NewTaskRepository(pool)
	stints := service.NewStintService(postgres.NewStintRepository(pool))

	router, err := httptransport.NewRouter(httptransport.RouterConfig{
		Logger:      logger,
		WebOrigin:   trustedOrigin,
		RequireAuth: middleware.NewAuthentication(auth, logger.With("component", "authentication")).Require,
		Server:      httptransport.NewServer(workspaces, projects, service.NewTaskService(tasks), stints, func(ctx context.Context) error { return pingDatabase(ctx, pool.Ping) }),
	})

	if err != nil {
		return fmt.Errorf("configure router: %w", err)
	}

	workerCtx, cancel := context.WithCancel(ctx)
	done := make(chan struct{})
	go func() {
		defer close(done)
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-workerCtx.Done():
				return
			case <-ticker.C:
				sweep, stop := context.WithTimeout(workerCtx, 10*time.Second)
				err := tasks.Expire(sweep)
				stop()
				if err != nil && workerCtx.Err() == nil {
					logger.ErrorContext(workerCtx, "expire inactive stints", "error", err)
				}
			}
		}
	}()
	err = serve(ctx, router, logger)
	cancel()
	<-done
	return err
}

func pingDatabase(ctx context.Context, ping func(context.Context) error) error {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	return ping(ctx)
}

func serve(ctx context.Context, router http.Handler, logger *slog.Logger) error {
	server := &http.Server{
		Addr:              serverAddr,
		Handler:           router,
		ErrorLog:          slog.NewLogLogger(logger.Handler(), slog.LevelError),
		ReadHeaderTimeout: 5 * time.Second,
	}
	stopped := make(chan error, 1)
	go func() {
		logger.Info("Starting API server", "addr", server.Addr)
		stopped <- server.ListenAndServe()
	}()

	select {
	case err := <-stopped:
		return err
	case <-ctx.Done():
		logger.Info("Shutting down API server")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		return server.Shutdown(shutdownCtx)
	}
}
