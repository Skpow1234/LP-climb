# Production checklist

Use this when deploying the hosted API or cutting a release.

## API

1. Set `GITHUB_TOKEN` to a token that can read public contribution data.
2. `/metrics` and `/v1/metrics` return 404 unless `METRICS_TOKEN` is set. Scrapers must send `Authorization: Bearer <token>`.
3. Confirm `GET /v1/healthz` returns `{ "ok": true }`.
4. Confirm `GET /v1/render.svg?user=octocat&theme=rift` returns an SVG card with labels.
5. Confirm `GET /v1/render.png?user=octocat&theme=rift` and WebP keep readable text. The production image bundles Inter.
6. If you terminate TLS at a proxy, leave `trustProxy` behavior in mind: the API already honors `X-Request-Id` and forwarded client IPs for rate limiting.
7. Point a CDN at the API if you want renders to survive a Render restart. Responses already send `Cache-Control` with `max-age` and `s-maxage`.

## Render

1. Point the Render service at the root `Dockerfile` (Bun).
2. Enable auto-deploy from `main`, **and** add the Render deploy hook as the GitHub Actions secret `RENDER_DEPLOY_HOOK`. Pages going green does not refresh the API.
3. After CI on `main`, the `deploy-api` job triggers the hook (when the secret is set) and then checks healthz, SVG text, and PNG/WebP labels.

## Demo (GitHub Pages)

1. Enable Pages with GitHub Actions as the source.
2. Set the Actions variable `LP_CLIMB_API_BASE` to the public API origin.
3. Pages deploys only after the `ci` workflow succeeds on `main`.

## Release

1. Merge to `main` with CI green.
2. Tag `vX.Y.Z`.
3. Confirm `release.yml` published the API and Action images.
4. The release attaches `action.yml.pinned` with the Action image digest. Do not expect a digest commit back to `main`.
