# Interview Prep Coach quality bar — the good aspects, kept

This file is the permanent record of what is good about Interview Prep
Coach and must never be lost to a new fix. Every item is covered by the
regression suite (`tests/regression-checklist.md` + `scripts/smoke-check.mjs`),
and no fix or update ships unless the suite is green.
Last updated: Dec 25, 2026 (live-token hardening; see below).
Live: https://interview-prep-coach-seven.vercel.app
Repo: Rtumma756/interview-prep-coach (main)

## Standing rules (never drop)

1. **Genie is Talk-only.** Voice only, no text input, no typed messages,
   no chips, no persisted chat (user direction, Nov 29, 2026;
   `lib/genie.ts` header). If the mic is denied or unavailable, Genie
   must never offer help by text or typing — it says plainly that Talk
   can't listen until the mic is allowed and the user should allow the
   mic in browser settings and try again (guard in
   `buildLiveSystemInstruction`, `lib/genie.ts`; panel note in
   `lib/@shared/genie/src/Genie.tsx`).
2. **Voice answers append, never wipe.** A voice transcript is appended
   to the answer box; typed text is never wiped by voice input
   (`components/LiveVoiceAnswer.tsx`, `app/page.tsx`
   `appendAnswerText` wiring).
3. **Voice never scores.** Voice capture only fills in the answer; scoring
   stays the same keyword/coverage rubric, unchanged by how the answer
   was entered.
4. **Fully free, client-side only.** No API keys, no secrets, no
   environment variables, no backend. All data lives in the browser
   (localStorage): plans, answers, scores, check-offs. Production starts
   empty — no sample plans ship.
5. **Standing app-building rules (user, Dec 1, 2026):** simple step flow
   with clear Next options, mobile-fit at 390px with no overflow, swipe
   navigation where carousels exist, less clutter, short crisp screens
   with few words, visuals over paragraphs. Do not add steps, clutter,
   or long text to a fix.
6. **Dashboard quality benchmark (user, Dec 5, 2026):** the ChatGPT
   "Matter financial intelligence" dashboard is the bar for every
   screen, dashboard, report and transition in this app — clean
   typography and hierarchy, generous spacing, restrained colour (one
   accent + muted neutrals; colour is never the only signal, every
   score/status carries its text label), a visible value on every
   bar/segment, axes with units where a chart has axes, every label
   fully legible at 390px (no truncated labels, no dropped chart
   labels, no clipped pills, no overflow), every figure computed live
   from the underlying data (never hard-coded showcase numbers),
   smooth transitions between screens and states. One concrete rule:
   a floating control must never cover a primary action or a line of
   text at 390px — the Genie FAB is a compact icon-only circle on
   phones (its aria-label keeps the "Talk to Genie" name) and the
   footer carries clearance so the last content scrolls clear of it
   (`app/globals.css`, benchmark block, Dec 5, 2026; audit found the
   wide FAB covering the role input, Focus-next lines, the mock
   start button and JD text at 390px).

## Proven good — core loop (never drop)

Verified by the end-to-end test Nov 29, 2026, ~12:24 a.m. EST, which
passed with no blockers:

1. **Plan generation works** — key in a role (level, timing, optional
   company, background, focus) and get a complete one-day prep plan:
   hour-blocked sprint with check-off progress, work pillars, 9–10
   coached questions, hands-on drills, cheat sheet + first-30-days plan.
2. **Tailored questions** — questions match the role and its stack
   (verified with tailored .NET questions, Nov 29).
3. **Scoring works** — answers score 0–100 with strengths, gaps, and a
   suggested rewrite; session summary shows as soon as anything is
   scored (not only when every question is scored).
4. **Learn-and-retry works** — example answers append with a blank line
   instead of overwriting the user's own answer.
5. **Drills, STAR examples, and Daily Drill work** — drill timers run,
   STAR examples show, and the Daily Drill card refreshes every morning.
