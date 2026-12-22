import Fastify from "fastify";
import sensible from "@fastify/sensible";
import etag from "@fastify/etag";
import rateLimit from "@fastify/rate-limit";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { z } from "zod";
import { loadEnv } from "./env.js";
import { createRenderStore } from "./contrib.js";
import { createHandlers } from "./handlers.js";
import { GithubLoginSchema } from "./query.js";
import { listPresets } from "./presets.js";
import { OPENAPI_INFO, OPENAPI_TAGS, SCHEMAS } from "./openapi.js";
import {
  httpRequestDurationSeconds,
  httpRequestsTotal,
  renderMetrics
} from "./metrics.js";
import { isGithubContribError } from "@lp-climb/github-contrib";
import { listThemes } from "@lp-climb/themes";
import { buildDeterministicEtag, ifNoneMatchMatches } from "./etag.js";

const env = loadEnv();

const app = Fastify({
  logger: true,
  trustProxy: true,
  bodyLimit: 1024,
  requestTimeout: env.REQUEST_TIMEOUT_MS,
  connectionTimeout: env.REQUEST_TIMEOUT_MS,
  requestIdHeader: "x-request-id",
  requestIdLogLabel: "reqId",
  genReqId: () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
});

const store = createRenderStore(env, app.log);
const handlers = createHandlers(store);

await app.register(sensible);
await app.register(etag);
await app.register(helmet, {
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: env.CROSS_ORIGIN_RESOURCE_POLICY }
});

const corsAllowOrigins = env.CORS_ALLOW_ORIGINS.trim();
if (corsAllowOrigins.length > 0) {
  const parsedOrigins = corsAllowOrigins
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const origin: boolean | string[] = parsedOrigins.includes("*") ? true : parsedOrigins;
  await app.register(cors, {
    origin,
    credentials: env.CORS_ALLOW_CREDENTIALS,
    methods: ["GET", "HEAD", "OPTIONS"],
    exposedHeaders: [
      "X-Cache",
      "X-Request-Id",
      "Deprecation",
      "Sunset",
      "Link",
      "RateLimit-Limit",
      "RateLimit-Remaining",
      "RateLimit-Reset",
      "Retry-After"
    ],
    maxAge: 86400
  });
}

await app.register(rateLimit, {
  max: env.RATE_LIMIT_MAX,
  timeWindow: env.RATE_LIMIT_TIME_WINDOW_SECONDS * 1000
});

app.setValidatorCompiler(() => () => true);

await app.register(swagger, {
  openapi: {
    openapi: "3.0.3",
    info: OPENAPI_INFO,
    servers: [
      { url: "https://lp-climb.onrender.com", description: "Production (Render)" },
      { url: "http://localhost:3000", description: "Local development" }
    ],
    tags: OPENAPI_TAGS as unknown as Array<{ name: string; description: string }>
  },
  hideUntagged: true
});

await app.register(swaggerUi, {
  routePrefix: "/docs",
  uiConfig: {
    docExpansion: "list",
    deepLinking: true,
    displayRequestDuration: true,
    tryItOutEnabled: true
  },
  staticCSP: false
});

app.get("/openapi.json", { schema: { hide: true } }, async (_req, reply) => {
  reply.header("Content-Type", "application/json; charset=utf-8");
  reply.header("Cache-Control", "public, max-age=300");
  return app.swagger();
});

app.addHook("onRequest", async (req, reply) => {
  reply.header("X-Request-Id", req.id);
});

app.addHook("onSend", async (req, reply, payload) => {
  const route =
    (req as any).routeOptions?.url ||
    (req as any).routerPath ||
    req.url.split("?")[0] ||
    "";
  if (
    route.startsWith("/v1/render.") ||
    route === "/v1/meta.json" ||
    route.startsWith("/render.") ||
    route === "/meta.json"
  ) {
    reply.header("Cross-Origin-Resource-Policy", env.CROSS_ORIGIN_RESOURCE_POLICY);
  }
  return payload;
});

app.addHook("onResponse", async (req, reply) => {
  const route =
    (req as any).routeOptions?.url ||
    (req as any).routerPath ||
    req.url.split("?")[0] ||
    "unknown";
  const method = req.method;
  const status = String(reply.statusCode);
  const durationSeconds = reply.elapsedTime / 1000;

  httpRequestsTotal.labels(method, route, status).inc();
  httpRequestDurationSeconds.labels(method, route, status).observe(durationSeconds);

  req.log.info(
    {
      reqId: req.id,
      method,
      route,
      status: reply.statusCode,
      durationMs: Math.round(reply.elapsedTime * 100) / 100
    },
    "request completed"
  );
});

app.get("/healthz", async () => ({ ok: true }));
app.get("/v1/healthz", { schema: SCHEMAS.healthz }, async () => ({ ok: true, version: "v1" }));

