# 07 — Edge, Deployment, and PWA

The app is fully functional with no server. Everything here is an optional enhancement layer that only
activates when the build is served over HTTP(S) from Cloudflare Pages.

## Edge topology

```
Cloudflare Pages project "tongueblock"   (wrangler.toml → pages_build_output_dir = "Webpage")
├── wrangler.toml               → [[kv_namespaces]] STATS_KV (real 32-hex id — never a namespace name)
├── functions/_middleware.js    → 404s the toolchain; password gate for all non-/api routes
├── functions/api/stats.js      → community stats & anonymous telemetry ledger (exempt from the gate)
├── functions/api/tts.js        → neural speech proxy (exempt from the gate)
├── Webpage/_headers            → security headers + robots directives for the download artefacts
└── Webpage/ (static)           → index.html, sw.js, manifest.json, icons/, standalone/,
                                  404.html, robots.txt, sitemap.xml, og-image.png
```

**The output directory is public.** Everything inside `Webpage/` is fetchable as-is, which is why the build
toolchain and the un-concatenated source tree are answered with a plain `404` by `_middleware.js`
(`/src/*`, `*.py`, `*.md`, `*.map`, `/__pycache__/*`). A secret must therefore never be written into that
directory: a stale `Webpage/cloudflare-worker.js` (a duplicate of the TTS gateway) once shipped a signing key
to `https://tongueblock.pages.dev/cloudflare-worker.js` until 2026-10-17, when the file was deleted and the
key moved server-side. See [`../SECURITY-REVIEW.md`](../SECURITY-REVIEW.md).

## Password gate (`functions/_middleware.js`)

| Condition | Result |
|---|---|
| Path is toolchain/source (`/src/*`, `*.py`, `*.md`, `*.map`, `/__pycache__/*`, `/cloudflare-worker.js`) | `404`, checked **before** the gate so it applies in every deployment |
| `env.PASSWORD` unset | Access allowed — the gate is opt-in |
| Path starts with `/api/` | Bypassed, so the TTS proxy works for the login page too |
| Valid `auth-token` cookie | Allowed through |
| `POST` with correct password | `302` to `/`, sets the cookie |
| `POST` with wrong password | `401` login page with an error |
| No cookie | `200` login page |

Token design: an **HMAC-SHA256 signature over `auth:${unixTimestamp}`**, keyed by the password itself, encoded
as `${timestamp}.${hexSig}`. Verification rejects malformed tokens, timestamps older than 30 days, and
timestamps more than 5 minutes in the future. Password comparison is byte-wise constant time
(`timingSafeEqualStrings`). The cookie is `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` (30 days).

Operational note: the gate deliberately allows **all** of `/api/`, so the TTS proxy is public. It is
rate-limited only by the text-length cap below.

## Feedback relay — removed (2026-12-09)

The in-app *Send Feedback* sheet and its Telegram relay (`functions/api/feedback.js`) were removed at the
owner's request: learners contact the owner on social media or WhatsApp instead. There is no `/api/feedback`
endpoint any more; a request to it gets the static site's 404. The `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_CHAT_ID` and `FEEDBACK_RATE_SALT` Pages bindings are unused and can be deleted, and old
`fb:*` keys in `STATS_KV` expire on their own within 26 hours. A device that once sent feedback keeps an
inert `tongueblock.feedback.sent` localStorage entry; nothing reads it.

## TTS proxy (`functions/api/tts.js`)

Accepts `GET` and `POST`; parameters `text`, `voice`, `lang`, `speed`, `pitch` (query string or JSON body).

| Concern | Implementation |
|---|---|
| Voice resolution | `VOICE_ALIASES` (e.g. `fi-male`) → explicit voice → `DEFAULT_VOICES[lang]` → Finnish fallback |
| Injection safety | Voice names must match `/^[a-zA-Z0-9-]+$/`; text is XML-escaped before SSML assembly; `TTS_REGION` must match `/^[a-z0-9-]+$/` before it reaches a hostname |
| Quota | Text longer than **500 characters** → `400` |
| Clamping | `speed` clamped to `0.2–2.0`, `pitch` to `-50–50`, converted to SSML `prosody` percentages |
| Callers | Origin allowlist: no `Origin`, the deployment's **own origin** (`new URL(request.url).origin`, whatever the hostname), `null` / `file://`, `tongueblock.pages.dev`, `*.tongueblock.pages.dev` (pattern `^https://([a-z0-9-]+\.)?tongueblock\.pages\.dev$` — until `v2026.12.0801` an optional label let **any** `*.pages.dev` site pass), `localhost`/`127.0.0.1`. Anything else → `403`. A request **without** `Origin` that is `Sec-Fetch-Site: cross-site` and carries a foreign `Referer` (an `<audio src>` hotlink) is refused by `isForeignHotlink()` in both functions; the `file://` copies send no Referer and pass. The own-origin rule (shared with `/api/stats`) exists because browsers send `Origin` on same-origin POSTs: without it a custom domain would refuse the app's own calls |
| Output | `audio-24khz-48kbitrate-mono-mp3` with `Cache-Control: public, max-age=604800, immutable` (7 days) |
| User-Agent | Sent explicitly (`okhttp/4.5.0`): Workers `fetch` sends none, and the speech edge answers `400` without one |

