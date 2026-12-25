# QA Report — live-token mint hardening, Dec 25, 2026

Branch: `interview-prep-token-hardening-20261225` (from remote main
@ 64504c2). Scope: Preview/local only. **No promotion, no merge, no
alias move, production untouched, no spending.**

## Residual addressed

Dec 22 audit residual: `POST /api/live-token` minted a short-lived,
single-use, model/audio-locked Gemini Live token without
authentication, and requests with no Origin / no Sec-Fetch-Site
(non-browser clients) passed the CSRF guard. The app has no accounts
(public Beta demo, plans in localStorage), so requiring auth would
break the demo; the hardening below is what the code supports
without that.

## Changes

- `app/api/live-token/route.ts`
  - Positive same-origin proof REQUIRED: matching Origin host or
    `Sec-Fetch-Site: same-origin`. Cross-site, same-site (subdomain),
    mismatched/unparseable Origin, or no proof at all -> 403, mints
    nothing. (Previously no-proof passed.)
  - Custom CSRF header required: `x-voice-token-request: 1` -> else
    403. A cross-site browser request cannot add it without a CORS
    preflight the route never grants.
  - Mint quotas, per server instance (in-memory): per-IP 10/min and
    50/hr; global 60/min and 300/hr. Excess -> 429
    `rate_limited`/`mint_rate_limited` + `Retry-After`, which every
    caller already maps to the browser-voice fallback (Genie stays
    Talk-only; no text fallback added). Mint attempts count,
    including upstream failures. Per-IP map is size-bounded.
  - Token expiry 30 -> 15 minutes (client session cap is 9 minutes
    + 60s resumption grace, so legitimate sessions are unaffected);
    1-minute new-session window, single-use, model/audio lock
    unchanged.
  - Any declared request body -> 413 (was >256 KB; route reads no
    body and no caller sends one).
  - Every response `Cache-Control: no-store`. GET configured check,
    no-key 503, upstream-429 and 502 mappings unchanged.
- Token clients send the CSRF header (+ same-origin credentials,
  no-store): `lib/@shared/genie/src/token.ts` (Genie Talk + voice
  mock) and `components/LiveVoiceAnswer.tsx` (voice answers). Note:
  the shared genie copy now diverges from its sync source by this
  header — upstream the same change to the shared package before
  the next sync, or Genie/mock minting will 403 after a re-sync.
- Tests/docs: `scripts/token-hardening-check-2026-12-25.mjs`
  (`npm run test:token-hardening`), Dec 22 audit check updated,
  QUALITY-BAR + regression checklist A14.

## Evidence (local)

- `npm run test:token-hardening` — **29 passed, 0 failed**. Boots
  the production build against a stub upstream with a fake key (no
  real mint): bare POST 403 `same_origin_required` with zero
  upstream calls; cross-site Origin / cross-site and same-site
  fetch metadata 403; missing CSRF header 403; declared body 413;
  legitimate same-origin mint 200 (Origin match, and
  Sec-Fetch-Site same-origin alone); upstream body single-use,
  fieldMask-locked, 15.00m expiry / 1.00m new-session; key absent
  from response; per-IP 10 ok then 11th 429 + Retry-After; other IP
  unaffected; rotating IPs capped at exactly 60 mints/minute
  globally; no-key 503; upstream-429 mapping; no-store throughout;
  Talk-only invariant intact. Build inside the run: Next 16.4.6,
  routes /, /app, /api/live-token, /icon.svg.
- `npx tsc --noEmit` — clean.
- `node scripts/audit-check-2026-12-22.mjs` — **37 passed, 0
  failed**.
- `npm run regression` — **GREEN** (18/18 incl. live production
  homepage + /app 200, read-only).

## Preview verification

Branch push triggers a Vercel Preview (git integration). Probes are
kept minimal (free-tier CPU): deployment Ready check, one GET, and
POSTs that mint nothing (bare / cross-site / no-header -> expect
403). No legitimate mint is performed against Preview, so no real
token is burned. Results are recorded in the Dec 25 handoff report;
this file ships in the same Preview deploy and does not
self-certify the Preview result.

## Residuals / not claimed

- Minting is still unauthenticated by design (public demo). Origin,
  fetch-metadata and CSRF-header checks stop browser-based abuse
  and naive scripts, but a non-browser client can spoof all three;
  the quotas are the backstop there.
- Quotas are per server instance (in-memory): a distributed
  attacker across many IPs/instances can exceed them in aggregate,
  and counters reset on cold start. A hard global cap needs a
  shared store (new service/cost) or real auth — neither added.
- Per-IP keying trusts `x-forwarded-for`/`x-real-ip` as set by
  Vercel; off-platform spoofing weakens only the per-IP cap.
- Shared-NAT users share a per-IP bucket; hitting it downgrades
  Live to browser voice, never blocks the app.
- Chunked request bodies carry no Content-Length and are not read
  or processed, just not 413'd (unchanged from Dec 22).
- **Real phone/mic voice NOT verified** — Genie Talk, voice mock
  and voice answers under the new guard need a phone test; the
  local proof covers the mint contract, not the spoken session.
- Preview is not production; promotion needs separate approval
  (and the shared-genie header change upstreamed before any
  re-sync, per above).
