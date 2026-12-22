import { z } from "zod";
import { hostname } from "node:os";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default("0.0.0.0"),
  GITHUB_TOKEN: z.string().min(1),
  // When true (default), GraphQL asks for restricted contribution counts.
  // GitHub includes private calendar days only when the token belongs to the
  // requested user. Self-hosters who want their private calendar should use
  // their own PAT with `read:user`.
  GITHUB_INCLUDE_PRIVATE: z
    .union([z.boolean(), z.string()])
    .transform((v) => (typeof v === "string" ? v !== "false" && v !== "0" : v))
    .default(true),
  CACHE_TTL_SECONDS: z.coerce.number().int().min(10).max(86400).default(43200),
  CACHE_STALE_SECONDS: z.coerce.number().int().min(0).max(604800).default(86400),
  CACHE_CONTRIB_TTL_SECONDS: z.coerce.number().int().min(10).max(86400).optional(),
  CACHE_CONTRIB_STALE_SECONDS: z.coerce.number().int().min(0).max(604800).optional(),
  CACHE_SVG_TTL_SECONDS: z.coerce.number().int().min(10).max(86400).optional(),
  CACHE_SVG_STALE_SECONDS: z.coerce.number().int().min(0).max(604800).optional(),
  CACHE_META_TTL_SECONDS: z.coerce.number().int().min(10).max(86400).optional(),
  CACHE_META_STALE_SECONDS: z.coerce.number().int().min(0).max(604800).optional(),
  CACHE_RASTER_TTL_SECONDS: z.coerce.number().int().min(10).max(604800).optional(),
  CACHE_RASTER_STALE_SECONDS: z.coerce.number().int().min(0).max(604800).optional(),
  CACHE_GIF_TTL_SECONDS: z.coerce.number().int().min(10).max(604800).optional(),
  CACHE_GIF_STALE_SECONDS: z.coerce.number().int().min(0).max(604800).optional(),
  CACHE_REFRESH_JITTER_MS: z.coerce.number().int().min(0).max(60000).default(2500),
  CACHE_INSTANCE_ID: z.string().min(1).optional(),
  CACHE_MAX_ENTRIES: z.coerce.number().int().min(100).max(50000).default(5000),
  CACHE_CONTRIB_MAX_BYTES: z.coerce.number().int().min(1024).max(1024 * 1024 * 1024).default(16 * 1024 * 1024),
  CACHE_TEXT_MAX_BYTES: z.coerce.number().int().min(1024).max(1024 * 1024 * 1024).default(64 * 1024 * 1024),
  CACHE_BINARY_MAX_BYTES: z.coerce.number().int().min(1024).max(1024 * 1024 * 1024).default(128 * 1024 * 1024),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10000).default(120),
  RATE_LIMIT_TIME_WINDOW_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
  // CORS: comma-separated allow-list of origins. `*` (the default) reflects
  // any origin, which is the right call for a public read-only image API.
  // Example: `CORS_ALLOW_ORIGINS=https://example.com,https://app.example.com`.
  // Set to an empty string to disable CORS entirely (no Access-Control-* headers).
  CORS_ALLOW_ORIGINS: z.string().default("*"),
  CORS_ALLOW_CREDENTIALS: z
    .union([z.boolean(), z.string()])
    .transform((v) => (typeof v === "string" ? v === "true" : v))
    .default(false),
  // Cross-Origin-Resource-Policy. Defaults to `cross-origin` so the public
  // read-only image API can be embedded from any third-party origin (profile
  // READMEs, github.io pages, third-party dashboards). Operators who front
  // the API with a stricter proxy can tighten this to `same-site` or
  // `same-origin`.
  CROSS_ORIGIN_RESOURCE_POLICY: z
    .enum(["cross-origin", "same-site", "same-origin"])
    .default("cross-origin"),
  // When unset, `/metrics` and `/v1/metrics` return 404 so process stats stay
  // off the public internet. Set a bearer token to enable scraping.
  METRICS_TOKEN: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().min(1).optional()
  ),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
  HEAVY_RASTER_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(20)
}).transform((env) => ({
  ...env,
  CACHE_CONTRIB_TTL_SECONDS: env.CACHE_CONTRIB_TTL_SECONDS ?? env.CACHE_TTL_SECONDS,
  CACHE_CONTRIB_STALE_SECONDS: env.CACHE_CONTRIB_STALE_SECONDS ?? env.CACHE_STALE_SECONDS,
  CACHE_SVG_TTL_SECONDS: env.CACHE_SVG_TTL_SECONDS ?? env.CACHE_TTL_SECONDS,
  CACHE_SVG_STALE_SECONDS: env.CACHE_SVG_STALE_SECONDS ?? env.CACHE_STALE_SECONDS,
  CACHE_META_TTL_SECONDS: env.CACHE_META_TTL_SECONDS ?? 7200,
  CACHE_META_STALE_SECONDS: env.CACHE_META_STALE_SECONDS ?? 21600,
  CACHE_RASTER_TTL_SECONDS: env.CACHE_RASTER_TTL_SECONDS ?? 86400,
  CACHE_RASTER_STALE_SECONDS: env.CACHE_RASTER_STALE_SECONDS ?? 172800,
  CACHE_GIF_TTL_SECONDS: env.CACHE_GIF_TTL_SECONDS ?? 86400,
  CACHE_GIF_STALE_SECONDS: env.CACHE_GIF_STALE_SECONDS ?? 259200,
  CACHE_INSTANCE_ID: env.CACHE_INSTANCE_ID ?? `${hostname()}:${process.pid}`
}));

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(env: NodeJS.ProcessEnv = process.env): Env {
  return EnvSchema.parse(env);
}