### Speech credentials

Set `TTS_KEY` and `TTS_REGION` as private server environment variables for an Azure AI Speech resource you own. Never commit credentials. The backend no longer supports extracted client signing credentials or legacy sign-in fallbacks.

A missing or rejected credential returns `503`; the client falls back to device voices for the session. A transient upstream error returns `500`. No cloud synthesis is required for basic learning and offline device voices.

`GET /api/tts?probe=1` → `{"configured":true|false}` (`no-store`). It exists so Settings never advertises a
voice the deployment cannot deliver: the Audio tab reads the answer and says *"Device voices only"* when the
proxy has no credential.

Default voices: `fi → fi-FI-NooraNeural`, `et → et-EE-AnuNeural`, `ne → ne-NP-HemkalaNeural`, `en → en-GB-RyanNeural` (with `*-female` / `*-male` aliases in `VOICE_ALIASES`). Registering a new
language means extending `DEFAULT_VOICES` (keyed by the two-letter code the client sends) and optionally
`VOICE_ALIASES`.

## Security headers (`Webpage/_headers`)

`X-Frame-Options: SAMEORIGIN` · `X-Content-Type-Options: nosniff` ·
`Referrer-Policy: strict-origin-when-cross-origin` · `Permissions-Policy: camera=(), geolocation=(), payment=()` ·
`Strict-Transport-Security: max-age=31536000` · `Content-Security-Policy` (below).

The CSP is necessarily permissive about inline code — the entire app is one inline `<style>` and one inline
`<script>` — so it earns its keep by pinning *where* things may come from and by removing whole classes of
injection:

```
default-src 'self'; base-uri 'self'; object-src 'none';
script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com;
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src 'self' data: https://fonts.gstatic.com;
img-src 'self' data: blob:; media-src 'self' data: blob:;
connect-src 'self' https://tongueblock.pages.dev https://*.tongueblock.pages.dev https://cloudflareinsights.com;
frame-ancestors 'self'; form-action 'self'; manifest-src 'self'; worker-src 'self' blob:;
upgrade-insecure-requests
```

Two entries are load-bearing and easy to break:

- **`static.cloudflareinsights.com` + `cloudflareinsights.com`** — Pages injects its Web Analytics beacon
  into every response. Without these, the beacon is blocked and traffic reporting silently stops (observed
  live on `v2026.10.1720`, fixed in `v2026.10.1721`).
- **`connect-src` includes the production origin** — `file://` copies and `localhost` builds post their
  telemetry and speech requests cross-origin to `tongueblock.pages.dev`.

## Crawl & discovery files (static, in `Webpage/`)

| File | Role |
|---|---|
| `robots.txt` | Allow all, disallow `/api/`, `/standalone/`, `/TongueBlock` **and** `/TongueBlock.html` (Pages 308-redirects the `.html` form to the clean URL), point at the sitemap |
| `sitemap.xml` | One URL (`/`) — the app is a single client-rendered page. `<lastmod>` is rewritten from the build date by `build.py`, so it cannot go stale |
| `404.html` | Branded, theme-aware not-found page. Its presence is what makes Pages answer unknown paths with a real **404** instead of the 200 SPA fallback |
| `og-image.png` | 1200×630 social card referenced by `og:image` / `twitter:image` |

`index.html` carries `description`, `canonical`, Open Graph, Twitter card and `SoftwareApplication` JSON-LD.
The canonical URL is the `__CANONICAL_URL__` token, replaced per artefact by `build.py` — the site root for
`index.html`/`TongueBlock.html`, and each file's own path for the standalone builds, so a downloaded copy
never claims to be the index. Every other absolute site URL in the `<head>` (`og:image`, `twitter:image`,
JSON-LD `url` / `image`) is the `__SITE_URL__` token, and the build also rewrites the sitemap `<loc>` and the
`robots.txt` Sitemap line, all from `SITE_URL` in `build.py` (overridable with `TB_SITE_URL`). Moving to a
custom domain is therefore that one value plus the Cloudflare dashboard configuration; keep
`tongueblock.pages.dev` serving, because offline copies call its `/api/*` directly.

