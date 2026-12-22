# QA Report — Interview Prep Coach audit, Dec 22, 2026

Branch: `interview-prep-audit-fix-20261222` (from main @ 7b2a1d2)
Scope: Preview QA only. **No promotion, no alias move, production
https://interview-prep-coach-seven.vercel.app untouched.** Max 1 Preview
deploy (Vercel free Fluid CPU ~75% used, auto-pause risk).

## Changes (additive / zero logic change)

- `next.config.ts`: `poweredByHeader: false`; security headers on all
  routes (`/:path*`): CSP, `Permissions-Policy: microphone=(self),
  camera=(), geolocation=()`, `Referrer-Policy:
  strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`.
  CSP: `default-src 'self'; script-src 'self' 'unsafe-inline' blob:;
  worker-src 'self' blob:; media-src 'self' blob:; connect-src 'self'
  https: wss:; img-src 'self' data: blob:; style-src 'self'
  'unsafe-inline'; font-src 'self' data:; base-uri 'self'; form-action
  'self'; object-src 'none'; frame-ancestors 'none'`.
  `blob:` is load-bearing: Genie Live loads its AudioWorklet processor
  from a blob URL (`lib/@shared/genie/src/live.ts`,
  `URL.createObjectURL`).
- `app/api/live-token/route.ts`: CSRF/abuse guard on POST before
  minting — `Sec-Fetch-Site: cross-site` → 403, Origin host ≠ Host →
  403, declared Content-Length > 256 KB → 413 (route reads no body).
  GET configured check unchanged. Token minting logic unchanged.
- Beta labelling: `(Beta)` in layout + hero title/description; visible
  Beta badge in hero (next to "Free forever") and in the /app navbar
  (navbar container wraps instead of overflowing at 390px).
- `app/globals.css` (additive): reaffirmed `overflow-x: clip` on
  html/body; phone `.btn`/`.btn-sm`/hero nav links min-height 44px
  (.btn-sm was 40px).
- Zero logic change to voice, scoring, or plan generation. Genie
  Talk-only invariant intact (regression A2/A3 + audit check).

## Evidence (local, pre-deploy)

- `node scripts/audit-check-2026-12-22.mjs` — **34 passed, 0 failed**
  (headers/CSP incl. blob:, CSRF guard, 413 cap, GET check, Beta,
  poweredBy off, overflow/44px, Talk-only).
- `npx tsc --noEmit` — clean.
- `npm run build` — success (Next 16.4.6; routes /, /app,
  /api/live-token, /icon.svg).
- `npm run regression` — **GREEN, 18/18** (includes 2 GETs against
  live production homepage + /app, both 200; production read-only).

## Preview verification

Performed post-push with minimal probes (1–2 GETs for headers/Beta +
one cross-site-Origin POST to /api/live-token expecting 403, which
mints nothing). Results are recorded in the Dec 22 handoff report;
this file ships in the same single Preview deploy to avoid a second
deploy burn, so it does not self-certify the Preview result.

## Residuals / not claimed

- CSP `script-src 'unsafe-inline'` (Next inline bootstrap + inline
  theme script in `app/layout.tsx`) and `blob:` are load-bearing;
  tightening needs real-phone voice testing first.
- `connect-src https: wss:` is broad (Gemini Live endpoints).
- Body cap is Content-Length based; the route reads no body, so a
  chunked oversize body is not read or processed, just not 413'd.
- No-Origin / no-Sec-Fetch-Site requests pass the CSRF guard
  (non-browser clients); the token is short-lived, single-use,
  model/audio-locked, but minting is not authenticated.
- **Real phone/mic voice NOT verified** — no claim that voice works
  under the new CSP on a device; that needs a phone test.
- Plans/data remain in shared browser localStorage (per-browser,
  not per-user accounts); Beta labelling does not change that.
- Preview is not production; promotion needs separate approval.
