# Kizen Backend Engineering Notes

Personal reference log documenting how the HTTP transport layer, OpenAPI code generation, middleware, and validation work together in this codebase.

Entries use a `[0..n]` numbering scheme so new architectural notes and debugging insights can be appended over time without reorganizing earlier topics.

---

## [0] `oapi-codegen` Layers, `ServerInterfaceWrapper`, and Request/JSON Validation

### 1. Why There Are Multiple Wrappers Between `chi` and Your Handler

When `oapi-codegen` generates `apps/api/internal/transport/http/gen/api.gen.go` (configured by `apps/api/internal/transport/http/gen/cfg.yaml` with `chi-server: true` and `strict-server: true`), it generates **three** distinct interfaces/layers between raw HTTP (`net/http` + `chi`) and your business logic.

Understanding where each responsibility lives makes debugging status codes, panics, and `Content-Type` mismatches straightforward:

```text
HTTP Request
  │
  ▼
chi Router & Global Middleware
  (RequestID → RequestLog → Recoverer → CORS)
  │
  ▼
Route-Group Middleware (router.go)
  (/api/v1 → RequireAuth → RequireJSONBody on POST/PATCH)
  │
  ▼
[Layer 1] openapi.ServerInterfaceWrapper  ("operations" in router.go)
  • Implements plain http.HandlerFunc for every route
  • Extracts & parses chi path/query/header/cookie params (e.g. workspaceID UUID)
  • On param parse failure → calls ServerInterfaceWrapper.ErrorHandlerFunc
  │
  ▼
[Layer 2] *strictHandler  (returned by openapi.NewStrictHandler)
  • Implements openapi.ServerInterface
  • Decodes JSON request body via runtime.BindJSONBody
  • On decode failure → calls StrictHTTPServerOptions.RequestErrorHandlerFunc
  • Calls your StrictServerInterface method
  • Serializes typed ResponseObject (or calls ResponseErrorHandlerFunc on error)
  │
  ▼
[Layer 3] openapi.StrictServerInterface  (server in server.go)
  • Embeds HealthHandler + WorkspaceHandler
  • Receives typed request structs + context.Context (no raw http.ResponseWriter)
  • Returns typed response objects (e.g. CreateWorkspace201JSONResponse)
```

#### Layer-by-layer breakdown

1. **`StrictServerInterface` (`apps/api/internal/transport/http/server.go`)**
   * `NewServer` returns a `server` struct embedding `handler.HealthHandler` and `handler.WorkspaceHandler`.
   * Methods take `(ctx context.Context, req <Op>RequestObject)` and return `(<Op>ResponseObject, error)`.
   * Handlers never touch `http.ResponseWriter` or manually `json.Marshal` responses—returning `httpx.BadRequest(...)` or `openapi.CreateWorkspace201JSONResponse(...)` keeps handlers focused on domain mapping.

2. **`*strictHandler` (`NewStrictHandler` in `api.gen.go`)**
   * `openapi.NewStrictHandler(cfg.Server, nil)` wraps your `StrictServerInterface` and returns an `openapi.ServerInterface`.
   * Inside `strictHandler.CreateWorkspace(w, r)`, generated code calls `runtime.BindJSONBody(r, &body)` before calling `WorkspaceHandler.CreateWorkspace`.
   * If `BindJSONBody` fails, `strictHandler` calls `RequestErrorHandlerFunc`. With `NewStrictHandler` (as opposed to `NewStrictHandlerWithOptions`), the default `RequestErrorHandlerFunc` is hardcoded to:
     ```go
     http.Error(w, err.Error(), http.StatusBadRequest)
     ```
     Notice this writes `400` with `text/plain`, **not** RFC 9457 `application/problem+json`.

