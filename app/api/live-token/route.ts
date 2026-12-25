import { NextResponse } from "next/server";

/**
 * POST /api/live-token — mint a short-lived ephemeral token for
 * Gemini Live (voice answer capture, Genie Talk, voice mock),
 * locked to gemini-3.8-live, AUDIO only.
 *
 * The long-lived key lives ONLY in the server env var GEMINI_API_KEY —
 * it is never sent to the browser, never logged, never echoed in any
 * response. The browser gets a single-use token that expires 15
 * minutes after minting and can only start a new session within 1
 * minute. (15 minutes still covers the client's 9-minute session cap
 * plus its 60-second resumption grace, with margin; it halves the
 * window a leaked/abused token could run a session for.)
 *
 * No key configured -> clean 503 { error: "not_configured" } and voice
 * falls back to the browser voice path. Upstream 429 or local quota
 * exceeded -> 429 { error: "rate_limited" }, which every caller maps
 * to the same browser-voice fallback (Genie stays Talk-only; there is
 * no text fallback). Any other upstream failure -> 502
 * { error: "token_unavailable" }. No stack traces, no key material.
 *
 * GET /api/live-token — lightweight configured check, no token
 * minted: { configured: boolean }. The voice controls use it to
 * decide whether the Live path + free-tier note show, even before
 * mic permission.
 *
 * Abuse hardening (Dec 25, 2026 — residual from the Dec 22 audit).
 * This app has no accounts (public Beta demo, plans in localStorage),
 * so minting cannot require auth without breaking the demo. Instead:
 *   1. Positive same-origin proof is REQUIRED: a matching Origin
 *      host, or Sec-Fetch-Site: same-origin. Cross-site / same-site
 *      fetch metadata, a mismatched or unparseable Origin, or NO
 *      proof at all (the old residual: bare curl passed) -> 403.
 *   2. A custom header (x-voice-token-request: 1) is required. A
 *      cross-site browser request cannot add it without a CORS
 *      preflight, which this route never grants — classic CSRF
 *      defence in depth on top of the origin check.
 *   3. Per-IP and global mint quotas (see below) bound quota burn
 *      even when 1+2 are spoofed by a non-browser client. Headers
 *      are spoofable outside a browser; these quotas are the real
 *      backstop, and they are per server instance (in-memory), so a
 *      distributed attacker across many instances/IPs can exceed
 *      them in aggregate. A hard global cap would need a shared
 *      store or real auth — neither exists in this free demo, and
 *      that residual is stated, not hidden.
 *   4. The route reads no body; any declared body -> 413.
 *   5. Every response is Cache-Control: no-store.
 *
 * Wire shape (verified against the live endpoint Nov 29, 2026, via
 * the IndiaInvest build): the REST field for the constraints is
 * `bidiGenerateContentSetup` — the SDK name `liveConnectConstraints`
 * is NOT a valid REST field and Google rejects the request with
 * "Unknown name ... at 'auth_token'". `fieldMask` locks ONLY the
 * model and the audio modality: everything else in the setup (system
 * instruction, transcriptions, session resumption) still comes from
 * the Live connection itself. Without a fieldMask the token's setup
 * would replace the connection's setup entirely and the session
 * would lose its instructions.
 *
 * Test hook (no production effect): GEMINI_AUTH_TOKENS_URL overrides
 * the Google endpoint, so the test suite can point the route at a
 * local stub and prove the token is returned and the key is not.
 */
export const dynamic = "force-dynamic";

const LIVE_MODEL = "gemini-3.8-live";
const AUTH_TOKENS_URL =
  process.env.GEMINI_AUTH_TOKENS_URL ??
  "https://generativelanguage.googleapis.com/v1beta/auth_tokens";

/** Custom CSRF header every in-app caller sends (see header note 2). */
const CSRF_HEADER = "x-voice-token-request";

/**
 * Mint quotas. Legitimate use mints once per Live session start plus
 * once per resumption reconnect (every ~9 minutes in a long Genie
 * Talk), so even a heavy demo hour — Genie + a mock + voice answers
 * on many questions — stays well under the per-IP hour cap. Hitting
 * a cap only downgrades Live to browser voice (429 mapping above);
 * it never blocks the app. The global caps bound total burn from
 * one instance when IPs rotate.
 */
const IP_PER_MINUTE = 10;
const IP_PER_HOUR = 50;
const GLOBAL_PER_MINUTE = 60;
const GLOBAL_PER_HOUR = 300;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** Bound the per-IP map so IP rotation cannot grow memory unbounded. */
const MAX_TRACKED_IPS = 10_000;

function isoIn(minutes: number): string {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function json(
  body: Record<string, unknown>,
  status = 200,
  headers: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

/**
 * Same-origin / CSRF guard. Returns a blocking response, or null to
 * proceed. See the header note for the reasoning; the key change
 * from Dec 22 is that absence of proof now blocks instead of passes.
 */
function guard(request: Request): NextResponse | null {
  const len = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(len) && len > 0) {
    return json({ error: "payload_too_large" }, 413);
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite !== "same-origin") {
    return json({ error: "cross_site_forbidden" }, 403);
  }
  let sameOriginProof = fetchSite === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin !== null) {
    try {
      if (!host || new URL(origin).host !== host) {
        return json({ error: "cross_site_forbidden" }, 403);
      }
      sameOriginProof = true;
    } catch {
      return json({ error: "cross_site_forbidden" }, 403);
    }
  }
  if (!sameOriginProof) {
    return json({ error: "same_origin_required" }, 403);
  }
  if (request.headers.get(CSRF_HEADER) !== "1") {
    return json({ error: "csrf_header_required" }, 403);
  }
  return null;
}

