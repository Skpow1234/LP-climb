# LP Climb

[![ci](https://img.shields.io/github/actions/workflow/status/Skpow1234/LP-climb/ci.yml?label=ci&style=flat-square)](https://github.com/Skpow1234/LP-climb/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/Skpow1234/LP-climb?style=flat-square)](https://github.com/Skpow1234/LP-climb/releases/latest)
[![license](https://img.shields.io/github/license/Skpow1234/LP-climb?style=flat-square)](./LICENSE)
[![docs](https://img.shields.io/badge/api-swagger-85ea2d?style=flat-square&logo=swagger&logoColor=black)](https://lp-climb.onrender.com/docs)
![types](https://img.shields.io/badge/types-typescript-blue?style=flat-square)
![code style](https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square)

League-inspired **Ranked Climb** visualizations powered by your **GitHub contribution data** — rendered as a GitHub-tier style profile card, a compact badge, or an opt-in ladder. **SVG is the default README embed.** Raster PNG/WebP is available when a host strips SVG.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/theme-previews/assassin.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/theme-previews/rift.svg" />
  <img alt="LP Climb preview" src="docs/theme-previews/rift.svg" />
</picture>

## Table of contents

- [Live demo & docs](#live-demo--docs)
- [Quick start — pick a path](#quick-start--pick-a-path)
- [Visualization styles: card, badge, ladder](#visualization-styles-card-badge-ladder)
- [Recipes (copy-paste URLs)](#recipes-copy-paste-urls)
- [API reference](#api-reference)
- [Themes & customization](#themes--customization)
- [GitHub Action](#github-action)
- [Static demo site (GitHub Pages)](#static-demo-site-github-pages)
- [Self-host the API](#self-host-the-api)
- [Observability](#observability)
- [API compatibility & deprecation](#api-compatibility--deprecation)
- [Troubleshooting](#troubleshooting)
- [Project layout & contributing](#project-layout--contributing)

## Live demo & docs

- **Demo UI:** <https://skpow1234.github.io/LP-climb/> — type a username, pick a style/theme, get an embed URL.
- **Hosted API:** <https://lp-climb.onrender.com> (free tier; cold starts possible).
- **Interactive API docs:** <https://lp-climb.onrender.com/docs> — Swagger UI; "Try it out" works against the live API.
- **OpenAPI spec:** <https://lp-climb.onrender.com/openapi.json> — point your codegen at this.

### Demo UI notes

- Default flow: username → theme → **Copy README snippet** (SVG).
- Preview and export use the same format. Turn on **Preview raster** to inspect PNG before copying.
- The demo URL is **shareable**: the current form state is encoded into the page query string.
- **Top %** is derived from the LP scale (0–3999). It is not a GitHub-wide percentile.

## Quick start — pick a path

LP Climb is delivered three ways. Pick whichever matches what you're trying to embed.

| Path | Best for | Cost | Setup |
| --- | --- | --- | --- |
| **A. GitHub Action → `output` branch** | Profile READMEs (most popular) | Free (GitHub Actions minutes) | One workflow file |
| **B. Hosted API `<img src>`** | Any README, dashboard, or app | Free public service | Zero — just paste a URL |
| **C. Self-host the API** | Private dashboards, custom themes, high traffic | You pay for the host | Bun / Docker / Podman |

### A. Profile README via the Action

1. Add `.github/workflows/nightly.yml` (already in this repo) to your repository.
2. The workflow runs the action, generates SVGs into `dist/`, and pushes them to an `output` branch.
3. Embed the raw URLs in your `README.md`:

```html
<picture>
  <source media="(prefers-color-scheme: dark)"  srcset="https://raw.githubusercontent.com/<OWNER>/<REPO>/output/lp-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/<OWNER>/<REPO>/output/lp.svg" />
  <img alt="LP Climb" src="https://raw.githubusercontent.com/<OWNER>/<REPO>/output/lp.svg" />
</picture>
```

Full action reference: [GitHub Action](#github-action).

### B. Just paste an `<img>` URL

```html
<img alt="LP Climb"
     src="https://lp-climb.onrender.com/v1/render.svg?user=octocat&theme=rift&style=card" />
```

That's it — no auth, no token, embeddable from any origin (`Cross-Origin-Resource-Policy: cross-origin` is set on every render response).

### C. Run it yourself

```bash
git clone https://github.com/Skpow1234/LP-climb.git
cd LP-climb
cp .env.example .env          # set GITHUB_TOKEN
docker compose up --build     # API on http://localhost:3000
# or: podman compose up --build
```

Or without Docker — see [Self-host the API](#self-host-the-api).

## Visualization styles: card, badge, ladder

The same data, three views. Selected with the `style` query parameter.

| Style | What you get | Supports `vs` / `team`? | Default? |
| --- | --- | --- | --- |
| **`card`** | GitHub-style tier card (avatar, current tier badge, LP, streaks). Compact, README-friendly. | No — primary user only. `vs` / `team` return **400**. | ✅ default |
| **`badge`** | Small README badge: tier, division, and LP. Default canvas 320×64. | No — `vs` / `team` return **400**. | Opt in with `&style=badge` or `&preset=badge`. |
| **`ladder`** | Horizontal climb ladder with tier ticks, animated marker(s), and per-climber LP badges. | Yes — `vs` (1v1) or `team` (up to 5 extras). | Opt in with `&style=ladder`. |

```text
# Card (default)
https://lp-climb.onrender.com/v1/render.svg?user=octocat&theme=rift

# Ladder, single user
https://lp-climb.onrender.com/v1/render.svg?user=octocat&theme=rift&style=ladder

# Ladder, 1v1
https://lp-climb.onrender.com/v1/render.svg?user=octocat&vs=torvalds&theme=rift&style=ladder

# Ladder, team (up to 5 extras → 6 climbers total)
https://lp-climb.onrender.com/v1/render.svg?user=octocat&team=torvalds,gaearon,sindresorhus&theme=rift&style=ladder&preset=banner
```

**Top %** on the card is LP-derived: `Top 1%` means the climber is at the top of the 0–3999 LP scale, not that they outrank 99% of GitHub.

Scoring rows: **Commits** (contribution total), **Streak** (current consecutive days), **Best** (longest streak), **30d** (last 30 days), **Best day** (highest single day). LP starts at 800 and moves with daily activity.

## Recipes (copy-paste URLs)

Replace `<API_HOST>` with `lp-climb.onrender.com` (or your self-hosted host). All URLs accept the same theme + dimension + override params (see [Themes & customization](#themes--customization)).

### Vector (SVG)

```text
<API_HOST>/v1/render.svg?user=octocat&theme=rift                       # card, default size
<API_HOST>/v1/render.svg?user=octocat&theme=rift&style=ladder           # animated ladder
<API_HOST>/v1/render.svg?user=octocat&theme=rift&preset=banner          # named size preset
```

### Raster (PNG / WebP) — when a host strips SVG

```text
<API_HOST>/v1/render.png?user=octocat&theme=rift
<API_HOST>/v1/render.webp?user=octocat&theme=rift&quality=82            # default 82
```

AVIF and GIF stay available on the API and Action. They are slower to encode and a poor README default (Camo, file size, CPU). Prefer SVG.

```text
<API_HOST>/v1/render.avif?user=octocat&theme=rift&quality=55
<API_HOST>/v1/render.gif?user=octocat&theme=rift&style=ladder&frames=12&fps=8
```

GIF `frames` is clamped to 6–60, `fps` to 4–30. Defaults are 12 frames / 8 fps.

### 1v1 ladder

```text
<API_HOST>/v1/render.svg?user=octocat&vs=torvalds&theme=rift&style=ladder
```

### Team ladder (1 + up to 5 = 6 climbers)

```text
<API_HOST>/v1/render.svg?user=octocat&team=torvalds,gaearon,sindresorhus&theme=rift&style=ladder&preset=banner
```

`team` accepts up to **5** extra usernames (so **6 climbers total** including the primary). Combining `vs` and `team` returns `400`. Bump the canvas (e.g. `preset=banner` or `&height=400`) so all badges fit.

### Stats only (no image)

```text
<API_HOST>/v1/meta.json?user=octocat                                   # primary stats
<API_HOST>/v1/meta.json?user=octocat&vs=torvalds                       # + 1v1
<API_HOST>/v1/meta.json?user=octocat&team=torvalds,gaearon              # + team
```

### Raw contribution cells (for custom UIs)

```text
<API_HOST>/v1/github-contrib/octocat
```

Returns `{ user, fetchedAt, stale, days, cells: [{ x, y, date, count, level }, ...] }` and shares the SWR cache with the render endpoints — calling this warms render cache and vice versa.

## API reference

> **Browse interactively:** <https://lp-climb.onrender.com/docs> (Swagger UI). Every route, parameter, and response is documented there with a live "Try it out" panel. The raw OpenAPI 3 document is at [`/openapi.json`](https://lp-climb.onrender.com/openapi.json).

### Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /v1/render.svg` | Vector render. **Recommended README embed.** |
| `GET /v1/render.png` | Rasterized via resvg with bundled Inter. |
| `GET /v1/render.webp` | Smaller than PNG. `quality` 1–100 (default 82). |
| `GET /v1/render.avif` | Available; slower encode. Tight rate limit. `quality` default 55. |
| `GET /v1/render.gif` | Animated. Defaults `frames=12`, `fps=8`. Tight rate limit. |
| `GET /v1/meta.json` | JSON stats for the primary user (and optional `vs` / `team`). |
| `GET /v1/github-contrib/:user` | Normalized contribution cells. |
| `GET /v1/themes.json` | Theme catalog (live). |
| `GET /v1/presets.json` | Dimension preset catalog. |
| `GET /v1/healthz` | Liveness probe. |
| `GET /v1/metrics` | Prometheus text exposition (alias: `GET /metrics`). Disabled unless `METRICS_TOKEN` is set. |

Legacy unversioned aliases (`/render.svg`, `/render.png`, `/meta.json`, `/healthz`) are still served and emit `Deprecation` / `Sunset` / `Link` headers. See [API compatibility & deprecation](#api-compatibility--deprecation).

### Common query parameters

| Parameter | Where | Notes |
| --- | --- | --- |
| `user` | required, all render + meta routes | GitHub login (1–39 chars, no leading/trailing/double `-`). |
| `style` | `render.*` | `card` (default), `badge`, or `ladder`. Card and badge are primary-only. |
| `theme` | `render.*`, `meta.json` | One of the [theme ids](#themes). Defaults to `rift`. |
| `vs` | `render.*` (ladder), `meta.json` | Second GitHub login. Mutually exclusive with `team`. Card/badge requests return 400. |
| `team` | `render.*` (ladder), `meta.json` | Up to 5 comma-separated extra logins. Mutually exclusive with `vs`. |
| `width`, `height` | `render.*` | Card/ladder: `width` 500–2000, `height` 180–900. Badge: 200–800 × 40–160. Override `preset`. |
| `preset` | `render.*` | Named size — see `/v1/presets.json`. `preset=badge` selects the badge style. |
| Color overrides | `render.*` | Playground: `bg`, `frame`, `text`, `accent`. API still accepts `glow` and `tier_*` for compatibility. |
| `quality` | `render.webp`, `render.avif` | 1–100. |
| `frames`, `fps` | `render.gif` | 6–60 / 4–30. |

### Response semantics & caching

All render and meta responses share an in-memory **stale-while-revalidate LRU**:

- `Cache-Control: public, max-age=…, s-maxage=…, stale-while-revalidate=…` so a CDN can keep serving renders after a Render restart (the in-memory LRU does not).
- `ETag` on render / meta / `github-contrib` responses, with `304 Not Modified` support via `If-None-Match`
- `X-Cache: miss | hit | stale` — `stale` means cached value returned immediately while a background refresh runs.
- `X-Request-Id` — generated per request (or echoed from your proxy's `X-Request-Id` header).
- `Cross-Origin-Resource-Policy: cross-origin` on render + meta routes (configurable; see env vars).
- Rate-limit headers: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, plus `Retry-After` on 429.

Errors return a JSON body of the shape `{ "error": "<code>", "message": "<text>" }`:

- `400 bad_request` — Zod validation failure (bad query, `vs` + `team` combined, etc.).
- `429` — rate-limited; honor `Retry-After`.
- `5xx internal_error` / upstream codes from `GithubContribError` (e.g. unknown user, GitHub rate-limited).

## Themes & customization

### Themes

Built-in `theme` ids:

| Id | Name | Preview |
| --- | --- | --- |
| `rift` | Rift _(default)_ | [`docs/theme-previews/rift.svg`](docs/theme-previews/rift.svg) |
| `assassin` | Assassin | [`docs/theme-previews/assassin.svg`](docs/theme-previews/assassin.svg) |
| `mage` | Mage | [`docs/theme-previews/mage.svg`](docs/theme-previews/mage.svg) |
| `tank` | Tank | [`docs/theme-previews/tank.svg`](docs/theme-previews/tank.svg) |
| `support` | Support | [`docs/theme-previews/support.svg`](docs/theme-previews/support.svg) |
| `marksman` | Marksman | [`docs/theme-previews/marksman.svg`](docs/theme-previews/marksman.svg) |
| `mono` | Mono _(grayscale)_ | [`docs/theme-previews/mono.svg`](docs/theme-previews/mono.svg) |

Pull the live catalog with all colors: `GET /v1/themes.json`.

#### Suggested dark/light pairs

These pair well in a `<picture>` element when GitHub's preferred-color-scheme switches:

| Light source | Dark source |
| --- | --- |
| `rift` | `assassin` |
| `support` | `mage` |
| `marksman` | `tank` |
| `mono` | `mono` |

### Presets

Skip the `width`/`height` math — pass a `preset` (live list at `/v1/presets.json`):

| Preset | Dimensions |
| --- | --- |
| `readme` | 900 × 260 |
| `readme-wide` | 1100 × 280 |
| `readme-compact` | 720 × 200 |
| `profile` | 600 × 240 |
| `banner` | 1200 × 300 |
| `badge` | 320 × 64 (`style=badge`) |

Explicit `width` / `height` always override the preset.

### Color overrides ("champion select")

Any color in a theme can be overridden per-request. URL-encode `#` as `%23`:

```text
/v1/render.svg?user=octocat&theme=rift&accent=%23ff00aa&bg=%23000000&tier_challenger=%23ffd36b
```

- **Card colors:** `bg`, `frame`, `text`, `accent`
- **Compatibility:** `glow` and `tier_*` still work on the API.

### Regenerate the preview SVGs

```bash
bun run build            # build packages first (the script imports the dist outputs)
bun run theme-previews   # writes docs/theme-previews/*.svg
```

## GitHub Action

This is a Docker action (`runs.using: docker`, `Dockerfile.action`). It writes one or more card/badge/ladder files for the requested user. Default output is the current card theme, not a ladder.

### Inputs

| Input | Required | Default | Notes |
| --- | --- | --- | --- |
| `github_user_name` | yes | — | GitHub login to render. |
| `github_token` | no | `${{ github.token }}` | Used for the GraphQL contribution query. Read-only — `${{ github.token }}` is sufficient. |
| `outputs` | no | `dist/lp.svg?theme=rift` | Multiline list. Each line is `path/to/file.{svg,png,webp,avif,gif}?<query>`. |

### Supported query parameters

The output parser now accepts the same surface as the hosted API:

- **Theme + dims:** `theme`, `preset`, `width`, `height`
- **Style / climbers:** `style=card|badge|ladder`, `vs=login`, `team=a,b,c` (comma-separated; max 5; ladder only)
- **Color overrides:** `bg`, `frame`, `text`, `accent` (`#rrggbb`, URL-encode `#` as `%23`). `glow` / `tier_*` remain accepted.
- **Encoder tuning:** `quality` (webp/avif, 0–100), `frames` (gif, 6–60), `fps` (gif, 4–30)

### Example

```yaml
- uses: Skpow1234/LP-climb@v0.1.0
  with:
    github_user_name: ${{ github.repository_owner }}
    outputs: |
      dist/lp.svg?theme=rift&width=900&height=260
      dist/lp-dark.svg?theme=assassin&width=900&height=260
      dist/lp-ladder.svg?style=ladder&theme=rift&vs=torvalds&width=1200&height=300
      dist/lp-team.svg?style=ladder&theme=rift&team=torvalds,gaearon,tj&width=1200&height=300
      dist/lp-champion.svg?theme=rift&accent=%23ff2d55&bg=%23120015&width=900&height=260
      dist/lp.webp?theme=rift&quality=90&width=900&height=260
      dist/lp.gif?style=ladder&theme=rift&frames=24&fps=12&width=1200&height=300
```

`vs` and `team` are mutually exclusive and require `style=ladder`. Card and badge outputs fail if those params are set.

### Push the result to an `output` branch

The simplest way to embed in a profile README. The bundled `.github/workflows/nightly.yml` runs the action, then uses `crazy-max/ghaction-github-pages` with `target_branch: output` to push `dist/` to a long-lived `output` branch:

- Runs nightly at 03:00 UTC and on `workflow_dispatch`. It does not regenerate on every push to `main`.
- Default output is the current card (`rift`), a dark card (`assassin`), and a badge.
- Result files end up at `https://raw.githubusercontent.com/<OWNER>/<REPO>/output/lp.svg` etc.

For a one-off generation that uploads an artifact instead of pushing, use `.github/workflows/manual-run.yml`.

## Static demo site (GitHub Pages)

The repo includes a static demo (`packages/demo`) deployable to **GitHub Pages**. It does not call GitHub directly — it calls your hosted LP Climb API.

### Deploy

1. **Enable Pages:** Repo Settings → Pages → Source: GitHub Actions.
2. **Set an Actions variable:**
   - Name: `LP_CLIMB_API_BASE`
   - Value: your API base URL (e.g. `https://lp-climb.onrender.com`).
3. Pages waits for the `ci` workflow to succeed on `main` (or run the `pages` workflow manually).

The workflow lives at `.github/workflows/pages.yml`.

### Build statically (locally)

```bash
bun install
LP_CLIMB_API_BASE="https://lp-climb.onrender.com" \
  bun --cwd packages/demo run build:pages
# output: packages/demo/dist/
```

### Run the demo with hot reload (against a local API)

```bash
# terminal 1 — API
bun run dev

# terminal 2 — demo
bun run demo         # serves http://localhost:5173, talks to http://localhost:3000
```

## Self-host the API

### Local development

Bun is the runtime for local development, CI, and production images.

```bash
bun install
cp .env.example .env     # set GITHUB_TOKEN
bun run dev              # http://localhost:3000
```

Private contributions: set `GITHUB_TOKEN` to **your** PAT with `read:user` and request `user=<your-login>`. GitHub only includes private calendar days when the token belongs to the requested user. `GITHUB_INCLUDE_PRIVATE` defaults to true.

Sanity check:

```text
http://localhost:3000/v1/healthz
http://localhost:3000/docs
http://localhost:3000/v1/render.svg?user=octocat&theme=rift
http://localhost:3000/v1/render.svg?user=octocat&vs=torvalds&theme=assassin&style=ladder
http://localhost:3000/v1/render.gif?user=octocat&theme=rift&style=ladder&frames=18&fps=12
http://localhost:3000/v1/presets.json
http://localhost:3000/v1/github-contrib/octocat
```

### Docker

The production image is Bun (`Dockerfile`, also copied as `Dockerfile.api`). Compose builds that image (port 3000):

```bash
cp .env.example .env
docker compose up --build
# local alternative:
podman compose up --build
```

GitHub’s Action runner still builds `Dockerfile.action` with Docker. Release images publish from `.github/workflows/release.yml`. Production checklist: [`docs/prod.md`](docs/prod.md).

### Environment variables

All read by `packages/api/src/env.ts` (see [`.env.example`](.env.example) for a copy-paste template):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP listen port. |
| `HOST` | `0.0.0.0` | Bind address. |
| `GITHUB_TOKEN` | _(required)_ | Token for GitHub GraphQL contribution queries. Needs no scopes for public data. Use your own `read:user` PAT to include your private calendar. |
| `GITHUB_INCLUDE_PRIVATE` | `true` | Ask GitHub for restricted contribution counts. Private days appear only when the token owner is the requested user. |
| `METRICS_TOKEN` | _(unset)_ | When unset, `/metrics` and `/v1/metrics` return 404. Set a bearer token to enable scraping. |
| `REQUEST_TIMEOUT_MS` | `20000` | Fastify request/connection timeout. |
| `HEAVY_RASTER_RATE_LIMIT_MAX` | `20` | Per-window cap for GIF and AVIF. |
| `CACHE_TTL_SECONDS` | `43200` (12 h) | Legacy fallback fresh window. Used when a per-route TTL below is not set. |
| `CACHE_STALE_SECONDS` | `86400` (24 h) | Legacy fallback stale window. Used when a per-route stale window below is not set. |
| `CACHE_CONTRIB_TTL_SECONDS` | `43200` (12 h) | Fresh window for cached GitHub contribution payloads. Defaults to `CACHE_TTL_SECONDS`. |
| `CACHE_CONTRIB_STALE_SECONDS` | `86400` (24 h) | Stale window for cached GitHub contribution payloads. Defaults to `CACHE_STALE_SECONDS`. |
| `CACHE_SVG_TTL_SECONDS` | `43200` (12 h) | Fresh window for SVG renders. Defaults to `CACHE_TTL_SECONDS`. |
| `CACHE_SVG_STALE_SECONDS` | `86400` (24 h) | Stale window for SVG renders. Defaults to `CACHE_STALE_SECONDS`. |
| `CACHE_META_TTL_SECONDS` | `7200` (2 h) | Fresh window for `meta.json` responses. Shorter because they are cheap to recompute and more likely to be consumed programmatically. |
| `CACHE_META_STALE_SECONDS` | `21600` (6 h) | Stale window for `meta.json` responses. |
| `CACHE_RASTER_TTL_SECONDS` | `86400` (24 h) | Fresh window for PNG / WebP / AVIF renders. Longer because rasterization is more expensive. |
| `CACHE_RASTER_STALE_SECONDS` | `172800` (48 h) | Stale window for PNG / WebP / AVIF renders. |
| `CACHE_GIF_TTL_SECONDS` | `86400` (24 h) | Fresh window for GIF renders. Longest by default because GIF generation is the most CPU-expensive path. |
| `CACHE_GIF_STALE_SECONDS` | `259200` (72 h) | Stale window for GIF renders. |
| `CACHE_REFRESH_JITTER_MS` | `2500` | Best-effort per-key refresh staggering window for stale background revalidation across multiple API instances. Set `0` to disable. |
| `CACHE_INSTANCE_ID` | `<hostname>:<pid>` | Stable instance identifier used to derive deterministic refresh jitter. Set explicitly in multi-instance deployments if you want predictable replica identities. |
| `CACHE_MAX_ENTRIES` | `5000` | Per-cache entry cap. Acts as a secondary guardrail alongside the byte budgets below. |
| `CACHE_CONTRIB_MAX_BYTES` | `16777216` (16 MiB) | Approximate byte budget for cached GitHub contribution payloads + precomputed stats. |
| `CACHE_TEXT_MAX_BYTES` | `67108864` (64 MiB) | Approximate byte budget for cached SVG / JSON / Prometheus text responses. |
| `CACHE_BINARY_MAX_BYTES` | `134217728` (128 MiB) | Approximate byte budget for cached PNG / WebP / AVIF / GIF responses. |
| `RATE_LIMIT_MAX` | `120` | Requests per IP per window. |
| `RATE_LIMIT_TIME_WINDOW_SECONDS` | `60` | Rate-limit window. |
| `CORS_ALLOW_ORIGINS` | `*` | Comma-separated list, `*` for any, **empty string disables CORS**. |
| `CORS_ALLOW_CREDENTIALS` | `false` | CORS credentials flag. |
| `CROSS_ORIGIN_RESOURCE_POLICY` | `cross-origin` | One of `cross-origin` / `same-site` / `same-origin`. The default lets `<img src>` embeds work from any origin. |

### Browser usage / CORS

SVGs are easiest to use via `<img src>` (no preflight, no CORS). For `fetch()` from JS clients (typical of `meta.json`, `themes.json`, `presets.json`, `github-contrib/:user`), CORS is **on by default** — `Access-Control-Allow-Origin: *`, `GET`/`HEAD`/`OPTIONS`, and the following headers are exposed: `X-Cache`, `X-Request-Id`, `Deprecation`, `Sunset`, `Link`, `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, `Retry-After`. Lock down with `CORS_ALLOW_ORIGINS=https://a.example.com,https://b.example.com`, or disable entirely with `CORS_ALLOW_ORIGINS=` (empty).

## Observability

- **Request IDs.** Every response includes `X-Request-Id`; if your proxy/CDN sets one, the API honors it. Every log line carries `reqId`, `method`, `route`, `status`, and `durationMs`.
- **Metrics.** Disabled unless `METRICS_TOKEN` is set. Then scrape `GET /v1/metrics` (alias `/metrics`) with `Authorization: Bearer <token>`. Series include default process metrics plus:
  - `http_requests_total{method,route,status}`
  - `http_request_duration_seconds` (histogram)
  - `lp_climb_cache_events_total{kind,source}` — `kind` ∈ `contrib|render`, `source` ∈ `hit|stale|miss`
  - `lp_climb_github_fetch_total{result}` — `result` ∈ `success|error`
- **OpenTelemetry (zero-code opt-in).** Add `@opentelemetry/auto-instrumentations-node` to your runtime image and start with `NODE_OPTIONS="--require @opentelemetry/auto-instrumentations-node/register"`. The Fastify + HTTP instrumentations capture routes and propagate trace context automatically.
- **`/metrics` is locked down by default.** After this change the hosted API returns 404 until `METRICS_TOKEN` is configured.

## API compatibility & deprecation

The `/v1/...` namespace is the canonical surface. Breaking changes are introduced behind a new URL major (`/v2`, …) with at least a **90-day notice window**, during which the old route keeps responding and emits `Deprecation: true`, `Sunset: <date>`, and `Link: </v…/…>; rel="successor-version"` ([RFC 8594](https://datatracker.ietf.org/doc/html/rfc8594)).

The legacy unversioned routes (`/render.svg`, `/render.png`, `/meta.json`) are already deprecated and **sunset on 2027-06-30**. The previous 2026-12-31 date was nine days away and too short for existing README embeds. `/healthz` stays as a permanent alias so external probes don't break.

Full policy + sunset calendar: [`docs/api-compatibility.md`](docs/api-compatibility.md).

## Troubleshooting

- **Demo / preview shows nothing.** Open the generated SVG URL directly. If the response is JSON like `{"error": "...", "message": "..."}`, the API is returning an error (rate-limited, bad token, invalid username). The `error` code tells you which.
- **`GET /` returns 404.** That's expected — the root is not served. Use `/v1/healthz` for liveness or `/docs` for the UI.
- **Embedding into a third-party site is blocked.** Make sure the response includes `Cross-Origin-Resource-Policy: cross-origin` (it does by default). If you set `CROSS_ORIGIN_RESOURCE_POLICY=same-origin`, only the same origin can `<img src>` the response.
- **`vs` / `team` return 400.** Card and badge styles are primary-only. Add `&style=ladder`.
- **PNG/WebP labels missing.** Production images bundle Inter. If you built a custom image, keep `packages/svg-creator/fonts` and `LP_CLIMB_FONT_DIR`.
- **GIF takes forever.** Each frame is a full SVG → raster pass. Lower `frames` / `fps`, shrink dimensions, or cache the response.
- **Theme looks "transparent" on some backgrounds.** Every built-in theme has an explicit `bg`. If you've overridden it, set one yourself: `&bg=%23000000`.

## Project layout & contributing

```text
packages/
  api/             Fastify HTTP server. /v1/* routes, swagger UI, SWR LRU, rate limit.
  action/          GitHub Action runtime (Docker). Renders SVG/PNG to disk.
  core/            Pure stats: contribution → LP timeline, tier mapping, deltas.
  demo/            Static demo site (HTML/CSS/JS) + a tiny dev proxy server.
  github-contrib/  GitHub GraphQL fetch → normalized cells. Typed errors.
  svg-creator/     Card / ladder SVG renderer + raster encoders (resvg, sharp, gifenc).
  themes/          Theme catalog + getTheme/listThemes.
  types/           Shared TypeScript types.

docs/              api-compatibility.md, design.md, prod.md, theme-previews/*.svg
scripts/           generate-theme-previews.mjs, pin-action-image.mjs
.github/workflows/ ci.yml, pages.yml, release.yml, nightly.yml, manual-run.yml
```

### Common scripts

```bash
# Build everything
bun run build

# Run the API in dev (watch mode)
bun run dev

# Run all package tests (core stats/LP, API cache + coalescer, Action parser, SVG snapshots)
bun run test
bun --cwd packages/svg-creator test -- -u  # update SVG snapshots only

# Lint the API package (eslint v9 flat config; only @lp-climb/api has lint wired up)
bun run lint

# Regenerate docs/theme-previews/*.svg
bun run theme-previews

# Format
bun run format
```

### Releasing

Tag a release on `main` (`git tag v0.1.0 && git push origin v0.1.0`) to trigger `.github/workflows/release.yml`, which builds + pushes the Bun API and Action images to GHCR and attaches a digest-pinned `action.yml.pinned` to the GitHub Release. Digest commits are not pushed back to `main`. Detailed checklist: [`docs/prod.md`](docs/prod.md).

---

License: [MIT](./LICENSE) — © Skpow1234 and contributors.
