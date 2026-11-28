# Interview Prep Coach

Key in a role and get a complete curated one-day prep plan: an hour-blocked sprint,
the work pillars, coached interview questions with instant scoring, hands-on drills,
and a print-ready cheat sheet with a first-30-days plan.

**Live UX:** guided step flow (Role → Plan → Practice → Cheat sheet), sprint progress
ring + bar with check-off blocks, collapsible pillars, one-question-at-a-time coaching
with an animated score gauge (strengths, gaps, rewrite), drill timers, a Daily Drill
card that refreshes every morning, saved plans with search, role suggestions as you
type, and dark mode (system default + manual toggle). Mobile-first and responsive.

## Stack

- Next.js 16 + React 19 + TypeScript (strict) + Bootstrap 5.3.8
- No API keys, no secrets, no environment variables, no backend
- All data lives in the browser (localStorage): plans, answers, scores, check-offs
- Production starts empty — no sample plans ship

## Content

Plans are generated client-side from a built-in rule-based role library — 12
archetypes (Product Manager, Program Manager, Project Manager, Data Analyst, Data
Scientist, Software Engineer, Business Analyst, Scrum Master, DevOps Engineer, UX
Designer, QA Engineer, Finance Analyst). A role outside the library gets a solid
generic plan built from the title, level, and focus words.

Answer scoring is a keyword/coverage rubric (structure, specifics, metrics, role
language) scored 0–100, with strengths, gaps, and a suggested rewrite.

## Run

```bash
npm install
npm run build
npm start
```

Deploy: import the repo into Vercel (Hobby, no env vars needed).