### Keeping the metadata true

These files are hand-maintained. `build.py` substitutes `__CANONICAL_URL__` and `__SITE_URL__`, rewrites the sitemap's
`<lastmod>` and `<loc>` host, and asserts that `SITE_TITLE` (a constant in `build.py`) still appears verbatim in the
template — but nothing regenerates a description, an Open Graph tag or the JSON-LD language list. That is
the surface that rots first, because adding a course touches several strings and the app keeps working
perfectly when only some of them are updated.

| Surface | Lives in | Drifts when |
|---|---|---|
| `SITE_TITLE`, course `title` | `Webpage/build.py`, each `course.json` | the title is reworded in the template but not the constant, or a course is renamed |
| `<title>`, `og:title`, `twitter:title`, JSON-LD `alternateName` | `Webpage/src/template.html` | a reword — they must equal `SITE_TITLE` **verbatim**, because every standalone artifact replaces exactly that string with its own course title |
| `meta name="description"`, `og:description`, `twitter:description`, JSON-LD `description` | `Webpage/src/template.html` | a course is added or retired: each names the full course set |
| JSON-LD `inLanguage` | `Webpage/src/template.html` | a language is added. The list is every language the app **speaks** — the union of `LANGUAGES[].from` and `LANGUAGES[].to` — so a course that only teaches *into* English still contributes its source code (`az-en` → `az`) |
| `<noscript>` course paragraph | `Webpage/src/template.html`, top of `<body>` | a course is added — it is the only course text a non-JavaScript crawler reads |
| `name`, `short_name`, `description` | `Webpage/manifest.json` | the product name or the course set changes |