6. **Plans save across refresh** — saved plans persist in the browser and
   can be searched; saved-plan headline and tools derive live from the
   plan's input, never from stale stored text.

## Proven good — the 8 fixes (never regress)

Found in the Nov 29 test, fixed and live Nov 29, ~12:30 a.m. EST
(commit `921e371`, verified live HTTP 200, zero occurrences of
"Senior Senior" in the live bundle; 17/17 Node smoke checks passed).
Re-test rounds 2–3 then caught one more data-loss bug — "Practice
weakest again" silently wiped all recorded answers and scores — fixed
so retry only navigates, and the third re-test passed everything
(Nov 29, 2026).

1. **Role title never doubles** — no "Senior Senior .NET Developer";
   the plan heading uses the entered role verbatim
   (`displayRole()` in `lib/generate.ts`).
2. **Readiness counts base questions only** — follow-ups never drag the
   readiness meter down; base-only averages everywhere.
3. **"Practice weakest again" is stable and safe** — the button stays
   put (it also lives on the readiness card whenever anything is
   scored) and retrying never wipes progress, answers, or scores.
4. **Example answers append, never wipe** (see standing rule 2).
5. **Technical answers score fairly** — technical questions are scored
   as explanations: a number OR outcome/comparison language counts, no
   STAR requirement. The tester's correct async/await answer now scores
   83/100 (was 63/100). Behavioural questions keep STAR/number
   expectations.
6. **Jump-to-question links land on the right question** — instant
   scroll-to-top plus delayed card scroll (root cause was Bootstrap
   smooth scrolling).
7. **Empty headings are hidden** — no empty "What worked" /
   "What to improve" headings.
8. **Cheat-sheet tools are stack-specific** — e.g. .NET shows C#,
   ASP.NET Core, EF Core, SQL Server, Azure, Visual Studio, xUnit,
   Docker, not generic tools.

## Proven good — voice (never drop)

1. **"Answer by voice" is present on every question card** — live check
   Nov 29, ~7:40–7:41 p.m.: present on all 16 question cards of a
   Program Manager, Mid-level plan, with the "Live voice (Gemini)"
   pill and the free-tier note in full. Live check Nov 29, 4:02–4:03
   p.m.: same pill, enabled button, free-tier note, plan generates
   normally, no console errors.
2. **Genie Talk-only panel intact** — live check Nov 29, ~7:40–7:41 p.m.:
   mic-denied note reads exactly as fixed, with no text-help promise;
   Talk-only panel intact.
3. **Voice mock interviews** — coach asks questions by voice (Gemini Live
   first, browser voice second), the user answers by voice, one
   follow-up per question chosen from the answer (STAR probing), scored
   with the same rubric as practice. Reported done + live Dec 2, 2026
   (commit `6983cf9`); see the honesty note below.
4. **Weakness analysis after 3 finished mocks** — built from the user's
   actual session data (per-category averages, trend, practice
   suggestions naming the real weakest questions);
   `WEAKNESS_SESSIONS_NEEDED = 3` in `lib/mock.ts`. Reported done +
   live Dec 2, 2026 (commit `6983cf9`); see the honesty note below.
5. **JD + resume check** — paste a job description and resume, get a
   match score weighted by how often the JD mentions each skill, gaps
   to fix, and JD-suggested interview questions. Rule-based, client-side.
   Reported done + live Dec 2, 2026 (commit `6983cf9`); see the honesty
   note below.

> Honesty note: items 3–5 above rest on the Dec 2 report that commit
> `6983cf9` is done and live. No separate live-check record of those
> three features exists in memory, so they are recorded as
> reported-live, not independently re-verified. The regression suite
> checks their code invariants (mock follow-up, 3-session gate,
> JD scoring entry points) and their presence in the built app; a live
> browser re-check is still worthwhile before calling them proven.

## Phone-test items (never claim verified)

These cannot be verified from this machine — no mic in the cloud
browser — and must be tested on his phone before being called working:

