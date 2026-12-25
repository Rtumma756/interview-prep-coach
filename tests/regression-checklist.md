# Interview Prep Coach — regression checklist

Run the automated part with `npm run regression`
(`node scripts/smoke-check.mjs`). It runs the typecheck, checks the
never-drop source invariants from `QUALITY-BAR.md`, and fetches the live
homepage. Everything below that the script cannot cover is a manual or
phone check — run it after each fix or update, before shipping.

## Automated (in `scripts/smoke-check.mjs`)

| # | QUALITY-BAR item | How the script checks it |
|---|---|---|
| A1 | Typecheck clean | `npx tsc --noEmit` exits 0 |
| A2 | Genie Talk-only, never offers text help | `lib/genie.ts` contains the mic-denied guard ("never offer help by text or typing") and the Talk-only header ("no text input") |
| A3 | Genie mic-denied panel note | `lib/@shared/genie/src/Genie.tsx` contains the exact mic-denied note |
| A4 | Voice transcripts append, never wipe | `app/app/page.tsx` wires `onTranscript` to `appendAnswerText`; `components/LiveVoiceAnswer.tsx` documents append-never-wipe |
| A5 | Weakness analysis unlocks after 3 finished mocks | `WEAKNESS_SESSIONS_NEEDED = 3` in `lib/mock.ts` |
| A6 | Mock follow-up is STAR probing, one per question | `lib/mock.ts` contains STAR markers and the one-follow-up logic |
| A7 | JD + resume check present | `lib/jd.ts` and `components/JdAnalysis.tsx` exist |
| A8 | Role title never doubles | `displayRole` exists in `lib/generate.ts`; no "Senior Senior" string in `lib/` or `app/` |
| A9 | Technical answers score fairly | `scoreAnswer` in `lib/generate.ts` has the technical branch (no STAR requirement for technical) |
| A10 | Live site up | `GET https://interview-prep-coach-seven.vercel.app/` returns 200 within 20 s |
| A11 | Benchmark: compact Genie FAB on phones | `app/globals.css` carries the benchmark block (icon-only 56 px FAB + footer clearance at ≤576 px) |
| A12 | Hero front door at root | `app/page.tsx` is the landing page (Launch app → `/app`, How it works 3 steps, feature cards, Free note, closing CTA); `app/app/page.tsx` is the app itself, step count unchanged; `app/globals.css` has `hero-enter` animation + reduced-motion off-switch |
| A13 | Live /app up | `GET https://interview-prep-coach-seven.vercel.app/app` returns 200 within 20 s |
| A14 | Live-token mint hardening (Dec 25, 2026) | `npm run test:token-hardening` (separate from `npm run regression`): stub-upstream HTTP proof that bare/cross-site/no-CSRF-header POSTs 403 and mint nothing, legitimate same-origin mint still works, per-IP 10/min + global 60/min quotas 429 with Retry-After, token single-use/model/audio-locked/15-min, no-key 503 + upstream-429 fallback mapping intact, Talk-only invariant intact |

## Manual — live browser (after each fix)

| # | Check | Pass looks like |
|---|---|---|
| M1 | Generate a plan (e.g. Senior .NET Developer) | Plan heading shows the role verbatim, no doubled level; sprint, pillars, questions, drills, cheat sheet all render |
| M2 | Answer one question, score it | Score 0–100 with strengths, gaps, rewrite; session summary appears as soon as anything is scored |
| M3 | Readiness meter | Counts base questions only — adding a follow-up does not drop it |
| M4 | "Practice weakest again" | Button stays visible; retrying navigates only — answers and scores are still there afterwards |
| M5 | Example answer | Picking one appends it below the user's own answer; nothing is wiped |
| M6 | Technical scoring probe | A correct async/await-style answer (outcome/comparison language, no STAR) scores fairly (~83, not ~63) |
| M7 | Jump-to-question links | Each link lands on the right question card |
| M8 | Empty headings | No empty "What worked" / "What to improve" headings |
| M9 | Cheat-sheet tools | Stack-specific tools for the role's domain (.NET: C#, ASP.NET Core, EF Core, SQL Server, Azure, Visual Studio, xUnit, Docker) |
| M10 | Voice pill + button | Every question card shows the "Live voice (Gemini)" pill, an enabled "Answer by voice" button, and the free-tier note |
| M11 | Genie panel | Talk-only panel, no text input anywhere; mic-denied note reads exactly as fixed, no text-help promise |
| M12 | Saved plans | Plan saves, survives refresh, headline/tools derive from the plan's input |
| M13 | Daily Drill | Card present, fresh question + tip |
| M14 | Mock interview + weakness | Finish 3 mock sessions; weakness panel appears with per-category averages and named weakest questions |
| M15 | JD + resume check | Paste a JD + resume; match score, gaps, and JD-suggested questions appear |
| M16 | Mobile fit | At 390 px wide: no horizontal overflow, photo band visible, step flow readable, Next options clear |
| M18 | Hero (manual, live) | Root shows hero headline + Launch app CTA; CTA opens the app at `/app`; hero fits 390 px with nothing clipped; entrance animates; reduced-motion disables it |
| M17 | Benchmark: floating controls at 390 px | The Genie button is a compact icon-only circle on phones and covers no primary action or line of text (role input, Focus-next, mock start, JD text); the footer scrolls clear of it. No truncated labels, no clipped pills, every bar/gauge shows its value as text. |

## Phone-only (never claim verified from this machine)

| # | Check | Why phone-only |
|---|---|---|
| P1 | Real voice capture: speak an answer, watch the transcript append, Stop works | No mic in the cloud browser; settles the user's Nov 28 voice capture/Stop report |
| P2 | Genie real voice conversation | Spoken conversation, not just panel states |
| P3 | Voice mock interview end-to-end | Coach asks aloud, user answers aloud, follow-up asked, session saved |
| P4 | Voice on iOS push-to-talk | iOS Safari mic behaviour differs from desktop |

## Gate

No fix or update ships unless: automated suite green (`npm run
regression`), the manual checks touched by the change pass, and any
phone-only item touched by the change is marked pending — never
reported as verified — until he tests it on his phone.