**Refresh and verify:** Step 3 of [`00-Development/00-After-Work-Steps.md`](../00-Development/00-After-Work-Steps.md) is the human checklist, and **recipe 13** in
[`08-invariants-and-traps.md`](./08-invariants-and-traps.md#verification-recipes) is the mechanical audit: it
fails when `inLanguage` and `LANGUAGES` disagree, when `manifest.json` drifts from `SITE_TITLE`, or when an
artifact kept `__CANONICAL_URL__` or the wrong title. Run it **after** the build — the audit reads the
compiled artifacts, so an unbuilt template edit looks verified while the deployed `index.html` still carries
the old metadata. Neither `verify_prompts.py` nor `verify_insights.py` looks at any of this.

## PWA layer

| File | Role |
|---|---|
| `manifest.json` | Install identity: name, `start_url`/`scope` `./`, `display: standalone`, dark theme/background colours (`#0B0F19`), 192 + 512 icons (512 also maskable). **No version field.** |
| `sw.js` | Cache-first offline shell; owns `APP_VERSION` and `CACHE_NAME = 'tongueblock-' + APP_VERSION` |

Service-worker lifecycle:

1. `install` precaches only the core shell (`STATIC_ASSETS`: `./`, `./index.html`, `./manifest.json`, `./icons/icon-192.png`, `./icons/icon-512.png`, i.e. one copy of the app — the current byte size is stamped in [`README.md`](./README.md)) rather than duplicating the standalone HTML bundles (cached on demand when requested; the unused `ON_DEMAND_BUNDLES` list was removed in `v2026.12.0801`), and calls `skipWaiting()` **only when messaged**.
2. `activate` deletes every cache whose key is not the current `CACHE_NAME` — this is why the version bump
   matters: forgetting it means learners keep a stale cached app.
3. A `message` listener honours `SKIP_WAITING`.
4. Fetch handling serves from cache (updating in the background via stale-while-revalidate), falls back to network, and caches successful same-origin responses. An offline **navigation** the cache has never seen falls back to the cached shell (`./`, then `./index.html`) instead of the browser error page. A network request is started synchronously, both the background refresh and a first-visit `cache.put()` are registered on `event.waitUntil()`/awaited before a cache-miss response is delivered, so the worker cannot stop before the write lands (a lost write meant a stale or never-cached offline copy). A cache-write failure never fails a good response.
   **Only `GET` requests are handled, and `/api/*` is never cached.** This is hygiene rather than a
   bug fix: the Cache API refuses to match a non-`GET` request against a cached `GET` (spec: *"if
   `ignoreMethod` is false and request's method is not `GET`, return false"*), so the worker can
   never have swallowed a telemetry beacon. The **actual** cause of the "Community Stats flat in the
   installed PWA" report is recorded in [`../log.md`](../log.md) (2026-10-19 21:20): the visit ping
   was session-guarded and an installed PWA is resumed rather than reloaded, and lesson completions
   in Match and Hands-Free modes never sent a milestone. Both are fixed in `14_stats.js`,
   `11_match.js` and `06_player.js`. `/api/tts` keeps only its network-with-offline-fallback path.

The client ([`../Webpage/src/js/12_app.js`](../Webpage/src/js/12_app.js)) registers the worker **only** over
`http:`/`https:` (never `file://`), shows the "New version available" banner when a worker is waiting, and on
`controllerchange` reloads once to pick up the fresh bundle. It also re-checks for updates on tab focus,
on `visibilitychange`, and every 30 minutes.

### The community-stats KV budget

`/api/stats` keeps its counters in **one** KV key (`aggregated_stats`), so every accepted POST costs one KV
read *and* one KV write. The Workers KV free plan allows **1,000 writes/day** and **1 write/second to any one
key**, which makes a per-event POST unworkable: one learner switching modes a few times could spend a visible
share of the daily budget, and the same key could not take the traffic. Cloudflare warned at **50%** of the
limit on 2026-10-23, which is what drove the change.

- **Batch in the client, not in the Worker.** A Pages Function is stateless with no timer, so "flush later"
  can only happen on the client. [`14_stats.js`](../Webpage/src/js/14_stats.js) queues events in memory and
  sends `{ events: [{ category, action, count }] }` once — on `visibilitychange → hidden`, on `pagehide`, or
  after `FLUSH_MAX_AGE_MS` (5 min). A session is therefore **one write**, not one per event.
- **`pagehide`, never `unload`.** iOS never fires `unload` for a backgrounded PWA, and a resumed home-screen
  app may not reload for days.
- **`Stats.modality(mode)` counts once per page session**, not once per tap: re-tapping the active mode used
  to fire a request every time. It is also how the **written** test zone reports a modality — it has no mode
  button, and before this gate `modality/written` was never sent at all while the Settings bar advertised it.
- **Reads are budgeted too** (100,000/day): the stats panel re-renders on every tab switch, so `fetchStats`
  reuses the last live payload for `FETCH_MIN_GAP_MS` (30 s) instead of reading KV again.
- **Server caps** (`MAX_BATCH_ENTRIES` 12, `MAX_EVENT_COUNT` 50) exist because `isAllowedOrigin` accepts a
  request with **no** `Origin` header, so a plain HTTP client can post here: a batch must not be able to turn
  one allowed request into an unbounded counter jump. The legacy single-event shape is still accepted, because
  standalone `file://` copies already downloaded by learners send it.
- **Never send one POST per event again.** Adding a new counter is fine — it rides the existing batch — but a
  new `Stats.track()` call site on a high-frequency interaction (a keystroke, a prompt advance, a scroll) puts
  the daily quota at risk. If write pressure ever returns, the next move is **Workers Analytics Engine**
  (100,000 data points/day on the free plan, and atomic), not a bigger debounce.

## Deployment flow

The **procedure** — build once, verify the changed surface, log, commit, and push only when the owner asks —
is the everyday flow in [`agent_instructions/GitPushMD.md`](./agent_instructions/GitPushMD.md) §1–2, with the
pre-push gate in §2 of that file. This section records only what is specific to the edge.

`index.html` is generated from the same sources as `TongueBlock.html`. Cloudflare Pages re-runs the build
before publishing, so its build command must preserve the committed version. The build script recognizes
Cloudflare's `CF_PAGES=1` environment and defaults to no bump there; configure the Pages command explicitly as
`python3 Webpage/build.py --no-bump` as well. Thus local artifacts, the deployed app, and the PWA cache carry
the same version for a release. This corrects the earlier behavior where a Pages build independently bumped
the version and appeared one build ahead. When confirming a release, compare the live service-worker version
(`curl -s https://tongueblock.pages.dev/sw.js | grep -o "v2026[0-9.]*"`) with the committed source version.
A push that touches none of the project's watched paths — documentation only, e.g. `.agent/**` + `log.md` —
may not trigger a deployment; lack of a new version is not evidence of a failed deployment in that case.

---

_Verified: 2026-12-28 (`v2026.12.2801`) — discovery metadata and canonical URL substitutions checked across 13 artifacts; the removed domain-readiness note is no longer linked. Earlier: 2026-12-09 (`v2026.12.0904`) — feedback relay removed; two Pages Functions remain (`stats`, `tts`) behind `_middleware.js`. Earlier, verified locally: 2026-12-08 (`v2026.12.0801`) — origin pattern fixed and offline navigation fallback added._

Live release check: 2026-11-05 11:57 EET — the public page runtime, header/footer version badges and `/sw.js` all report `v2026.11.0504` after release commit `0e001cf`. This confirms deployment version alignment; it is not a separate live interaction or installed-device test.