app.get("/v1/render.svg", { schema: SCHEMAS.renderSvg }, (req, reply) =>
  handlers.handleRenderSvg(req, reply)
);
app.get("/v1/render.png", { schema: SCHEMAS.renderPng }, (req, reply) =>
  handlers.handleRenderPng(req, reply)
);
app.get(
  "/v1/render.gif",
  {
    schema: SCHEMAS.renderGif,
    config: { rateLimit: { max: env.HEAVY_RASTER_RATE_LIMIT_MAX, timeWindow: env.RATE_LIMIT_TIME_WINDOW_SECONDS * 1000 } }
  },
  (req, reply) => handlers.handleRenderGif(req, reply)
);
app.get("/v1/render.webp", { schema: SCHEMAS.renderWebp }, (req, reply) =>
  handlers.handleRenderRaster(req, reply, "webp")
);
app.get(
  "/v1/render.avif",
  {
    schema: SCHEMAS.renderAvif,
    config: { rateLimit: { max: env.HEAVY_RASTER_RATE_LIMIT_MAX, timeWindow: env.RATE_LIMIT_TIME_WINDOW_SECONDS * 1000 } }
  },
  (req, reply) => handlers.handleRenderRaster(req, reply, "avif")
);
app.get("/v1/meta.json", { schema: SCHEMAS.metaJson }, (req, reply) =>
  handlers.handleMetaJson(req, reply)
);
app.get("/v1/github-contrib/:user", { schema: SCHEMAS.githubContrib }, async (req, reply) => {
  const params = z.object({ user: GithubLoginSchema }).parse((req as any).params);
  const result = await handlers.getContribCellsSWR(params.user);
  const etag = buildDeterministicEtag(
    JSON.stringify({
      v: 1,
      route: "v1/github-contrib/:user",
      user: params.user,
      stamp: result.stamp,
      stale: result.stale
    })
  );

  reply.header("ETag", etag);
  reply.header("Content-Type", "application/json; charset=utf-8");
  reply.header("Cache-Control", handlers.cachePolicies.contrib.cacheControl);
  reply.header("X-Cache", result.source);
  if (ifNoneMatchMatches(req.headers["if-none-match"], etag)) {
    reply.code(304);
    return "";
  }

  return {
    user: params.user,
    fetchedAt: new Date(result.stamp).toISOString(),
    stale: result.stale,
    days: result.data.cells.length,
    cells: result.data.cells
  };
});

app.get("/v1/themes.json", { schema: SCHEMAS.themes }, async (_req, reply) => {
  reply.header("Content-Type", "application/json; charset=utf-8");
  reply.header("Cache-Control", "public, max-age=3600");
  return JSON.stringify({ themes: listThemes() });
});
app.get("/v1/presets.json", { schema: SCHEMAS.presets }, async (_req, reply) => {
  reply.header("Content-Type", "application/json; charset=utf-8");
  reply.header("Cache-Control", "public, max-age=3600");
  return JSON.stringify({ presets: listPresets() });
});

const metricsHandler = async (req: any, reply: any) => {
  if (!env.METRICS_TOKEN) {
    reply.code(404);
    return { error: "not_found", message: "metrics disabled" };
  }
  const auth = String(req.headers.authorization || "");
  if (auth !== `Bearer ${env.METRICS_TOKEN}`) {
    reply.code(401);
    return { error: "unauthorized", message: "metrics token required" };
  }
  const { body, contentType } = await renderMetrics();
  reply.header("Content-Type", contentType);
  reply.header("Cache-Control", "no-store");
  return body;
};
app.get("/metrics", metricsHandler);
app.get("/v1/metrics", { schema: SCHEMAS.metrics }, metricsHandler);

app.get("/render.svg", (req, reply) => handlers.handleRenderSvg(req, reply, { deprecated: true }));
app.get("/render.png", (req, reply) => handlers.handleRenderPng(req, reply, { deprecated: true }));
app.get("/meta.json", (req, reply) => handlers.handleMetaJson(req, reply, { deprecated: true }));

app.setErrorHandler((err, _req, reply) => {
  app.log.error(err);
  if (isGithubContribError(err)) {
    reply.status(err.statusCode).send({
      error: err.code,
      message: err.message
    });
    return;
  }

  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    reply.status(400).send({
      error: "bad_request",
      message: first
        ? `${first.path.length > 0 ? first.path.join(".") + ": " : ""}${first.message}`
        : "invalid request"
    });
    return;
  }

  const status =
    (err as any).statusCode && Number.isInteger((err as any).statusCode) ? (err as any).statusCode : 500;
  reply.status(status).send({
    error: status === 500 ? "internal_error" : "bad_request",
    message: status === 500 ? "Unexpected error" : (err as any).message
  });
});

let shuttingDown = false;
const gracefulShutdown = async (signal: NodeJS.Signals) => {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, "shutdown initiated");
  const deadlineMs = 10_000;
  const kill = setTimeout(() => {
    app.log.error({ deadlineMs }, "shutdown deadline exceeded, exiting forcefully");
    process.exit(1);
  }, deadlineMs);
  kill.unref();
  try {
    await app.close();
    app.log.info("shutdown complete");
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, "shutdown failed");
    process.exit(1);
  }
};
process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));

app.listen({ port: env.PORT, host: env.HOST });
