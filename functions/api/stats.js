/**
 * Cloudflare Pages Function: /api/stats
 * Anonymous, privacy-first aggregate stats ledger for TongueBlock.
 * KV Binding required: env.STATS_KV
 *
 * KV budget: each accepted POST is one KV read and one KV write on `aggregated_stats`, and
 * the Workers KV free plan allows 1,000 writes/day (plus 1 write/second to that key). The
 * client therefore batches a whole session into a single request — see `14_stats.js`.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};

// Strict whitelist of allowed metric categories and actions
const ALLOWED_METRICS = {
  visit: ["online_pwa"],
  download: ["full", "fi", "et", "ne", "progress_json"],
  lang_active: ["fi", "et", "ne"],
  modality: ["spoken", "block", "written", "match"],
  milestone: ["lesson_complete", "test_certified"]
};

// Baseline seed data (shown when database is freshly initialized)
const DEFAULT_STATS = {
  visits: 0,
  downloads: {
    full: 0,
    fi: 0,
    et: 0,
    ne: 0,
    progress_json: 0
  },
  modalities: {
    spoken: 0,
    block: 0,
    written: 0,
    match: 0
  },
  milestones: {
    lesson_complete: 0,
    test_certified: 0
  },
  updated_at: 0
};

/* A request with no Origin is a same-origin call, a plain HTTP client, or a no-cors media GET
   (`<audio src>`). The last one is what a third-party page hotlinking this endpoint sends, so a
   cross-site request without Origin is refused when its Referer names a foreign site. The app's
   own `file://` copies send no Referer and stay allowed. Before 2026-12-08 the `*.pages.dev`
   pattern also had an optional `tongueblock` label, so any `*.pages.dev` site passed. */
function isForeignHotlink(request) {
  if (request.headers.get("origin")) return false;
  if (request.headers.get("sec-fetch-site") !== "cross-site") return false;
  const referer = request.headers.get("referer");
  if (!referer) return false;
  let refOrigin = "";
  try { refOrigin = new URL(referer).origin; } catch (e) { return true; }
  return !(/^https:\/\/([a-z0-9-]+\.)?tongueblock\.pages\.dev$/.test(refOrigin) ||
           /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(refOrigin));
}

/* The counters are public and anonymous, but they must not be writable from any third-party
   page: browsers always attach Origin to a cross-site POST, so an allowlist stops a drive-by
   script from inflating them. Same-origin calls send no Origin. The offline single-file copies
   (`file://`) are cross-origin to this deployment, and the Origin they send is browser-specific:
   Chrome writes the literal `file://`, while browsers that keep the file origin opaque write
   `null`. Both mean "a page running from this device", and neither can be forged or acquired by
   a third-party site — a real site is always refused by the checks below. */
function isAllowedOrigin(request) {
  if (isForeignHotlink(request)) return false;
  const origin = request.headers.get("origin");
  /* The deployment's own origin is always allowed, whatever its hostname. Browsers attach
     Origin to every same-origin POST, so a fixed `*.pages.dev` allowlist alone would refuse
     the app's own stats/voice calls the day it is served from a custom domain. */
  try { if (origin && origin === new URL(request.url).origin) return true; } catch (e) { }
  if (!origin) return true;
  if (origin === "null" || origin === "file://") return true;
  return /^https:\/\/([a-z0-9-]+\.)?tongueblock\.pages\.dev$/.test(origin) ||
         /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

/* Batch limits. The client sends one request per session (it queues events in
   `14_stats.js`); these caps stop a single accepted request from turning into an unbounded
   counter jump, which matters because an absent `Origin` is allowed by `isAllowedOrigin`
   and so a plain HTTP client can call this endpoint too. */
const MAX_BATCH_ENTRIES = 12;
const MAX_EVENT_COUNT = 50;

function isMetric(category, action) {
  const allowed = Object.prototype.hasOwnProperty.call(ALLOWED_METRICS, category)
    ? ALLOWED_METRICS[category]
    : null;
  return !!action && !!allowed && allowed.includes(action);
}

/* Normalise a POST body to a list of `{ category, action, count }`.
   Accepts the batched shape `{ events: [...] }` and the original single-event shape
   `{ category, action }` — standalone `file://` copies already downloaded by learners still
   send the latter, so it must keep working. Returns `null` for anything invalid. */
function parseEvents(payload) {
  if (!payload || typeof payload !== "object") return null;

  if (Array.isArray(payload.events)) {
    if (payload.events.length === 0 || payload.events.length > MAX_BATCH_ENTRIES) return null;
    const events = [];
    for (const raw of payload.events) {
      if (!raw || typeof raw !== "object") return null;
      const { category, action } = raw;
      if (!isMetric(category, action)) return null;
      const count = raw.count === undefined ? 1 : Number(raw.count);
      if (!Number.isFinite(count) || count < 1) return null;
      events.push({ category, action, count: Math.min(Math.floor(count), MAX_EVENT_COUNT) });
    }
    return events;
  }

  if (!isMetric(payload.category, payload.action)) return null;
  return [{ category: payload.category, action: payload.action, count: 1 }];
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return onRequestOptions();
  }

  // 1. GET /api/stats — Retrieve aggregated numbers
  if (request.method === "GET") {
    try {
      if (!env.STATS_KV) {
        // Fallback if KV is not yet bound in development
        return new Response(JSON.stringify(DEFAULT_STATS), {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=60, s-maxage=60"
          }
        });
      }

      const cachedJson = await env.STATS_KV.get("aggregated_stats");
      const data = cachedJson ? JSON.parse(cachedJson) : DEFAULT_STATS;

      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=60, s-maxage=60"
        }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: "Failed to read stats" }), {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }
  }

  // 2. POST /api/stats — Record an anonymous event increment
  if (request.method === "POST") {
    if (!isAllowedOrigin(request)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }
    try {
      if (!env.STATS_KV) {
        return new Response(JSON.stringify({ ok: true, mocked: true }), {
          status: 200,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
        });
      }

      const events = parseEvents(await request.json().catch(() => null));
      if (!events) {
        return new Response(JSON.stringify({ error: "Invalid metric event" }), {
          status: 400,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
        });
      }

      // Read current aggregated payload
      const cached = await env.STATS_KV.get("aggregated_stats");
      const stats = cached ? JSON.parse(cached) : JSON.parse(JSON.stringify(DEFAULT_STATS));

      // Ensure nested dictionaries exist
      stats.downloads = stats.downloads || {};
      stats.modalities = stats.modalities || {};
      stats.milestones = stats.milestones || {};

      /* Every event in the batch lands in this one `put`. One write is one unit of the free
         plan's 1,000/day budget, and the same key also accepts only one write per second, so
         a single request per session is what keeps both limits clear. */
      for (const { category, action, count } of events) {
        if (category === "visit") {
          stats.visits = (stats.visits || 0) + count;
        } else if (category === "download") {
          stats.downloads[action] = (stats.downloads[action] || 0) + count;
        } else if (category === "modality") {
          stats.modalities[action] = (stats.modalities[action] || 0) + count;
        } else if (category === "milestone") {
          stats.milestones[action] = (stats.milestones[action] || 0) + count;
        }
      }
      stats.updated_at = Date.now();

      // Write back to KV
      await env.STATS_KV.put("aggregated_stats", JSON.stringify(stats));

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: "Failed to record stat" }), {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
      });
    }
  }

  return new Response("Method not allowed", { status: 405, headers: CORS_HEADERS });
}

