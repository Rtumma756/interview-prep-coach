#!/usr/bin/env node
/** Static audit checks (Dec 22, 2026): security headers/CSP, CSRF guard,
 * Beta labelling, poweredBy off. No network. Exit 0 = green. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (r) => fs.readFileSync(path.join(ROOT, r), "utf8");
let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); ok ? pass++ : fail++; };

const cfg = read("next.config.ts");
check("poweredByHeader false", cfg.includes("poweredByHeader: false"));
check("headers on all routes", cfg.includes('source: "/:path*"'));
for (const h of ["Content-Security-Policy", "Permissions-Policy", "microphone=(self)",
  "Referrer-Policy", "X-Content-Type-Options", "nosniff", "X-Frame-Options", "DENY"])
  check(`header ${h}`, cfg.includes(h));
for (const d of ["default-src 'self'", "script-src 'self' 'unsafe-inline' blob:",
  "worker-src 'self' blob:", "media-src 'self' blob:", "connect-src 'self' https: wss:",
  "img-src 'self' data: blob:", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  "base-uri 'self'", "form-action 'self'", "object-src 'none'", "frame-ancestors 'none'"])
  check(`CSP ${d}`, cfg.includes(d));
// Dec 28, 2026: COOP/CORP same-origin (exact values, not just names).
check("COOP same-origin", cfg.includes('{ key: "Cross-Origin-Opener-Policy", value: "same-origin" }'));
check("CORP same-origin", cfg.includes('{ key: "Cross-Origin-Resource-Policy", value: "same-origin" }'));
check("Permissions-Policy broad deny, mic self", cfg.includes("camera=(), microphone=(self), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), midi=(), display-capture=()"));
check("blob worklet still in live.ts (CSP blob: load-bearing)",
  read("lib/@shared/genie/src/live.ts").includes("URL.createObjectURL"));

const api = read("app/api/live-token/route.ts");
check("CSRF Sec-Fetch-Site guard", api.includes("sec-fetch-site") && api.includes("cross-site"));
check("CSRF Origin/Host guard", api.includes('headers.get("origin")') && api.includes("new URL(origin).host"));
check("cross-site returns 403", api.includes("cross_site_forbidden") && api.includes(", 403)"));
// Dec 25, 2026 hardening tightened this: any declared body -> 413,
// same-origin proof + CSRF header required, mint quotas added.
// Full HTTP proof: scripts/token-hardening-check-2026-12-25.mjs.
check("any declared body 413", api.includes("len > 0") && api.includes("413"));
check("same-origin proof required", api.includes("same_origin_required"));
check("CSRF header required", api.includes("x-voice-token-request"));
check("mint quotas present", api.includes("IP_PER_MINUTE") && api.includes("GLOBAL_PER_MINUTE"));
check("GET configured check intact", api.includes("configured: Boolean(process.env.GEMINI_API_KEY)"));

check("Beta in layout title", read("app/layout.tsx").includes("Interview Prep Coach (Beta)"));
check("Beta in hero title + visible badge",
  read("app/page.tsx").includes("(Beta)") && read("app/page.tsx").includes(">Beta</span>"));
check("Beta badge in app navbar", read("app/app/page.tsx").includes(">Beta</span>"));
const css = read("app/globals.css");
check("overflow-x guard", css.includes("overflow-x: clip"));
check("44px touch targets", css.includes("min-height: 44px"));
check("Genie Talk-only invariant intact",
  read("lib/genie.ts").includes("never offer help by text or typing"));

// Dec 28, 2026 a11y/error slice: skip link is first in body, every main
// (landing, app loading, app, 404, error) is its focusable target, and
// the recovery screens keep the Beta label + a way back in.
check("skip link first focusable in layout body",
  /<body>\s*\{\/\*[\s\S]*?\*\/\}\s*<a className="skip-link" href="#main-content">Skip to main content<\/a>/.test(read("app/layout.tsx")));
check("skip-link CSS hidden-until-focus, viewport-capped",
  css.includes(".skip-link:focus") && css.includes("max-width: calc(100vw - 1.5rem)") && css.includes("clip-path: inset(50%)"));
for (const p of ["app/page.tsx", "app/not-found.tsx", "app/error.tsx"])
  check(`main-content target in ${p}`, read(p).includes('<main id="main-content" tabIndex={-1}'));
check("main-content target in both app mains (loading + loaded)",
  (read("app/app/page.tsx").match(/<main id="main-content" tabIndex=\{-1\}/g) || []).length === 2);
check("404 keeps Beta + recovery links",
  read("app/not-found.tsx").includes(">Beta</span>") && read("app/not-found.tsx").includes('href="/app"'));
check("error screen keeps Beta + reset recovery",
  read("app/error.tsx").includes(">Beta</span>") && read("app/error.tsx").includes("reset()") && read("app/error.tsx").includes('role="alert"'));

console.log(`\nAUDIT CHECK: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
