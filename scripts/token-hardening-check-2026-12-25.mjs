#!/usr/bin/env node
/**
 * Live-token hardening checks (Dec 25, 2026).
 *
 * Boots the production build locally against a STUB upstream
 * (GEMINI_AUTH_TOKENS_URL) with a fake key — no real token is ever
 * minted and no real key is used — and proves over HTTP:
 *   - same-origin proof is required (bare no-Origin POST now 403s,
 *     the Dec 22 residual), cross-site / same-site metadata 403s,
 *     mismatched Origin 403s, missing CSRF header 403s;
 *   - legitimate same-origin browser-shaped requests still mint
 *     (Origin match, or Sec-Fetch-Site: same-origin), so Genie Talk,
 *     voice mock and voice answers keep working;
 *   - token stays single-use, model/audio-locked, 15-minute expiry,
 *     1-minute new-session window, key never in the response;
 *   - per-IP quota (10/min) and global quota (60/min) return 429
 *     mint_rate_limited + Retry-After, which callers map to the
 *     browser-voice fallback;
 *   - no-key 503 and upstream-429 mapping unchanged;
 *   - every response is Cache-Control: no-store;
 *   - Genie Talk-only invariant intact.
 *
 * Usage: node scripts/token-hardening-check-2026-12-25.mjs
 * (builds first unless SKIP_BUILD=1). Exit 0 = green.
 */
import { spawn, spawnSync } from "child_process";
import fs from "fs";
import http from "http";
import net from "net";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FAKE_KEY = "test-fake-key-do-not-use";
let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (ok) pass += 1;
  else fail += 1;
}
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

/* ---------- static invariants ---------- */
const route = read("app/api/live-token/route.ts");
check("route requires same-origin proof", route.includes("same_origin_required"));
check("route requires CSRF header", route.includes("x-voice-token-request"));
check("route quotas present", route.includes("IP_PER_MINUTE = 10") &&
  route.includes("IP_PER_HOUR = 50") &&
  route.includes("GLOBAL_PER_MINUTE = 60") &&
  route.includes("GLOBAL_PER_HOUR = 300"));
check("token expiry shortened to 15m", route.includes("expireTime: isoIn(15)"));
check("shared Genie/Mock client sends CSRF header",
  read("lib/@shared/genie/src/token.ts").includes('"x-voice-token-request": "1"'));
check("voice-answer client sends CSRF header",
  read("components/LiveVoiceAnswer.tsx").includes('"x-voice-token-request": "1"'));
check("MockInterview uses shared token client",
  read("components/MockInterview.tsx").includes("fetchLiveToken"));
check("Genie Talk-only invariant intact",
  read("lib/genie.ts").includes("never offer help by text or typing") &&
  read("lib/genie.ts").includes("no text input"));

if (process.env.SKIP_BUILD !== "1") {
  const build = spawnSync("npm", ["run", "build"], { cwd: ROOT, stdio: "inherit" });
  if (build.status !== 0) {
    console.log("\nTOKEN HARDENING: RED (build failed)");
    process.exit(1);
  }
}

/* ---------- stub upstream ---------- */
const upstreamCalls = [];
const stub = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    upstreamCalls.push({ headers: req.headers, body });
    if (req.headers["x-goog-api-key"] === "upstream-429-key") {
      res.writeHead(429, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "quota" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ name: "auth_tokens/stub-token-xyz" }));
  });
});
await new Promise((r) => stub.listen(0, "127.0.0.1", r));
const stubUrl = `http://127.0.0.1:${stub.address().port}/auth_tokens`;

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
    s.on("error", reject);
  });
}

