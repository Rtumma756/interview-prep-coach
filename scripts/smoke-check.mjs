#!/usr/bin/env node
/**
 * Interview Prep Coach — regression smoke check.
 *
 * Covers the automatable invariants in QUALITY-BAR.md:
 *   1. Typecheck clean (npx tsc --noEmit)
 *   2. Never-drop source invariants (Genie Talk-only, voice append,
 *      3-mock weakness gate, STAR follow-ups, JD check, role dedupe,
 *      technical scoring)
 *   3. Live homepage returns HTTP 200
 *
 * What this CANNOT check (see tests/regression-checklist.md, phone-only
 * section): real mic/voice capture, Genie spoken conversation, voice
 * mock interviews on a phone. Those are never reported verified here.
 *
 * Usage: npm run regression   (or: node scripts/smoke-check.mjs)
 * Exit code 0 = green, 1 = red.
 */
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIVE_URL = "https://interview-prep-coach-seven.vercel.app/";

let failures = 0;
function check(name, ok, detail = "") {
  // eslint-disable-next-line no-console
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}
function contains(rel, needle) {
  try {
    return read(rel).includes(needle);
  } catch {
    return false;
  }
}
function noMatchIn(dirs, needle) {
  for (const dir of dirs) {
    const base = path.join(ROOT, dir);
    if (!fs.existsSync(base)) continue;
    for (const f of fs.readdirSync(base, { recursive: true })) {
      const p = path.join(base, String(f));
      if (fs.statSync(p).isFile() && /\.tsx?$/.test(p)) {
        if (fs.readFileSync(p, "utf8").includes(needle)) return p;
      }
    }
  }
  return null;
}

// A1 — typecheck
try {
  execSync("npx tsc --noEmit", { cwd: ROOT, stdio: "pipe" });
  check("A1 typecheck clean (npx tsc --noEmit)", true);
} catch (e) {
  check("A1 typecheck clean (npx tsc --noEmit)", false, String(e.status || e.message));
}

// A2 — Genie Talk-only guard (never offer text help on mic denial)
check(
  "A2 Genie never offers text help (lib/genie.ts guard)",
  contains("lib/genie.ts", "never offer help by text or typing") &&
    contains("lib/genie.ts", "no text input")
);

// A3 — mic-denied panel note, exact wording
check(
  "A3 Genie mic-denied note present",
  contains(
    "lib/@shared/genie/src/Genie.tsx",
    "Microphone access was denied, so Talk can't listen yet"
  )
);

// A4 — voice transcript appends, never wipes typed text
// (app moved to /app on Dec 6, 2026; hero is now the root page)
check(
  "A4 voice transcript appends (appendAnswerText wiring)",
  contains("app/app/page.tsx", "appendAnswerText") &&
    contains("components/LiveVoiceAnswer.tsx", "appended, never wiping")
);

// A5 — weakness analysis unlocks after 3 finished mocks
check(
  "A5 weakness gate is 3 finished mocks",
  contains("lib/mock.ts", "WEAKNESS_SESSIONS_NEEDED = 3")
);

// A6 — mock follow-up: one per question, STAR probing
check(
  "A6 mock follow-up is STAR probing",
  contains("lib/mock.ts", "STAR_MARKERS") &&
    contains("lib/mock.ts", "followUpText")
);

// A7 — JD + resume check present
check(
  "A7 JD + resume check present",
  fs.existsSync(path.join(ROOT, "lib/jd.ts")) &&
    fs.existsSync(path.join(ROOT, "components/JdAnalysis.tsx"))
);

// A8 — role title never doubles ("Senior Senior")
const dup = noMatchIn(["lib", "app", "components"], "Senior Senior");
check("A8 no 'Senior Senior' in source", dup === null, dup ? `found in ${dup}` : "");
check(
  "A8 displayRole dedupe exists",
  contains("lib/generate.ts", "displayRole")
);

// A9 — technical answers score fairly (technical branch in scoreAnswer)
check(
  "A9 technical scoring branch exists",
  contains("lib/generate.ts", "export function scoreAnswer") &&
    contains("lib/generate.ts", "const technical = aspectFor(question)")
);

// A10 — live homepage 200
// (moved below: A11 runs first so its failure is visible even if fetch hangs)

// A11 — benchmark: compact icon-only Genie FAB on phones (Dec 5, 2026).
// A floating control must never cover a primary action or a line of
// text at 390px; the wide "Talk to Genie" pill did, so phones get the
// 56px circle (aria-label keeps the name) and footer clearance.
check(
  "A11 Genie FAB is icon-only on phones (benchmark fix)",
  contains("app/globals.css", "Dashboard quality benchmark") &&
    contains("app/globals.css", ".genie-fab span") &&
    contains("app/globals.css", "width: 56px")
);

// A12 — hero front door (Dec 6, 2026): root is the landing page, app lives at /app
check(
  "A12 hero at root links into the app (Launch app -> /app)",
  contains("app/page.tsx", "Launch app") &&
    contains("app/page.tsx", 'href="/app"') &&
    contains("app/page.tsx", "How it works")
);
check(
  "A12 hero states free, shows 3 steps + feature cards",
  contains("app/page.tsx", "Free forever") &&
    contains("app/page.tsx", "Tell us the role") &&
    contains("app/page.tsx", "Walk in ready") &&
    contains("app/page.tsx", "Voice mock interviews")
);
check(
  "A12 hero entrance animation respects reduced motion",
  contains("app/globals.css", "@keyframes hero-enter") &&
    contains("app/globals.css", "prefers-reduced-motion: reduce")
);
check(
  "A12 app itself moved intact to /app (step count unchanged)",
  fs.existsSync(path.join(ROOT, "app/app/page.tsx")) &&
    contains("app/app/page.tsx", "appendAnswerText")
);

(async () => {
  try {
    const res = await fetch(LIVE_URL, {
      signal: AbortSignal.timeout(20000),
      redirect: "follow",
    });
    check("A10 live homepage returns 200", res.status === 200, `HTTP ${res.status}`);
    const hero = await res.text();
    check("A10 live homepage is the hero (not the app)", hero.includes("Launch app") && hero.includes("Walk into your interview ready"), "hero copy present");
  } catch (e) {
    check("A10 live homepage returns 200", false, String(e.message || e));
  }

  // A13 — live /app returns 200 (the app itself, one click from the hero)
  try {
    const res = await fetch(`${LIVE_URL}app`, {
      signal: AbortSignal.timeout(20000),
      redirect: "follow",
    });
    check("A13 live /app returns 200", res.status === 200, `HTTP ${res.status}`);
  } catch (e) {
    check("A13 live /app returns 200", false, String(e.message || e));
  }

  // eslint-disable-next-line no-console
  console.log(failures === 0 ? "\nREGRESSION: GREEN" : `\nREGRESSION: RED (${failures} failure${failures === 1 ? "" : "s"})`);
  process.exit(failures === 0 ? 0 : 1);
})();
