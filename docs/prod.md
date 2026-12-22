# Production checklist

Use this when deploying the hosted API or cutting a release.

## API

1. Set `GITHUB_TOKEN` to a token that can read public contribution data.
2. Keep `/metrics` and `/v1/metrics` off the public internet, or restrict them to the scrape network.
3. Confirm `GET /v1/healthz` returns `{ "ok": true }`.
4. Confirm `GET /v1/render.svg?user=octocat&theme=rift` returns an SVG card.
5. If you terminate TLS at a proxy, leave `trustProxy` behavior in mind: the API already honors `X-Request-Id` and forwarded client IPs for rate limiting.

## Demo (GitHub Pages)

1. Enable Pages with GitHub Actions as the source.
2. Set the Actions variable `LP_CLIMB_API_BASE` to the public API origin.
3. Push to `main` or run the `pages` workflow.

## Release

1. Merge to `main` with CI green.
2. Tag `vX.Y.Z`.
3. Confirm `release.yml` published the API and Action images and pinned the Action digest in `action.yml`.
