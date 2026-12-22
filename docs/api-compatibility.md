# API compatibility & deprecation

The `/v1/...` namespace is the canonical surface.

## Policy

- Breaking changes ship behind a new URL major (`/v2`, …).
- The previous major keeps responding for at least **90 days**.
- During that window the old route emits:
  - `Deprecation: true`
  - `Sunset: <HTTP-date>`
  - `Link: </v…/…>; rel="successor-version"`
  - per [RFC 8594](https://www.rfc-editor.org/rfc/rfc8594)

## Sunset calendar

| Route | Successor | Sunset |
| --- | --- | --- |
| `GET /render.svg` | `GET /v1/render.svg` | 2027-06-30 |
| `GET /render.png` | `GET /v1/render.png` | 2027-06-30 |
| `GET /meta.json` | `GET /v1/meta.json` | 2027-06-30 |
| `GET /healthz` | `GET /v1/healthz` | permanent alias |

`/healthz` stays as a permanent alias so external probes do not break.

The original 2026-12-31 sunset was extended. Nine days is too short for README embeds that still hit the unversioned routes; 2027-06-30 leaves a full notice window.