/* ---------------- Mint quotas (per instance, in-memory) ---------------- */

interface Bucket {
  minute: number[];
  hour: number[];
}

const globalBucket: Bucket = { minute: [], hour: [] };
const ipBuckets = new Map<string, Bucket>();

function prune(bucket: Bucket, now: number): void {
  while (bucket.minute.length && bucket.minute[0] <= now - MINUTE_MS) {
    bucket.minute.shift();
  }
  while (bucket.hour.length && bucket.hour[0] <= now - HOUR_MS) {
    bucket.hour.shift();
  }
}

/** Seconds until this bucket may mint again, or null if under quota. */
function retryAfterSeconds(
  bucket: Bucket,
  now: number,
  perMinute: number,
  perHour: number,
): number | null {
  prune(bucket, now);
  let wait = 0;
  if (bucket.minute.length >= perMinute) {
    wait = Math.max(wait, bucket.minute[0] + MINUTE_MS - now);
  }
  if (bucket.hour.length >= perHour) {
    wait = Math.max(wait, bucket.hour[0] + HOUR_MS - now);
  }
  return wait > 0 ? Math.max(1, Math.ceil(wait / 1000)) : null;
}

/**
 * Client IP for quota keying. On Vercel, x-forwarded-for / x-real-ip
 * are set by the platform. Elsewhere they can be spoofed — that only
 * weakens the per-IP cap, never the global one. Unknown clients
 * share one bucket. The IP is held in memory only, never logged.
 */
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const raw = (forwarded?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "")
    .trim()
    .slice(0, 64);
  return /^[0-9a-fA-F:.]+$/.test(raw) ? raw : "unknown";
}

function ipBucket(ip: string, now: number): Bucket {
  const existing = ipBuckets.get(ip);
  if (existing) {
    // Refresh insertion order so eviction drops the stalest first.
    ipBuckets.delete(ip);
    ipBuckets.set(ip, existing);
    return existing;
  }
  if (ipBuckets.size > 2048) {
    for (const [key, bucket] of ipBuckets) {
      prune(bucket, now);
      if (bucket.hour.length === 0) ipBuckets.delete(key);
    }
  }
  while (ipBuckets.size >= MAX_TRACKED_IPS) {
    const oldest = ipBuckets.keys().next().value;
    if (oldest === undefined) break;
    ipBuckets.delete(oldest);
  }
  const bucket: Bucket = { minute: [], hour: [] };
  ipBuckets.set(ip, bucket);
  return bucket;
}

/**
 * Check per-IP + global quotas and, if both pass, record this mint
 * attempt (attempts count, including upstream failures, so a retry
 * storm cannot bypass the cap). Returns a 429 response or null.
 */
function consumeQuota(request: Request): NextResponse | null {
  const now = Date.now();
  const ip = ipBucket(clientIp(request), now);
  const ipWait = retryAfterSeconds(ip, now, IP_PER_MINUTE, IP_PER_HOUR);
  const globalWait = retryAfterSeconds(
    globalBucket,
    now,
    GLOBAL_PER_MINUTE,
    GLOBAL_PER_HOUR,
  );
  const wait = Math.max(ipWait ?? 0, globalWait ?? 0);
  if (wait > 0) {
    return json(
      { error: "rate_limited", reason: "mint_rate_limited" },
      429,
      { "Retry-After": String(wait) },
    );
  }
  ip.minute.push(now);
  ip.hour.push(now);
  globalBucket.minute.push(now);
  globalBucket.hour.push(now);
  return null;
}

export async function POST(request: Request): Promise<NextResponse> {
  const blocked = guard(request);
  if (blocked) return blocked;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return json({ error: "not_configured", reason: "voice_key_missing" }, 503);
  }
  const limited = consumeQuota(request);
  if (limited) return limited;
  let upstream: Response;
  try {
    upstream = await fetch(AUTH_TOKENS_URL, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uses: 1,
        expireTime: isoIn(15),
        newSessionExpireTime: isoIn(1),
        // See the header comment: the wire field is
        // bidiGenerateContentSetup, and fieldMask locks only the model
        // + audio modality so the connection's own system instruction
        // still applies.
        fieldMask: "model,generationConfig.responseModalities",
        bidiGenerateContentSetup: {
          model: `models/${LIVE_MODEL}`,
          generationConfig: {
            responseModalities: ["AUDIO"],
          },
        },
      }),
    });
  } catch {
    return json(
      { error: "token_unavailable", reason: "upstream_unreachable" },
      502,
    );
  }
  if (!upstream.ok) {
    if (upstream.status === 429) {
      return json(
        { error: "rate_limited", reason: "free_tier_unavailable" },
        429,
      );
    }
    return json(
      {
        error: "token_unavailable",
        reason: "upstream_error",
        upstreamStatus: upstream.status,
      },
      502,
    );
  }
  let data: unknown;
  try {
    data = await upstream.json();
  } catch {
    return json(
      { error: "token_unavailable", reason: "bad_upstream_response" },
      502,
    );
  }
  const name =
    data && typeof data === "object" && "name" in data
      ? (data as { name?: unknown }).name
      : undefined;
  if (typeof name !== "string" || !name) {
    return json(
      { error: "token_unavailable", reason: "bad_upstream_response" },
      502,
    );
  }
  return json({ token: name });
}

/** Lightweight configured check — mints no token, calls no upstream. */
export async function GET(): Promise<NextResponse> {
  return json({ configured: Boolean(process.env.GEMINI_API_KEY) });
}
