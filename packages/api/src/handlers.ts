import { getTheme } from "@lp-climb/themes";
import {
  renderRankedClimbAvif,
  renderRankedClimbGif,
  renderRankedClimbPng,
  renderRankedClimbSvg,
  renderRankedClimbWebp
} from "@lp-climb/svg-creator";
import { buildDeterministicEtag, ifNoneMatchMatches } from "./etag.js";
import { resolveDims } from "./presets.js";
import { themeFingerprint } from "./themeFingerprint.js";
import { recordCacheEvent } from "./metrics.js";
import type { RenderStore, ResolvedClimbers } from "./contrib.js";
import {
  applyThemeOverrides,
  GifQuerySchema,
  RasterQuerySchema,
  RenderQueryObject,
  RenderQuerySchema,
  resolveStyle,
  SUNSET_DATE,
  vsTeamRefinement
} from "./query.js";

function buildRenderParams(
  q: { user: string; style?: "card" | "ladder" | "badge" | undefined; preset?: string | undefined },
  theme: any,
  dims: { width?: number | undefined; height?: number | undefined },
  climbers: ResolvedClimbers
) {
  const vs = climbers.vs
    ? {
        user: climbers.vs.user,
        cells: climbers.vs.data.cells,
        stats: climbers.vs.data.stats,
        timeline: climbers.vs.data.timeline
      }
    : null;
  const team = climbers.team.map((m) => ({
    user: m.user,
    cells: m.data.cells,
    stats: m.data.stats,
    timeline: m.data.timeline
  }));

  const style = resolveStyle(q);
  const forwardVs = style === "ladder" && vs;
  const forwardTeam = style === "ladder" && team.length > 0;
  const displayName = climbers.primary.data.profile?.name || q.user;
  const avatarHref = style === "card" ? climbers.primary.data.avatarHref : undefined;

  return {
    user: q.user,
    cells: climbers.primary.data.cells,
    stats: climbers.primary.data.stats,
    timeline: climbers.primary.data.timeline,
    theme,
    style,
    displayName,
    ...(avatarHref ? { avatarHref } : {}),
    ...(dims.width !== undefined ? { width: dims.width } : {}),
    ...(dims.height !== undefined ? { height: dims.height } : {}),
    ...(forwardVs ? { vs } : {}),
    ...(forwardTeam ? { team } : {})
  };
}

