#!/usr/bin/env node
/**
 * Daily-drill date regression (2026-12-29, Preview round 9).
 *
 * Bug: dayOfYear divided local elapsed ms by 86400000, so in the first
 * hour after spring-forward it under-counted by one (Mar 9 00:30 Toronto
 * = day 67, same as Mar 8) and the drill repeated; buildDailyDrill used
 * the UTC date (toISOString), flipping the label to tomorrow at 19:00 EST.
 *
 * Extracts the real dayOfYear/localDateKey bodies from lib/generate.ts
 * (types stripped) and runs them under America/Toronto.
 * Run: node tests/daily-drill-date.test.mjs
 */
process.env.TZ = "America/Toronto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(ROOT, "lib/generate.ts"), "utf8");

function extract(name) {
  const start = src.indexOf(`export function ${name}(`);
  if (start < 0) throw new Error(`${name} not found in lib/generate.ts`);
  let depth = 0;
  for (let i = src.indexOf("{", start); i < src.length; i++) {
    if (src[i] === "{") depth++;
    if (src[i] === "}" && --depth === 0) {
      return src
        .slice(start, i + 1)
        .replace("export function", "function")
        .replace(/\(d: Date\)/g, "(d)")
        .replace(/\): (number|string) \{/, ") {")
        .replace(/\(n: number\)/g, "(n)");
    }
  }
  throw new Error(`${name} body not closed`);
}

const { dayOfYear, localDateKey } = new Function(
  `${extract("dayOfYear")}\n${extract("localDateKey")}\nreturn { dayOfYear, localDateKey };`,
)();

let failures = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — got ${actual}, want ${expected}`);
  if (!ok) failures++;
}

// Spring-forward 2026: clocks jump Mar 8 02:00 -> 03:00 EDT.
check("Mar 8 00:30 EST doy", dayOfYear(new Date("2026-03-08T00:30")), 67);
check("Mar 9 00:30 EDT doy (was 67)", dayOfYear(new Date("2026-03-09T00:30")), 68);
check("Mar 9 12:00 EDT doy", dayOfYear(new Date("2026-03-09T12:00")), 68);
// Fall-back 2026: Nov 1 repeats 01:00.
check("Nov 1 00:30 EDT doy", dayOfYear(new Date("2026-11-01T00:30")), 305);
check("Nov 2 00:30 EST doy", dayOfYear(new Date("2026-11-02T00:30")), 306);
// Year boundaries / leap year.
check("Jan 1 00:30 doy", dayOfYear(new Date("2026-01-01T00:30")), 1);
check("Dec 31 23:30 doy", dayOfYear(new Date("2026-12-31T23:30")), 365);
check("Leap Feb 29 00:30 doy", dayOfYear(new Date("2028-02-29T00:30")), 60);
check("Leap Mar 10 00:30 doy", dayOfYear(new Date("2028-03-10T00:30")), 70);

// Local date key: evening must not flip to tomorrow (UTC bug).
check("Dec 29 20:00 EST key (was 2026-12-30)", localDateKey(new Date("2026-12-29T20:00")), "2026-12-29");
check("Dec 29 23:59 EST key", localDateKey(new Date("2026-12-29T23:59")), "2026-12-29");
check("Dec 30 00:01 EST key", localDateKey(new Date("2026-12-30T00:01")), "2026-12-30");
check("Jan 5 padding", localDateKey(new Date("2026-01-05T09:00")), "2026-01-05");

// Drill wiring: buildDailyDrill must use the local key, not UTC.
check(
  "buildDailyDrill uses localDateKey",
  src.includes("const date = localDateKey(today);"),
  true,
);
check("no toISOString date slice left in drill", /buildDailyDrill[\s\S]{0,200}toISOString/.test(src), false);

console.log(failures ? `\n${failures} FAILURES` : "\nAll daily-drill date checks passed.");
process.exit(failures ? 1 : 0);
