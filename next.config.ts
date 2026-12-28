import type { NextConfig } from "next";

/**
 * Security headers (Dec 22, 2026 audit).
 *
 * CSP notes — load-bearing allowances, do not tighten without testing
 * voice on a real phone:
 * - script-src 'unsafe-inline': Next.js inline bootstrap + the inline
 *   theme script in app/layout.tsx. Residual risk, noted in QA report.
 * - script-src/worker-src blob: Genie Live capture loads its
 *   AudioWorklet processor from a blob: URL
 *   (lib/@shared/genie/src/live.ts, URL.createObjectURL).
 * - media-src blob:: recorded/played audio blobs.
 * - connect-src https: wss:: Gemini Live websocket + token mint.
 *   Broad by necessity (Google endpoints); residual noted in QA report.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' blob:",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "connect-src 'self' https: wss:",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: CSP },
  // Microphone is required for voice answers / Genie Talk (self only).
  // Dec 28, 2026 Preview round 5: broad deny parity (Pilotfolio pattern);
  // microphone=(self) preserved for voice answers / Genie Talk.
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), midi=(), display-capture=()",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  // Dec 28, 2026: cross-origin isolation headers (noted missing Dec 27).
  // No popup/OAuth/window.opener flow exists in this app (Genie Live is
  // a same-origin page + wss: socket; AudioWorklet postMessage is
  // same-origin), so COOP same-origin cannot sever a needed opener.
  // connect-src deliberately NOT narrowed (needs Genie-origin UAT).
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    // Preview/production data isolation (Dec 26, 2026): bake Vercel's
    // injected VERCEL_ENV into the client so localStorage keys are
    // namespaced per environment (lib/data-env.mjs). Empty outside
    // Vercel = ambiguous production build = storage fail-closed.
    NEXT_PUBLIC_DATA_ENV: process.env.VERCEL_ENV ?? "",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
