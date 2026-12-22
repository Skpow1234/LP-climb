import type { FastifyBaseLogger } from "fastify";
import type { ContributionCell, ContributionStats } from "@lp-climb/types";
import type { LpTimelinePoint } from "@lp-climb/core";
import { computeLpTimeline, computeStats } from "@lp-climb/core";
import {
  fetchAvatarDataUri,
  fetchGithubContributionPayload
} from "@lp-climb/github-contrib";
import type { GithubUserProfile } from "@lp-climb/github-contrib";
import { createCoalescer, createMemoryCache } from "./cache.js";
import type { CacheGetResult } from "./cache.js";
import type { Env } from "./env.js";
import { recordCacheEvent, recordGithubFetch } from "./metrics.js";
import { computeDeterministicJitterMs, sleep } from "./refreshJitter.js";

export type ContribData = {
  cells: ContributionCell[];
  stats: ContributionStats;
  timeline: LpTimelinePoint[];
  profile: GithubUserProfile;
  avatarHref?: string | undefined;
};

type ContribCacheSource = "hit" | "stale" | "miss";
export type ContribFetchResult = {
  data: ContribData;
  stamp: number;
  stale: boolean;
  source: ContribCacheSource;
};

export type ResolvedClimbers = {
  primary: { user: string; data: ContribData; stamp: number };
  vs: { user: string; data: ContribData; stamp: number } | null;
  team: Array<{ user: string; data: ContribData; stamp: number }>;
};

export type CachePolicy = {
  ttlSeconds: number;
  staleSeconds: number;
  cacheControl: string;
};

function makeCachePolicy(ttlSeconds: number, staleSeconds: number): CachePolicy {
  const shared = Math.min(ttlSeconds * 2, 604800);
  return {
    ttlSeconds,
    staleSeconds,
    cacheControl: `public, max-age=${ttlSeconds}, s-maxage=${shared}, stale-while-revalidate=${staleSeconds}`
  };
}

function estimateTextBytes(value: string, key: string) {
  return Buffer.byteLength(key, "utf8") + Buffer.byteLength(value, "utf8");
}

function estimateBinaryBytes(value: Buffer, key: string) {
  return Buffer.byteLength(key, "utf8") + value.byteLength;
}

function estimateContribBytes(value: ContribData, key: string) {
  const cellsBytes = value.cells.length * 40;
  const statsBytes = 128;
  const timelineBytes = value.timeline.length * 24;
  const avatarBytes = value.avatarHref ? Buffer.byteLength(value.avatarHref, "utf8") : 0;
  return Buffer.byteLength(key, "utf8") + cellsBytes + statsBytes + timelineBytes + avatarBytes;
}