export function createHandlers(store: RenderStore) {
  const {
    cachePolicies,
    textCache,
    binaryCache,
    renderTextCoalesce,
    renderBinaryCoalesce,
    getContribCellsSWR,
    resolveClimbers,
    refreshTextCacheInBackground,
    refreshBinaryCacheInBackground
  } = store;

  const handleRenderSvg = async (req: any, reply: any, opts?: { deprecated?: boolean }) => {
    const q = RenderQuerySchema.parse(req.query);
    const theme = applyThemeOverrides(getTheme(q.theme ?? null), q);
    const dims = resolveDims(q);
    const policy = cachePolicies.svg;
    const climbers = await resolveClimbers(q);
    const style = resolveStyle(q);

    const cacheKey = JSON.stringify({
      v: 4,
      route: "v1/render.svg",
      user: q.user,
      vs: climbers.vs?.user ?? null,
      team: climbers.team.map((t) => t.user),
      stampA: climbers.primary.stamp,
      stampB: climbers.vs?.stamp ?? null,
      stampsTeam: climbers.team.map((t) => t.stamp),
      theme: themeFingerprint(theme),
      width: dims.width ?? null,
      height: dims.height ?? null,
      style
    });
    const etag = buildDeterministicEtag(cacheKey);
    const cached = textCache.get(cacheKey);
    reply.header("ETag", etag);
    reply.header("Cache-Control", policy.cacheControl);
    if (opts?.deprecated) {
      reply.header("Deprecation", "true");
      reply.header("Sunset", SUNSET_DATE);
      reply.header("Link", '</v1/render.svg>; rel="successor-version"');
    }
    if (ifNoneMatchMatches(req.headers["if-none-match"], etag)) {
      reply.header("X-Cache", cached.hit ? (cached.stale ? "stale" : "hit") : "miss");
      reply.code(304);
      return "";
    }
    if (cached.hit) {
      recordCacheEvent("render", cached.stale ? "stale" : "hit");
      if (cached.stale) {
        refreshTextCacheInBackground(cacheKey, "v1/render.svg", policy, async () => {
          const freshClimbers = await resolveClimbers(q, { allowStale: false });
          return renderRankedClimbSvg(buildRenderParams(q, theme, dims, freshClimbers));
        });
      }
      reply.header("Content-Type", "image/svg+xml; charset=utf-8");
      reply.header("X-Cache", cached.stale ? "stale" : "hit");
      return cached.value;
    }
    recordCacheEvent("render", "miss");

    const svg = await renderTextCoalesce(cacheKey, async () => {
      const raced = textCache.get(cacheKey);
      if (raced.hit && !raced.stale) return raced.value;
      const out = renderRankedClimbSvg(buildRenderParams(q, theme, dims, climbers));
      textCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
      return out;
    });

    reply.header("Content-Type", "image/svg+xml; charset=utf-8");
    reply.header("X-Cache", "miss");
    return svg;
  };

  const handleRenderPng = async (req: any, reply: any, opts?: { deprecated?: boolean }) => {
    const q = RenderQuerySchema.parse(req.query);
    const theme = applyThemeOverrides(getTheme(q.theme ?? null), q);
    const dims = resolveDims(q);
    const policy = cachePolicies.raster;
    const climbers = await resolveClimbers(q);
    const style = resolveStyle(q);

    const cacheKey = JSON.stringify({
      v: 4,
      route: "v1/render.png",
      user: q.user,
      vs: climbers.vs?.user ?? null,
      team: climbers.team.map((t) => t.user),
      stampA: climbers.primary.stamp,
      stampB: climbers.vs?.stamp ?? null,
      stampsTeam: climbers.team.map((t) => t.stamp),
      theme: themeFingerprint(theme),
      width: dims.width ?? null,
      height: dims.height ?? null,
      style
    });
    const etag = buildDeterministicEtag(cacheKey);
    const cached = binaryCache.get(cacheKey);
    reply.header("ETag", etag);
    reply.header("Cache-Control", policy.cacheControl);
    if (opts?.deprecated) {
      reply.header("Deprecation", "true");
      reply.header("Sunset", SUNSET_DATE);
      reply.header("Link", '</v1/render.png>; rel="successor-version"');
    }
    if (ifNoneMatchMatches(req.headers["if-none-match"], etag)) {
      reply.header("X-Cache", cached.hit ? (cached.stale ? "stale" : "hit") : "miss");
      reply.code(304);
      return "";
    }
    if (cached.hit) {
      recordCacheEvent("render", cached.stale ? "stale" : "hit");
      if (cached.stale) {
        refreshBinaryCacheInBackground(cacheKey, "v1/render.png", policy, async () => {
          const freshClimbers = await resolveClimbers(q, { allowStale: false });
          return renderRankedClimbPng(buildRenderParams(q, theme, dims, freshClimbers));
        });
      }
      reply.header("Content-Type", "image/png");
      reply.header("X-Cache", cached.stale ? "stale" : "hit");
      return cached.value;
    }
    recordCacheEvent("render", "miss");

    const png = await renderBinaryCoalesce(cacheKey, async () => {
      const raced = binaryCache.get(cacheKey);
      if (raced.hit && !raced.stale) return raced.value;
      const out = renderRankedClimbPng(buildRenderParams(q, theme, dims, climbers));
      binaryCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
      return out;
    });

    reply.header("Content-Type", "image/png");
    reply.header("X-Cache", "miss");
    return png;
  };

  type RasterFormat = "webp" | "avif";

  const handleRenderRaster = async (req: any, reply: any, format: RasterFormat) => {
    const q = RasterQuerySchema.parse(req.query);
    const theme = applyThemeOverrides(getTheme(q.theme ?? null), q);
    const dims = resolveDims(q);
    const policy = cachePolicies.raster;
    const climbers = await resolveClimbers(q);
    const style = resolveStyle(q);

    const cacheKey = JSON.stringify({
      v: 4,
      route: `v1/render.${format}`,
      user: q.user,
      vs: climbers.vs?.user ?? null,
      team: climbers.team.map((t) => t.user),
      stampA: climbers.primary.stamp,
      stampB: climbers.vs?.stamp ?? null,
      stampsTeam: climbers.team.map((t) => t.stamp),
      theme: themeFingerprint(theme),
      width: dims.width ?? null,
      height: dims.height ?? null,
      quality: q.quality ?? null,
      style
    });

    const contentType = format === "webp" ? "image/webp" : "image/avif";
    const etag = buildDeterministicEtag(cacheKey);
    const cached = binaryCache.get(cacheKey);
    reply.header("ETag", etag);
    reply.header("Cache-Control", policy.cacheControl);
    if (ifNoneMatchMatches(req.headers["if-none-match"], etag)) {
      reply.header("X-Cache", cached.hit ? (cached.stale ? "stale" : "hit") : "miss");
      reply.code(304);
      return "";
    }
    if (cached.hit) {
      recordCacheEvent("render", cached.stale ? "stale" : "hit");
      if (cached.stale) {
        refreshBinaryCacheInBackground(cacheKey, `v1/render.${format}`, policy, async () => {
          const freshClimbers = await resolveClimbers(q, { allowStale: false });
          const params = buildRenderParams(q, theme, dims, freshClimbers);
          const encoderOpts = q.quality !== undefined ? { quality: q.quality } : {};
          return format === "webp"
            ? await renderRankedClimbWebp(params, encoderOpts)
            : await renderRankedClimbAvif(params, encoderOpts);
        });
      }
      reply.header("Content-Type", contentType);
      reply.header("X-Cache", cached.stale ? "stale" : "hit");
      return cached.value;
    }
    recordCacheEvent("render", "miss");

    const buf = await renderBinaryCoalesce(cacheKey, async () => {
      const raced = binaryCache.get(cacheKey);
      if (raced.hit && !raced.stale) return raced.value;
      const params = buildRenderParams(q, theme, dims, climbers);
      const encoderOpts = q.quality !== undefined ? { quality: q.quality } : {};
      const out =
        format === "webp"
          ? await renderRankedClimbWebp(params, encoderOpts)
          : await renderRankedClimbAvif(params, encoderOpts);
      binaryCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
      return out;
    });

    reply.header("Content-Type", contentType);
    reply.header("X-Cache", "miss");
    return buf;
  };

  const handleRenderGif = async (req: any, reply: any) => {
    const q = GifQuerySchema.parse(req.query);
    const theme = applyThemeOverrides(getTheme(q.theme ?? null), q);
    const dims = resolveDims(q);
    const policy = cachePolicies.gif;
    const climbers = await resolveClimbers(q);
    const style = resolveStyle(q);

    const cacheKey = JSON.stringify({
      v: 4,
      route: "v1/render.gif",
      user: q.user,
      vs: climbers.vs?.user ?? null,
      team: climbers.team.map((t) => t.user),
      stampA: climbers.primary.stamp,
      stampB: climbers.vs?.stamp ?? null,
      stampsTeam: climbers.team.map((t) => t.stamp),
      theme: themeFingerprint(theme),
      width: dims.width ?? null,
      height: dims.height ?? null,
      frames: q.frames ?? null,
      fps: q.fps ?? null,
      style
    });
    const etag = buildDeterministicEtag(cacheKey);
    const cached = binaryCache.get(cacheKey);
    reply.header("ETag", etag);
    reply.header("Cache-Control", policy.cacheControl);
    if (ifNoneMatchMatches(req.headers["if-none-match"], etag)) {
      reply.header("X-Cache", cached.hit ? (cached.stale ? "stale" : "hit") : "miss");
      reply.code(304);
      return "";
    }
    if (cached.hit) {
      recordCacheEvent("render", cached.stale ? "stale" : "hit");
      if (cached.stale) {
        refreshBinaryCacheInBackground(cacheKey, "v1/render.gif", policy, async () => {
          const freshClimbers = await resolveClimbers(q, { allowStale: false });
          return renderRankedClimbGif(buildRenderParams(q, theme, dims, freshClimbers), {
            ...(q.frames !== undefined ? { frames: q.frames } : {}),
            ...(q.fps !== undefined ? { fps: q.fps } : {})
          });
        });
      }
      reply.header("Content-Type", "image/gif");
      reply.header("X-Cache", cached.stale ? "stale" : "hit");
      return cached.value;
    }
    recordCacheEvent("render", "miss");

    const gif = await renderBinaryCoalesce(cacheKey, async () => {
      const raced = binaryCache.get(cacheKey);
      if (raced.hit && !raced.stale) return raced.value;
      const out = renderRankedClimbGif(buildRenderParams(q, theme, dims, climbers), {
        ...(q.frames !== undefined ? { frames: q.frames } : {}),
        ...(q.fps !== undefined ? { fps: q.fps } : {})
      });
      binaryCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
      return out;
    });

    reply.header("Content-Type", "image/gif");
    reply.header("X-Cache", "miss");
    return gif;
  };

  const handleMetaJson = async (req: any, reply: any, opts?: { deprecated?: boolean }) => {
    const q = RenderQueryObject.pick({ user: true, vs: true, team: true })
      .refine(vsTeamRefinement.check, {
        message: vsTeamRefinement.message,
        path: vsTeamRefinement.path
      })
      .parse(req.query);
    const policy = cachePolicies.meta;
    const climbers = await resolveClimbers(q);

    const cacheKey = JSON.stringify({
      v: 2,
      route: "v1/meta.json",
      user: q.user,
      vs: climbers.vs?.user ?? null,
      team: climbers.team.map((t) => t.user),
      stampA: climbers.primary.stamp,
      stampB: climbers.vs?.stamp ?? null,
      stampsTeam: climbers.team.map((t) => t.stamp)
    });
    const etag = buildDeterministicEtag(cacheKey);
    const cached = textCache.get(cacheKey);
    reply.header("ETag", etag);
    reply.header("Cache-Control", policy.cacheControl);
    if (opts?.deprecated) {
      reply.header("Deprecation", "true");
      reply.header("Sunset", SUNSET_DATE);
      reply.header("Link", '</v1/meta.json>; rel="successor-version"');
    }
    if (ifNoneMatchMatches(req.headers["if-none-match"], etag)) {
      reply.header("X-Cache", cached.hit ? (cached.stale ? "stale" : "hit") : "miss");
      reply.code(304);
      return "";
    }
    if (cached.hit) {
      recordCacheEvent("render", cached.stale ? "stale" : "hit");
      if (cached.stale) {
        refreshTextCacheInBackground(cacheKey, "v1/meta.json", policy, async () => {
          const freshClimbers = await resolveClimbers(q, { allowStale: false });
          return JSON.stringify({
            user: q.user,
            stats: freshClimbers.primary.data.stats,
            vs: freshClimbers.vs
              ? { user: freshClimbers.vs.user, stats: freshClimbers.vs.data.stats }
              : null,
            team: freshClimbers.team.map((m) => ({ user: m.user, stats: m.data.stats }))
          });
        });
      }
      reply.header("Content-Type", "application/json; charset=utf-8");
      reply.header("X-Cache", cached.stale ? "stale" : "hit");
      return cached.value;
    }
    recordCacheEvent("render", "miss");

    const body = await renderTextCoalesce(cacheKey, async () => {
      const raced = textCache.get(cacheKey);
      if (raced.hit && !raced.stale) return raced.value;
      const out = JSON.stringify({
        user: q.user,
        stats: climbers.primary.data.stats,
        vs: climbers.vs ? { user: climbers.vs.user, stats: climbers.vs.data.stats } : null,
        team: climbers.team.map((m) => ({ user: m.user, stats: m.data.stats }))
      });
      textCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
      return out;
    });

    reply.header("Content-Type", "application/json; charset=utf-8");
    reply.header("X-Cache", "miss");
    return body;
  };

  return {
    handleRenderSvg,
    handleRenderPng,
    handleRenderRaster,
    handleRenderGif,
    handleMetaJson,
    getContribCellsSWR,
    cachePolicies
  };
}