1. **Real voice capture** — Gemini Live listening, transcript appearing,
   Stop working. The user's Nov 28 report about voice capture/Stop
   remains open and untested in the cloud browser; only a phone test
   settles it.
2. **Genie real voice conversation** — Talk-only Genie answering by voice
   on his phone (panel and mic-denied states are verified live; the
   spoken conversation is not).
3. **Voice mock interview end-to-end on his phone** — coach asks aloud,
   user answers aloud, follow-up asked, session saved.

## Process rule (user, Dec 3)

New fixes must never compromise the basics. Regression test cases run
after EACH fix or any update to hold the good aspects above. The suite
is the gate: no ship without green.

Run it with: `npm run regression`

## Hero front door (Dec 6, 2026)

- **Root `/` is a landing page** (W6 pattern in `~/workspace/design-templates/TEMPLATES.md`, AppDrop/Saasbright rhythm): sticky nav with one "Open app" CTA, hero headline "Walk into your interview ready." + one-line value + dual CTA ("Launch app" / "See how it works"), proof strip (12 archetypes · 9–10 questions · 0–100 scoring · $0), How it works in 3 steps, 6 short feature cards, a "Free — really free" note, closing CTA, minimal footer. Entrance animation (fade + slide, `hero-enter` in `app/globals.css`) disabled under `prefers-reduced-motion`.
- **The app itself moved untouched to `/app`** (`app/app/page.tsx` — only import paths changed `../` → `../../`). No app screen, data, seed, or entry flow changed; the app's step count is unchanged (the 3-vs-4-steps question is open with the user — not decided here). Saved plans/answers in localStorage are unaffected (same origin, same keys).
- **Deploy: git push to `main`** — repo is imported into Vercel (Hobby, no env vars); a push deploys `interview-prep-coach-seven.vercel.app`.

## Live-token mint hardening (Dec 25, 2026)

`POST /api/live-token` mints the short-lived Gemini Live token used by
Genie Talk, voice mock interviews and voice answer capture. The app
has no accounts (public Beta demo), so minting cannot require auth
without breaking the demo; instead the route requires positive
same-origin proof (matching Origin host or `Sec-Fetch-Site:
same-origin` — a bare no-Origin POST now 403s, closing the Dec 22
audit residual), a custom CSRF header (`x-voice-token-request: 1`,
sent by both token clients), and enforces per-IP (10/min, 50/hr) and
global per-instance (60/min, 300/hr) mint quotas. Quota excess is a
429 that every caller already maps to the browser-voice fallback —
Genie stays Talk-only, never a text fallback. Tokens are single-use,
model/audio-locked, 15-minute expiry, 1-minute new-session window;
responses are `Cache-Control: no-store`; the API key never reaches
the browser. Residual, stated plainly: headers are spoofable by a
non-browser client and quotas are per server instance, so a
distributed attacker can exceed them in aggregate — a hard global
cap needs a shared store or real auth. Proof:
`npm run test:token-hardening` (stub upstream, fake key, no real
mint). Real phone/mic voice remains a phone test, never claimed here.

## Preview/production data isolation (Dec 26, 2026 — Preview/local only)
- Plans, answers, extras, checks, mock sessions, JD analyses, theme and the
  Genie legacy-chat purge go through `lib/data-env.mjs` wrappers, namespaced
  by Vercel's injected `VERCEL_ENV` (baked as `NEXT_PUBLIC_DATA_ENV`; never
  client input/hostname). Production keeps legacy `ipc-*` keys byte-for-byte
  (no migration); Preview/Development use `<key>:preview` /
  `<key>:development`; ambiguous env fails closed — nothing read/written/
  removed, banner shown. The inline theme script reads only the namespaced
  theme key (nothing when ambiguous). Genie stays Talk-only; no text fallback.
- Gate: `npm run test:isolation`. Probes seeding legacy keys must run
  against a `VERCEL_ENV=production` build or seed `:preview` keys.