export function createRenderStore(env: Env, log: FastifyBaseLogger) {
  const cachePolicies = {
    contrib: makeCachePolicy(env.CACHE_CONTRIB_TTL_SECONDS, env.CACHE_CONTRIB_STALE_SECONDS),
    svg: makeCachePolicy(env.CACHE_SVG_TTL_SECONDS, env.CACHE_SVG_STALE_SECONDS),
    meta: makeCachePolicy(env.CACHE_META_TTL_SECONDS, env.CACHE_META_STALE_SECONDS),
    raster: makeCachePolicy(env.CACHE_RASTER_TTL_SECONDS, env.CACHE_RASTER_STALE_SECONDS),
    gif: makeCachePolicy(env.CACHE_GIF_TTL_SECONDS, env.CACHE_GIF_STALE_SECONDS)
  } as const;

  const contribCache = createMemoryCache<ContribData>({
    maxEntries: env.CACHE_MAX_ENTRIES,
    maxSize: env.CACHE_CONTRIB_MAX_BYTES,
    sizeCalculation: estimateContribBytes
  });
  const textCache = createMemoryCache<string>({
    maxEntries: env.CACHE_MAX_ENTRIES,
    maxSize: env.CACHE_TEXT_MAX_BYTES,
    sizeCalculation: estimateTextBytes
  });
  const binaryCache = createMemoryCache<Buffer>({
    maxEntries: env.CACHE_MAX_ENTRIES,
    maxSize: env.CACHE_BINARY_MAX_BYTES,
    sizeCalculation: estimateBinaryBytes
  });

  const contribCoalesce = createCoalescer<string, ContribFetchResult>();
  const renderTextCoalesce = createCoalescer<string, string>();
  const renderBinaryCoalesce = createCoalescer<string, Buffer>();

  async function maybeStaggerBackgroundRefresh<V>(
    cacheKey: string,
    route: string,
    getCached: (key: string) => CacheGetResult<V>
  ): Promise<boolean> {
    const jitterMs = computeDeterministicJitterMs(
      cacheKey,
      env.CACHE_INSTANCE_ID,
      env.CACHE_REFRESH_JITTER_MS
    );
    if (jitterMs <= 0) return true;
    await sleep(jitterMs);
    const raced = getCached(cacheKey);
    if (raced.hit && !raced.stale) {
      log.debug({ route, jitterMs }, "skipping staggered refresh after local cache update");
      return false;
    }
    return true;
  }

  async function refreshContrib(user: string): Promise<ContribFetchResult> {
    const key = JSON.stringify({ v: 3, kind: "contrib", user });
    const payload = await fetchGithubContributionPayload({
      user,
      githubToken: env.GITHUB_TOKEN,
      includePrivate: env.GITHUB_INCLUDE_PRIVATE
    });
    recordGithubFetch("success");
    const avatarHref = await fetchAvatarDataUri(payload.profile.avatarUrl);
    const data: ContribData = {
      cells: payload.cells,
      stats: computeStats(payload.cells),
      timeline: computeLpTimeline(payload.cells),
      profile: payload.profile,
      ...(avatarHref ? { avatarHref } : {})
    };
    contribCache.set(key, data, cachePolicies.contrib.ttlSeconds, cachePolicies.contrib.staleSeconds);
    return { data, stamp: Date.now(), stale: false, source: "miss" };
  }

  async function getContribCellsSWR(
    user: string,
    opts?: { allowStale?: boolean | undefined }
  ): Promise<ContribFetchResult> {
    const key = JSON.stringify({ v: 3, kind: "contrib", user });
    const hit = contribCache.get(key);
    const allowStale = opts?.allowStale ?? true;

    if (hit.hit && !hit.stale) {
      recordCacheEvent("contrib", "hit");
      return { data: hit.value, stamp: hit.storedAtMs, stale: false, source: "hit" };
    }

    if (hit.hit && hit.stale) {
      recordCacheEvent("contrib", "stale");
      if (allowStale) {
        void contribCoalesce(key, async () => {
          try {
            const shouldRun = await maybeStaggerBackgroundRefresh(key, "contrib", contribCache.get);
            if (!shouldRun) {
              const raced = contribCache.get(key);
              if (raced.hit) {
                return {
                  data: raced.value,
                  stamp: raced.storedAtMs,
                  stale: raced.stale,
                  source: raced.stale ? "stale" : "hit"
                };
              }
            }
            return await refreshContrib(user);
          } catch (e) {
            recordGithubFetch("error");
            log.warn({ err: e, user }, "contrib refresh failed (serving stale)");
            throw e;
          }
        }).catch(() => {
          /* already logged; stale entry stays in cache */
        });

        return { data: hit.value, stamp: hit.storedAtMs, stale: true, source: "stale" };
      }

      return contribCoalesce(key, async () => {
        const raced = contribCache.get(key);
        if (raced.hit && !raced.stale) {
          return {
            data: raced.value,
            stamp: raced.storedAtMs,
            stale: false,
            source: "hit"
          };
        }
        try {
          return await refreshContrib(user);
        } catch (e) {
          recordGithubFetch("error");
          throw e;
        }
      });
    }

    recordCacheEvent("contrib", "miss");
    return contribCoalesce(key, async () => {
      const raced = contribCache.get(key);
      if (raced.hit && !raced.stale) {
        return {
          data: raced.value,
          stamp: raced.storedAtMs,
          stale: false,
          source: "hit"
        };
      }
      try {
        return await refreshContrib(user);
      } catch (e) {
        recordGithubFetch("error");
        throw e;
      }
    });
  }

  async function resolveClimbers(
    q: { user: string; vs?: string | undefined; team?: string[] | undefined },
    opts?: { allowStale?: boolean | undefined }
  ): Promise<ResolvedClimbers> {
    const allowStale = opts?.allowStale ?? true;
    const teamLogins = (q.team ?? []).filter((t) => t.toLowerCase() !== q.user.toLowerCase());
    const [primary, vs, ...teamResults] = await Promise.all([
      getContribCellsSWR(q.user, { allowStale }),
      q.vs ? getContribCellsSWR(q.vs, { allowStale }) : Promise.resolve(null),
      ...teamLogins.map((t) => getContribCellsSWR(t, { allowStale }))
    ]);

    return {
      primary: { user: q.user, data: primary.data, stamp: primary.stamp },
      vs: q.vs && vs ? { user: q.vs, data: vs.data, stamp: vs.stamp } : null,
      team: teamLogins.map((user, i) => ({
        user,
        data: teamResults[i]!.data,
        stamp: teamResults[i]!.stamp
      }))
    };
  }

  function refreshTextCacheInBackground(
    cacheKey: string,
    route: string,
    policy: CachePolicy,
    run: () => Promise<string>
  ) {
    void renderTextCoalesce(cacheKey, async () => {
      try {
        const shouldRun = await maybeStaggerBackgroundRefresh(cacheKey, route, textCache.get);
        if (!shouldRun) {
          const raced = textCache.get(cacheKey);
          if (raced.hit) return raced.value;
        }
        const out = await run();
        textCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
        return out;
      } catch (err) {
        log.warn({ err, route }, "background text cache refresh failed");
        throw err;
      }
    }).catch(() => {
      /* already logged; stale entry stays in cache */
    });
  }

  function refreshBinaryCacheInBackground(
    cacheKey: string,
    route: string,
    policy: CachePolicy,
    run: () => Promise<Buffer>
  ) {
    void renderBinaryCoalesce(cacheKey, async () => {
      try {
        const shouldRun = await maybeStaggerBackgroundRefresh(cacheKey, route, binaryCache.get);
        if (!shouldRun) {
          const raced = binaryCache.get(cacheKey);
          if (raced.hit) return raced.value;
        }
        const out = await run();
        binaryCache.set(cacheKey, out, policy.ttlSeconds, policy.staleSeconds);
        return out;
      } catch (err) {
        log.warn({ err, route }, "background binary cache refresh failed");
        throw err;
      }
    }).catch(() => {
      /* already logged; stale entry stays in cache */
    });
  }

  return {
    cachePolicies,
    textCache,
    binaryCache,
    renderTextCoalesce,
    renderBinaryCoalesce,
    getContribCellsSWR,
    resolveClimbers,
    refreshTextCacheInBackground,
    refreshBinaryCacheInBackground
  };
}

export type RenderStore = ReturnType<typeof createRenderStore>;
