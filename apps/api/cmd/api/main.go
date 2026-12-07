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
	projectrepo "github.com/samsraina/kizen/internal/adapters/repository/postgres/project"
	taskrepo "github.com/samsraina/kizen/internal/adapters/repository/postgres/task"
	postgres "github.com/samsraina/kizen/internal/adapters/repository/postgres/workspace"
	project "github.com/samsraina/kizen/internal/application/project"
	task "github.com/samsraina/kizen/internal/application/task"
	application "github.com/samsraina/kizen/internal/application/workspace"
	httptransport "github.com/samsraina/kizen/internal/transport/http"
	"github.com/samsraina/kizen/internal/transport/http/middleware"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stderr, nil))

	slog.SetDefault(logger)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if err := run(ctx, logger); err != nil {
		logger.Error("API server failed", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, logger *slog.Logger) error {
	cookieName := cmp.Or(os.Getenv("AUTH_SESSION_COOKIE_NAME"), "better-auth.session_token")
	verifier, err := betterauth.New(os.Getenv("AUTH_INTERNAL_URL"), cookieName)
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
	workspaces := application.NewService(postgres.NewRepository(pool))
	projects := project.NewService(projectrepo.NewRepository(pool))
	tasks := task.NewService(taskrepo.NewRepository(pool))
	router, err := httptransport.NewRouter(httptransport.RouterConfig{
		WebOrigin:   os.Getenv("TRUSTED_ORIGIN"),
		RequireAuth: middleware.NewAuthentication(auth, logger.With("component", "authentication")).Require,
		Server:      httptransport.NewServer(workspaces, projects, tasks, func(ctx context.Context) error { return pingDatabase(ctx, pool.Ping) }),
	})
	if err != nil {
		return fmt.Errorf("configure router: %w", err)
	}
	return serve(ctx, router, logger)
}

func pingDatabase(ctx context.Context, ping func(context.Context) error) error {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	return ping(ctx)
}

func serve(ctx context.Context, router http.Handler, logger *slog.Logger) error {
	server := &http.Server{
		Addr:              os.Getenv("API_ADDR"),
		Handler:           router,
		ErrorLog:          slog.NewLogLogger(logger.Handler(), slog.LevelError),
		ReadHeaderTimeout: 5 * time.Second,
	}
	stopped := make(chan error, 1)
	go func() {
		fmt.Printf("API server listening on %s\n", server.Addr)
		stopped <- server.ListenAndServe()
	}()

	select {
	case err := <-stopped:
		return err
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		return server.Shutdown(shutdownCtx)
	}
}