3. **`ServerInterfaceWrapper` (`operations` in `apps/api/internal/transport/http/router.go`)**
   * Look closely at the method signatures on `openapi.ServerInterface`:
     * Parameterless endpoints already match `http.HandlerFunc`:
       * `GetHealth(w http.ResponseWriter, r *http.Request)`
       * `HeadHealth(w http.ResponseWriter, r *http.Request)`
       * `ListWorkspaces(w http.ResponseWriter, r *http.Request)`
       * `CreateWorkspace(w http.ResponseWriter, r *http.Request)`
     * Parameterized endpoints do **not** match `http.HandlerFunc`:
       * `GetWorkspace(w http.ResponseWriter, r *http.Request, workspaceID WorkspaceID)`
   * Because `chi` routes expect `func(http.ResponseWriter, *http.Request)`, `router.go` constructs:
     ```go
     operations := openapi.ServerInterfaceWrapper{
         Handler: strict,
         ErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
             httpx.Write(w, r, http.StatusBadRequest, err.Error())
         },
     }
     ```
   * What `operations.GetWorkspace(w, r)` actually executes in `api.gen.go`:
     1. Reads `chi.URLParam(r, "workspaceID")`.
     2. Calls `runtime.BindStyledParameterWithOptions(...)` to parse/validate it as `WorkspaceID` (`uuid`).
     3. If parsing fails (for example `/api/v1/ws/not-a-uuid`), invokes `siw.ErrorHandlerFunc(w, r, &InvalidParamFormatError{...})`, which uses `httpx.Write` to send a `400 application/problem+json` response.
     4. Otherwise calls `siw.Handler.GetWorkspace(w, r, workspaceID)`.
   * For parameterless routes (`/healthz`, `GET /ws`, `POST /ws`), `ServerInterfaceWrapper` only runs `siw.HandlerMiddlewares` (currently empty) and forwards straight to `strict.<Method>(w, r)`—which is why `/healthz` in `router.go` calls `strict.GetHealth` and `strict.HeadHealth` directly.

---

### 2. Can `ServerInterfaceWrapper` (`operations`) Be Removed? Tradeoffs

Yes. Whether you keep or remove it depends on how much of `oapi-codegen`'s HTTP glue you want generated vs explicit in your own code.

| Approach | How it works | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **Keep `operations` with manual `chi` routes (current)** | `router.go` wires `chi` groups manually and passes `operations.<Method>` (or `strict.<Method>` when param-free). | • `oapi-codegen` automatically extracts & validates path, query, header, and cookie parameters (UUIDs, types, required flags).<br>• Custom `ErrorHandlerFunc` emits `httpx` RFC 9457 errors.<br>• Clean per-route `chi` middleware (`RequireAuth`, `RequireJSONBody`) and easy commenting/toggling of unfinished routes (`projects`, `tasks`). | • Adds an extra wrapper struct (`operations`) inside `NewRouter`.<br>• Parameterless routes (`ListWorkspaces`, `CreateWorkspace`) pass through `operations` unnecessarily unless called via `strict.*`. |
| **Remove `operations`, write manual `http.HandlerFunc` adapters** | Call `strict.ListWorkspaces` / `strict.CreateWorkspace` directly; write a small adapter for `GetWorkspace` that reads `chi.URLParam(r, "workspaceID")`, parses UUID, calls `httpx.Write` on error, and calls `strict.GetWorkspace(w, r, id)`. | • Zero generated `ServerInterfaceWrapper` indirection.<br>• Every line of routing/param binding is explicit and easy to step through in a debugger. | • You have to hand-write parameter extraction, UUID/type parsing, and `httpx.Write` 400 errors for every future parameterized endpoint (`projectID`, `taskID`, query params).<br>• Parameter rules can drift from OpenAPI spec if changed in YAML. |
| **Remove manual `operations`, use `openapi.HandlerWithOptions`** | Let `oapi-codegen` register every route onto your `chi.Mux` (`HandlerWithOptions` creates `ServerInterfaceWrapper` internally). | • Routes and path templates in `chi` can never drift from the OpenAPI spec. | • Loses explicit route-by-route control in `router.go`: unfinished routes cannot be commented out in Go without filtering them in `cfg.yaml` (`include-tags`), and route-group middleware (`RequireAuth` on `/api/v1` vs public `/healthz`, `RequireJSONBody` only on `POST`/`PATCH`) becomes awkward to express cleanly. |

**Takeaway:** `operations` is lightweight and pays for itself as soon as routes have path/query/header parameters (`{workspaceID}`, `{projectID}`, `{taskID}`), while keeping manual `chi` route registration preserves clean middleware grouping.

---

### 3. Case Study: Why `TestWorkspaceValidation` Fails After Switching to Standard `NewStrictHandler` & Default JSON Decoding

When `strictJSONCodec` was removed and `router.go` was switched from `NewStrictHandlerWithOptions` to `openapi.NewStrictHandler(cfg.Server, nil)`, three subtests in `TestWorkspaceValidation` (`apps/api/internal/transport/http/handler/workspace_test.go`) began failing. Each failure pinpoints a specific boundary in Go's HTTP/JSON stack:

#### Failure 1: Unknown JSON fields (`owner_id` in request body)
* **Input:** `POST /api/v1/ws` with `{"name":"Studio","default_hourly_rate":0,"owner_id":"bob"}`
* **Expected:** `400` (`application/problem+json`)
* **Observed:** `500` (panic recovered by `chimw.Recoverer`)
* **Why it happens:**
  1. `strictHandler.CreateWorkspace` calls `runtime.BindJSONBody(r, &body)`, which uses `oapi-codegen/runtime`'s default JSON codec (`StdJSONCodec` → standard `encoding/json`).
  2. Standard `encoding/json.Unmarshal` silently ignores struct fields it does not recognize unless `dec.DisallowUnknownFields()` is explicitly configured.
  3. Because decoding succeeds, `WorkspaceHandler.CreateWorkspace` proceeds and calls `h.service.Create(...)`.
  4. `TestWorkspaceValidation` intentionally initializes the handler with `service.NewWorkspaceService(nil)` (a `nil` repository) to test transport/domain validation before persistence. `WorkspaceService.Create` passes domain validation (`name` and `hourly_rate` are valid) and dereferences `s.repository.Create(...)` on `nil`, panicking. `chimw.Recoverer` catches the panic and returns `500`.

#### Failure 2: Trailing garbage after the first JSON object
* **Input:** `POST /api/v1/ws` with `{"name":"Studio","default_hourly_rate":0} {}`
* **Expected:** `400` (`application/problem+json`)
* **Observed:** `500` (panic recovered by `chimw.Recoverer`)
* **Why it happens:**
  1. `json.NewDecoder(r.Body).Decode(&body)` reads one complete JSON value from the stream and returns `nil`, leaving the second `{}` unread in `r.Body`.
  2. Unless you attempt a second decode (or check for trailing non-whitespace bytes) and require `io.EOF`, trailing tokens are ignored.
  3. Just like Failure 1, the request reaches `WorkspaceService.Create` with a `nil` repository and panics → `500`.

#### Failure 3: Request body exceeding `MaxJSONBodyBytes` (64 KiB)
* **Input:** `POST /api/v1/ws` with `64 KiB + 1` bytes of spaces
* **Expected:** `413 Payload Too Large` (`application/problem+json`)
* **Observed:** `400` (`text/plain`)
* **Why it happens:**
  1. `middleware.RequireJSONBody` (`apps/api/internal/transport/http/middleware/body.go`) intentionally does **not** buffer or pre-read `r.Body` itself; it wraps `r.Body = http.MaxBytesReader(w, r.Body, MaxJSONBodyBytes)` so the body is read in a single pass during JSON decoding.
  2. When `runtime.BindJSONBody` reads past 64 KiB, `http.MaxBytesReader` aborts the read with `*http.MaxBytesError`.
  3. `strictHandler.CreateWorkspace` catches that error from `BindJSONBody` and passes it to `sh.options.RequestErrorHandlerFunc`.
  4. `openapi.NewStrictHandler` uses a default `RequestErrorHandlerFunc` that ignores the error type, writes `http.StatusBadRequest` (`400`), and calls `http.Error` (`text/plain; charset=utf-8`).
  5. To return `413` and `application/problem+json`, something in the pipeline has to either:
     * Inspect `errors.AsType[*http.MaxBytesError](err)` inside `StrictHTTPServerOptions.RequestErrorHandlerFunc` (via `NewStrictHandlerWithOptions`) and call `httpx.Write`, **or**
     * Enforce the body read/size check earlier in middleware or a custom decoder wrapper before `NewStrictHandler` sees it.

---

### 4. Quick Debugging Checklist: "Which Layer Sent This Error?"

When debugging an unexpected HTTP status code or `Content-Type` in this codebase, trace responses by signature:

| Symptom | Likely Owner | Where to Look |
| :--- | :--- | :--- |
| `401` or `415` in `application/problem+json` | Auth or body middleware | `middleware/authn.go`, `middleware/body.go` (`httpx.Write`) |
| `400` `application/problem+json` on bad path/query param (e.g. bad UUID) | `ServerInterfaceWrapper.ErrorHandlerFunc` | `router.go` (`operations` struct) |
| `400` `text/plain` on JSON body error | `NewStrictHandler` default `RequestErrorHandlerFunc` | `router.go` (`NewStrictHandler` vs `NewStrictHandlerWithOptions`) & `api.gen.go` (`BindJSONBody`) |
| `400` / `404` `application/problem+json` on valid JSON | Domain / Handler logic | `handler/*.go` (`httpx.BadRequest`, `httpx.NotFound`) |
| `500` `text/plain` or empty body with stack trace in logs | Unhandled panic caught by `chimw.Recoverer` | Check server log stack trace (often `nil` dependency or nil pointer in handler/service) |
| `500` `text/plain` from `ResponseErrorHandlerFunc` | Handler returned non-nil `error` (e.g. DB error) | `handler/*.go` returning `nil, fmt.Errorf(...)` into `NewStrictHandler` default `ResponseErrorHandlerFunc` |