async function startApp(env) {
  const port = await freePort();
  const child = spawn("npx", ["next", "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: { ...process.env, GEMINI_AUTH_TOKENS_URL: stubUrl, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`next start exited: ${log}`);
    try {
      const res = await fetch(`${base}/api/live-token`);
      if (res.ok) break;
    } catch { /* not up yet */ }
    if (Date.now() > deadline) throw new Error(`next start timeout: ${log}`);
    await new Promise((r) => setTimeout(r, 300));
  }
  return { child, base, port };
}

async function stopApp(app) {
  if (!app || app.child.exitCode !== null) return;
  app.child.kill("SIGTERM");
  await Promise.race([
    new Promise((r) => app.child.once("exit", r)),
    new Promise((r) => setTimeout(r, 5000)),
  ]);
  if (app.child.exitCode === null) app.child.kill("SIGKILL");
}

async function post(app, headers = {}, body) {
  const res = await fetch(`${app.base}/api/live-token`, {
    method: "POST",
    headers,
    body,
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* keep {} */ }
  return { status: res.status, json, text, headers: res.headers };
}
const validHeaders = (app, extra = {}) => ({
  Origin: app.base,
  "x-voice-token-request": "1",
  ...extra,
});

try {
  /* ---------- instance A: guard + legitimate mint ---------- */
  let app = await startApp({ GEMINI_API_KEY: FAKE_KEY });
  try {
    const get = await fetch(`${app.base}/api/live-token`);
    const getJson = await get.json();
    check("GET configured=true, no-store", get.status === 200 &&
      getJson.configured === true &&
      (get.headers.get("cache-control") ?? "").includes("no-store"));

    const before = upstreamCalls.length;
    let r = await post(app, {});
    check("bare POST (no Origin/metadata/header) 403, mints nothing",
      r.status === 403 && r.json.error === "same_origin_required" &&
      upstreamCalls.length === before, `HTTP ${r.status} ${r.json.error}`);
    check("403 is no-store",
      (r.headers.get("cache-control") ?? "").includes("no-store"));

    r = await post(app, validHeaders(app, { Origin: "https://evil.example" }));
    check("cross-site Origin 403", r.status === 403 &&
      r.json.error === "cross_site_forbidden" && upstreamCalls.length === before);

    r = await post(app, validHeaders(app, { "Sec-Fetch-Site": "cross-site" }));
    check("Sec-Fetch-Site cross-site 403", r.status === 403 &&
      upstreamCalls.length === before);

    r = await post(app, validHeaders(app, { "Sec-Fetch-Site": "same-site" }));
    check("Sec-Fetch-Site same-site (subdomain) 403", r.status === 403 &&
      upstreamCalls.length === before);

    r = await post(app, { Origin: app.base });
    check("same-origin but missing CSRF header 403", r.status === 403 &&
      r.json.error === "csrf_header_required" && upstreamCalls.length === before);

    r = await post(app, validHeaders(app), "x");
    check("declared body 413", r.status === 413 && upstreamCalls.length === before);

    const t0 = Date.now();
    r = await post(app, validHeaders(app, { "Sec-Fetch-Site": "same-origin" }));
    check("legitimate same-origin mint 200 + token", r.status === 200 &&
      r.json.token === "auth_tokens/stub-token-xyz", `HTTP ${r.status}`);
    check("mint response no-store, key absent",
      (r.headers.get("cache-control") ?? "").includes("no-store") &&
      !r.text.includes(FAKE_KEY));
    const up = upstreamCalls[upstreamCalls.length - 1];
    const upBody = JSON.parse(up.body);
    const expireMin = (Date.parse(upBody.expireTime) - t0) / 60000;
    const newSessionMin = (Date.parse(upBody.newSessionExpireTime) - t0) / 60000;
    check("upstream: key header only upstream, single-use, locked",
      up.headers["x-goog-api-key"] === FAKE_KEY && upBody.uses === 1 &&
      upBody.fieldMask === "model,generationConfig.responseModalities" &&
      upBody.bidiGenerateContentSetup.model === "models/gemini-3.8-live" &&
      upBody.bidiGenerateContentSetup.generationConfig.responseModalities[0] === "AUDIO");
    check("upstream: 15m expiry, 1m new-session window",
      expireMin > 14 && expireMin <= 15.1 && newSessionMin > 0.9 && newSessionMin <= 1.1,
      `expire ${expireMin.toFixed(2)}m, new-session ${newSessionMin.toFixed(2)}m`);

    r = await post(app, {
      "Sec-Fetch-Site": "same-origin",
      "x-voice-token-request": "1",
    });
    check("Sec-Fetch-Site same-origin alone (no Origin) mints", r.status === 200);
  } finally {
    await stopApp(app);
  }

  /* ---------- instance B: quotas (fresh counters) ---------- */
  app = await startApp({ GEMINI_API_KEY: FAKE_KEY });
  try {
    const ipA = { "x-forwarded-for": "203.0.113.10" };
    let okCount = 0;
    for (let i = 0; i < 10; i += 1) {
      const r = await post(app, validHeaders(app, ipA));
      if (r.status === 200) okCount += 1;
    }
    check("per-IP: first 10 mints in a minute succeed", okCount === 10, `${okCount}/10`);
    let r = await post(app, validHeaders(app, ipA));
    const retryAfter = Number(r.headers.get("retry-after"));
    check("per-IP: 11th mint 429 mint_rate_limited + Retry-After",
      r.status === 429 && r.json.error === "rate_limited" &&
      r.json.reason === "mint_rate_limited" &&
      retryAfter >= 1 && retryAfter <= 60, `HTTP ${r.status}, Retry-After ${retryAfter}`);

    r = await post(app, validHeaders(app, { "x-forwarded-for": "203.0.113.11" }));
    check("different IP unaffected by first IP's cap", r.status === 200);
    okCount += 1;

    // Rotate IPs: the global per-minute cap (60) must still bind.
    let global429 = null;
    for (let i = 0; i < 80 && !global429; i += 1) {
      const ip = `198.51.100.${i + 1}`;
      const rr = await post(app, validHeaders(app, { "x-forwarded-for": ip }));
      if (rr.status === 200) okCount += 1;
      else global429 = rr;
    }
    check("global: rotating IPs still capped at 60 mints/minute",
      global429 !== null && global429.status === 429 &&
      global429.json.reason === "mint_rate_limited" && okCount === 60,
      `${okCount} succeeded before 429`);
  } finally {
    await stopApp(app);
  }

  /* ---------- instance C: no key ---------- */
  app = await startApp({ GEMINI_API_KEY: "" });
  try {
    const get = await fetch(`${app.base}/api/live-token`);
    check("no-key GET configured=false", (await get.json()).configured === false);
    let r = await post(app, validHeaders(app));
    check("no-key legitimate POST 503 not_configured (fallback intact)",
      r.status === 503 && r.json.error === "not_configured");
    r = await post(app, {});
    check("no-key bare POST still 403 first", r.status === 403);
  } finally {
    await stopApp(app);
  }

  /* ---------- instance D: upstream 429 mapping ---------- */
  app = await startApp({ GEMINI_API_KEY: "upstream-429-key" });
  try {
    const r = await post(app, validHeaders(app));
    check("upstream 429 maps to 429 free_tier_unavailable",
      r.status === 429 && r.json.reason === "free_tier_unavailable");
  } finally {
    await stopApp(app);
  }
} finally {
  stub.close();
}

console.log(`\nTOKEN HARDENING: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
