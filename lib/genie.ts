// Interview Prep Coach — "Genie", a TALK-ONLY voice helper built on the
// app's own data.
//
// Talk only (user direction Nov 29, 2026): there is no Type mode, no
// text input, no typed messages, no chips, and no persisted chat
// history at all. The panel is a Talk session UI: Gemini Live first
// (the shared @shared/genie LiveSession engine and the SAME /api/live-token
// route the voice answer capture uses; no second engine, no second
// token route), falling back to the browser voice (Web Speech API)
// when Live is not set up, busy, or fails. If no voice path works, the
// panel says so plainly — there is no typing fallback.
//
// Client-side only otherwise: the browser-voice path answers from the
// rule-based engine below (keyword/intent matching over a fixed
// knowledge base, English only). No API key, no backend call, no cost,
// no LLM for text — Genie answers from the app's live state (saved
// plans, scored answers, drills, question banks) and from fixed
// guidance text about how each feature works. Genie never invents
// values: every number in an answer comes from the context passed in
// (see buildGenieContext), and when there is no plan or nothing scored
// yet it says so plainly.
//
// Genie is a prep guide, NOT the answer-capture feature: it never scores
// an answer (scores always come from the client-side keyword rubric in
// lib/generate.ts) and Genie Talk is a separate conversation about prep,
// while voice answer capture stays where it is (components/
// LiveVoiceAnswer.tsx).
//
// Talk ephemerality (standing rule): Talk transcripts live in memory
// only while the session runs and are discarded when it ends. The
// component keeps them in a separate in-memory list that is never
// written to any storage; with no Type mode there is no persisted chat
// history at all. This file carries no storage.
import type { FunctionDeclaration, Tool } from "@google/genai";
import { ARCHETYPES } from "./library";
import { DEPTH_BANK } from "./depth";
import { DOMAIN_BANKS, detectDomain } from "./domains";
import { PASS_SCORE, aspectCounts } from "./generate";
import type { Plan, SavedAnswer } from "./types";

/** Free-tier note — same wording as the answer-capture voice control. */
export const FREE_NOTE =
  "Live voice runs on Gemini's free tier — Google may use audio to improve its products. A paid plan (about $0.84/month) keeps it private.";
export const FREE_DETAILS =
  "The free tier costs nothing at your usage. The trade-off: Google may use your voice audio to improve its products. A paid Gemini plan costs about $0.84 a month at the same usage and does not use your audio to improve products. Nothing about the app changes — same Genie, same prep, same scoring.";

export const GENIE_GREETING =
  "Hi! I'm Genie, your interview prep helper. Ask me how to use any part of the app — building a plan, scoring, drills, example answers — or ask about your own prep, like your weakest area or what to practise next. What would you like to know?";

/* ---------------- Live context (built from real app state) ---------------- */

export interface GenieAreaStat {
  cat: string;
  total: number;
  answered: number;
  avg: number | null;
}

export interface GeniePlanSummary {
  role: string;
  level: string;
  timing: string;
  company: string;
  focus: string;
  archetype: string;
  domain: string | null;
  questionCount: number;
  drillCount: number;
  pillarCount: number;
  cheatSheetCount: number;
  timelineBlocks: number;
  /** Base questions only — follow-ups never count toward totals. */
  answered: number;
  scored: number;
  passed: number;
  avgScore: number | null;
  readinessPct: number | null;
  areasPractised: number;
  weakestCategory: string | null;
  weakestAvg: number | null;
  weakestQuestion: string | null;
  weakestFix: string | null;
  strongestCategory: string | null;
  strongestAvg: number | null;
  unanswered: number;
  drills: { title: string; minutes: number; deliverable: string }[];
  areas: GenieAreaStat[];
  /** "Category · count" mix across the seven practice angles. */
  angleMix: { aspect: string; count: number }[];
}

export interface GenieContext {
  planCount: number;
  latest: GeniePlanSummary | null;
  archetypeNames: string[];
  domainLabels: string[];
  depthArchetypes: string[];
  /** Verified bank sizes — computed from the banks, never hard-coded. */
  libraryQuestionCount: number;
  domainQuestionCount: number;
  depthQuestionCount: number;
  passScore: number;
}

function summarisePlan(
  plan: Plan,
  answers: Record<string, Record<string, SavedAnswer>>,
): GeniePlanSummary {
  const planAnswers = answers[plan.id] ?? {};
  const scoredQs = plan.questions.filter((q) => planAnswers[q.id]?.score);
  const scores = scoredQs
    .map((q) => planAnswers[q.id]?.score?.score)
    .filter((s): s is number => typeof s === "number");
  const avgScore = scores.length
    ? Math.round(scores.reduce((a, s) => a + s, 0) / scores.length)
    : null;
  const passed = scores.filter((s) => s >= PASS_SCORE).length;

  // Per-category averages, BASE questions only — the same base-only set
  // the Practice view's area cards and readiness use, so Genie's numbers
  // agree with the panels the candidate can see.
  const byCat = new Map<string, { total: number; scores: number[] }>();
  for (const q of plan.questions) {
    const entry = byCat.get(q.category) ?? { total: 0, scores: [] };
    entry.total += 1;
    const s = planAnswers[q.id]?.score?.score;
    if (typeof s === "number") entry.scores.push(s);
    byCat.set(q.category, entry);
  }
  const areas: GenieAreaStat[] = [...byCat.entries()]
    .map(([cat, e]) => ({
      cat,
      total: e.total,
      answered: e.scores.length,
      avg: e.scores.length
        ? Math.round(e.scores.reduce((a, s) => a + s, 0) / e.scores.length)
        : null,
    }))
    .sort((a, b) => (a.avg ?? -1) - (b.avg ?? -1));
  const practised = areas.filter((a) => a.avg !== null);
  let readinessPct: number | null = null;
  if (practised.length > 0 && plan.questions.length > 0) {
    const areaAvg =
      practised.reduce((sum, a) => sum + (a.avg ?? 0), 0) / practised.length;
    const share = scoredQs.length / plan.questions.length;
    readinessPct = Math.round(areaAvg * share);
  }
  // Weakest area = lowest per-area average among scored areas; its
  // weakest question is the lowest-scored question in that area, with
  // the one thing to fix (its first gap). Nothing scored yet -> nulls.
  const weakestArea = practised.length ? practised[0] : null;
  const strongestArea = practised.length ? practised[practised.length - 1] : null;
  let weakestQuestion: string | null = null;
  let weakestFix: string | null = null;
  if (weakestArea) {
    const inArea = plan.questions
      .filter((q) => q.category === weakestArea.cat)
      .map((q) => ({ q, s: planAnswers[q.id]?.score ?? null }))
      .filter((x) => x.s)
      .sort((a, b) => (a.s?.score ?? 0) - (b.s?.score ?? 0));
    if (inArea[0]) {
      weakestQuestion = inArea[0].q.text;
      weakestFix = inArea[0].s?.gaps?.[0] ?? null;
    } else {
      const firstUnanswered = plan.questions.find(
        (q) => q.category === weakestArea.cat && !planAnswers[q.id]?.score,
      );
      weakestQuestion = firstUnanswered?.text ?? null;
      weakestFix = "Not attempted yet — start with this one.";
    }
  }

  return {
    role: plan.input.role,
    level: plan.input.level,
    timing: plan.input.timing,
    company: plan.input.company,
    focus: plan.input.focus,
    archetype: plan.archetype,
    domain:
      plan.domain ?? detectDomain(plan.input.role, plan.input.focus)?.label ?? null,
    questionCount: plan.questions.length,
    drillCount: plan.drills.length,
    pillarCount: plan.pillars.length,
    cheatSheetCount: plan.cheatSheet.length,
    timelineBlocks: plan.timeline.length,
    answered: plan.questions.filter((q) => planAnswers[q.id]?.text?.trim()).length,
    scored: scoredQs.length,
    passed,
    avgScore,
    readinessPct,
    areasPractised: practised.length,
    weakestCategory: weakestArea?.cat ?? null,
    weakestAvg: weakestArea?.avg ?? null,
    weakestQuestion,
    weakestFix,
    strongestCategory: strongestArea?.cat ?? null,
    strongestAvg: strongestArea?.avg ?? null,
    unanswered: plan.questions.length - scoredQs.length,
    drills: plan.drills.map((d) => ({
      title: d.title,
      minutes: d.minutes,
      deliverable: d.deliverable,
    })),
    areas,
    angleMix: aspectCounts(plan.questions).map((m) => ({
      aspect: m.aspect,
      count: m.count,
    })),
  };
}

export function buildGenieContext(
  plans: Plan[],
  answers: Record<string, Record<string, SavedAnswer>>,
): GenieContext {
  const latest =
    [...plans].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0] ?? null;
  return {
    planCount: plans.length,
    latest: latest ? summarisePlan(latest, answers) : null,
    archetypeNames: ARCHETYPES.map((a) => a.name),
    domainLabels: DOMAIN_BANKS.map((b) => b.label),
    depthArchetypes: Object.keys(DEPTH_BANK),
    libraryQuestionCount: ARCHETYPES.reduce((n, a) => n + a.questions.length, 0),
    domainQuestionCount: DOMAIN_BANKS.reduce((n, b) => n + b.questions.length, 0),
    depthQuestionCount: Object.values(DEPTH_BANK).reduce((n, qs) => n + qs.length, 0),
    passScore: PASS_SCORE,
  };
}

/* ---------------- Knowledge base ---------------- */

type AnswerFn = (ctx: GenieContext) => string;

interface Intent {
  id: string;
  keywords: string[];
  answer: AnswerFn | string;
}

function planLine(p: GeniePlanSummary): string {
  const where = p.company ? ` at ${p.company}` : "";
  return `Your latest plan is ${p.role} (${p.level}, ${p.timing})${where} — ${p.archetype} archetype${p.domain ? `, ${p.domain} stack` : ""}. It has ${p.questionCount} practice questions, ${p.drillCount} drills, ${p.pillarCount} work pillars and a ${p.cheatSheetCount}-point cheat sheet.`;
}

function progressLine(p: GeniePlanSummary): string {
  if (p.scored === 0) {
    return `You haven't scored any answers yet — ${p.questionCount} questions are waiting. Answer one and tap "Score my answer" to get your first score.`;
  }
  const readiness =
    p.readinessPct !== null
      ? ` Interview readiness is ${p.readinessPct}% across ${p.areasPractised} practised ${p.areasPractised === 1 ? "area" : "areas"}.`
      : "";
  const weakest =
    p.weakestCategory !== null && p.weakestAvg !== null
      ? ` Weakest area: ${p.weakestCategory} (average ${p.weakestAvg}/100).`
      : "";
  const strongest =
    p.strongestCategory !== null && p.strongestAvg !== null
      ? ` Strongest: ${p.strongestCategory} (average ${p.strongestAvg}/100).`
      : "";
  return `You've scored ${p.scored} of ${p.questionCount} questions (average ${p.avgScore}/100, ${p.passed} at or above the ${PASS_SCORE} pass mark, ${p.unanswered} still to go).${readiness}${weakest}${strongest}`;
}

const INTENTS: Intent[] = [
  {
    id: "greeting",
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"],
    answer: () => GENIE_GREETING,
  },
  {
    id: "next",
    keywords: [
      "practise next",
      "practice next",
      "what next",
      "what should i practise",
      "what should i practice",
      "focus next",
      "where do i start",
      "where should i start",
      "what to do next",
    ],
    answer: (ctx) => {
      const p = ctx.latest;
      if (!p) {
        return "You don't have a plan yet, so there's nothing to practise against. Type your role on the home screen (for example, Program Manager), pick your level and timing, and tap \"Build my practice questions\" — I'll then tell you exactly what to practise first.";
      }
      if (p.scored === 0) {
        const first = p.angleMix.length ? p.angleMix[0].aspect : null;
        return `${planLine(p)}\n\nStart with the first question in the Practice tab — nothing is scored yet, so any question moves you forward. ${first ? `Your plan covers all seven practice angles (${p.angleMix.map((m) => `${m.aspect} ${m.count}`).join(" · ")}), so work through them in order.` : ""}`;
      }
      if (!p.weakestQuestion) {
        return `${progressLine(p)}\n\nEverything scored so far is at or above the pass mark — practise the ${p.unanswered} unanswered ${p.unanswered === 1 ? "question" : "questions"} next, starting with the first one in the Practice tab.`;
      }
      return `${progressLine(p)}\n\nPractise this next: "${p.weakestQuestion}" (${p.weakestCategory}). ${p.weakestFix ?? ""} It's the weakest question in your weakest area, so fixing it moves your readiness most. Use the "Practice weakest again" button in the Practice tab to jump straight to it.`;
    },
  },
  {
    id: "weakest",
    keywords: [
      "weakest",
      "weak area",
      "worst area",
      "how am i doing",
      "how am i going",
      "my progress",
      "readiness",
      "ready for",
      "am i ready",
      "my score",
      "my scores",
      "my average",
    ],
    answer: (ctx) => {
      const p = ctx.latest;
      if (!p) {
        return "You don't have a plan yet — build one first (type your role on the home screen and tap \"Build my practice questions\"), then ask me again and I'll read out your progress.";
      }
      if (p.scored === 0) {
        return `${planLine(p)}\n\nNo answers scored yet, so there's no weakest area to report — answer a question in the Practice tab and tap "Score my answer", then ask me again.`;
      }
      const areas = p.areas
        .filter((a) => a.avg !== null)
        .map((a) => `${a.cat} ${a.avg}/100 (${a.answered}/${a.total} scored)`)
        .join("; ");
      const weakestQ = p.weakestQuestion
        ? `\n\nWeakest question: "${p.weakestQuestion}" (${p.weakestCategory}). ${p.weakestFix ?? ""}`
        : "";
      return `${progressLine(p)}\n\nBy area: ${areas}.${weakestQ}`;
    },
  },
  {
    id: "myplan",
    keywords: [
      "my plan",
      "current plan",
      "my latest plan",
      "what plan",
      "what role",
      "which role",
      "my role",
      "how many plans",
      "my prep",
    ],
    answer: (ctx) => {
      const p = ctx.latest;
      if (!p) {
        return "You don't have a plan yet. Type your role on the home screen (for example, Program Manager), pick your level and timing, and tap \"Build my practice questions\" — your plan saves in this browser, and I'll be able to tell you about it afterwards.";
      }
      const plans =
        ctx.planCount > 1
          ? ` You have ${ctx.planCount} saved plans; this is the latest.`
          : "";
      return `${planLine(p)}${plans}\n\n${progressLine(p)}\n\nThe plan also has a day timeline of ${p.timelineBlocks} blocks, ${p.drillCount} hands-on drills, and a first-30-days plan for after the interview. Ask me about any of those, or ask "What should I practise next?"`;
    },
  },
  {
    id: "scoring",
    keywords: [
      "scoring",
      "score work",
      "how are answers scored",
      "how is my answer scored",
      "pass mark",
      "pass score",
      "rubric",
      "how do i get scored",
      "what is a good score",
      "what score",
    ],
    answer: (ctx) =>
      `Every answer is scored out of 100 by a fixed keyword rubric that runs entirely in your browser — no AI grades you. Four parts, 25 points each:\n\n• Structure (25) — clear Situation → Task → Action → Result shape, with enough length to hold it.\n• Specifics (25) — concrete detail: a real example, who, where, what exactly happened.\n• Metrics (25) — a number or measurable outcome: %, time, money, or people.\n• Role language (25) — the question's own keywords: using five of them is full marks.\n\nThe pass mark is ${ctx.passScore}. Score under ${ctx.passScore} and you get a quick clear sheet (what you missed, what a strong answer must hit), follow-up questions on the gap, and a retry — your readiness updates as you improve.\n\nTechnical questions are judged differently: as explanations, not stories. No STAR structure and no number are required — correctness, completeness, and a concrete outcome or comparison are what count.`,
  },
  {
    id: "buildplan",
    keywords: [
      "build a plan",
      "build my plan",
      "how do i build",
      "create a plan",
      "make a plan",
      "new plan",
      "get started",
      "how does this app work",
      "how do i use",
      "how to use",
    ],
    answer: (ctx) =>
      `Type your role on the home screen (for example, Program Manager), pick your level (${["Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"].join(", ")}), when the interview is, and optionally the company, your background, and a focus — then tap "Build my practice questions".\n\nYou get a one-day prep plan: an hour-blocked sprint timeline, work pillars, coached interview questions with scoring, hands-on drills, a cheat sheet, and a first-30-days plan. Plans save in this browser — no account needed. ${ctx.planCount > 0 ? `You already have ${ctx.planCount} saved ${ctx.planCount === 1 ? "plan" : "plans"}; the latest is the one I report on.` : ""}`,
  },
  {
    id: "drills",
    keywords: ["drill", "hands-on", "exercise", "practice task", "timed"],
    answer: (ctx) => {
      const p = ctx.latest;
      const how =
        "Drills are timed hands-on tasks, not questions: each one gives you a task, a time limit, and a deliverable to produce — the kind of thing you'd actually do in the job. Open the Plan tab, go to the Drills section, and start a drill's timer. Ticking off a timeline block marks that part of the sprint done.";
      if (!p || p.drills.length === 0) return `${how}\n\nYou don't have a plan with drills yet — build a plan first.`;
      const list = p.drills
        .map((d) => `• ${d.title} — ${d.minutes} minutes, deliverable: ${d.deliverable}`)
        .join("\n");
      return `${how}\n\nYour ${p.role} plan has ${p.drillCount} drills:\n${list}`;
    },
  },
  {
    id: "questions",
    keywords: [
      "question bank",
      "question banks",
      "how many questions",
      "what questions",
      "archetype",
      "domain bank",
      "angles",
      "seven angles",
      "practice angle",
      "categories",
      "technical questions",
    ],
    answer: (ctx) => {
      const p = ctx.latest;
      const banks =
        `The library has ${ctx.archetypeNames.length} role archetypes (${ctx.archetypeNames.join(", ")}) with ${ctx.libraryQuestionCount} questions between them, ${ctx.domainLabels.length} technical domain banks (${ctx.domainLabels.join(", ")}) with ${ctx.domainQuestionCount} questions, and depth banks for ${ctx.depthArchetypes.length} non-technical roles (${ctx.depthQuestionCount} questions). Every plan covers all seven practice angles — Technical, Experience, Design, Real-time, Scenario, Situational, Behavioural — at least one question each.`;
      if (!p) return banks;
      return `${banks}\n\nYour ${p.role} plan has ${p.questionCount} questions: ${p.angleMix.map((m) => `${m.aspect} ${m.count}`).join(" · ")}. ${p.domain ? `Your stack matched the ${p.domain} bank, so the technical questions are stack-specific.` : "No technical stack matched your role, so the technical questions come from your archetype's own bank."}`;
    },
  },
  {
    id: "examples",
    keywords: [
      "example answer",
      "example answers",
      "star",
      "sample answer",
      "model answer",
      "how should i answer",
      "what does a good answer",
      "what does a strong answer",
    ],
    answer: () =>
      "Every question comes with 2–3 pickable example answers — complete realistic STAR answers (Situation → Task → Action → Result) you can follow and adapt, not outlines. After you score an answer under the pass mark, the learn-and-retry panel shows the examples for that question so you can study one, then retry. A strong answer is usually 80–150 words, names specific numbers or results, and uses the role's own language. You can also tap an example to use it as the shape for your own answer — adapt the details to your own experience, don't recite it word for word.",
  },
  {
    id: "managercheck",
    keywords: [
      "hiring manager",
      "manager checking",
      "what are they looking for",
      "what do interviewers",
      "what is the interviewer",
      "what to show",
      "interviewer want",
    ],
    answer: (ctx) => {
      const p = ctx.latest;
      const base =
        "Every question shows a \"What the hiring manager is checking\" line under \"What to show\" — the real signal the interviewer is probing with that question, in one sentence. It's the lens to answer through: a question about a conflict isn't testing whether you've had one, it's testing how you handle disagreement and what changed afterwards.";
      if (!p) return base;
      const first = ctx.latest;
      return `${base}\n\nFor example, in your ${first?.role ?? ""} plan the questions each carry their own manager-check line — open any question card in the Practice tab to see it.`;
    },
  },
  {
    id: "learnretry",
    keywords: [
      "learn and retry",
      "learn-and-retry",
      "follow-up",
      "follow up",
      "clear sheet",
      "retry",
      "got it wrong",
      "failed",
      "improve",
      "weak question",
    ],
    answer: (ctx) =>
      `When an answer scores under ${ctx.passScore}, three things happen: you get a quick clear sheet (the concept you missed, the key points a strong answer must hit, and the shape of a good answer — short enough to read in under a minute), follow-up questions generated on the gap, and a retry. Follow-ups don't count toward your totals or averages — they're retries of a base question, so your readiness never drops just because a follow-up was added. Score ${ctx.passScore} or above on a retry and the panel shows "Got it". The "Practice weakest again" button jumps straight to the weakest area's weakest question.`,
  },
  {
    id: "cheatsheet",
    keywords: [
      "cheat sheet",
      "cheatsheet",
      "first 30 days",
      "first thirty",
      "pillar",
      "timeline",
      "sprint",
      "day in the life",
      "day-in-the-life",
      "tools",
      "pitfalls",
      "habits",
    ],
    answer: (ctx) => {
      const p = ctx.latest;
      const base =
        "The Plan tab holds the rest of your prep: an hour-blocked sprint timeline (tick blocks off as you finish them), work pillars (what each area is, what an expert does, what to say, and the mistakes to avoid), must-know concepts, the stack tools for your role, expert habits, pitfalls to avoid, a cheat sheet you can print, and a first-30-days plan for after the interview.";
      if (!p) return base;
      return `${base}\n\nYour ${p.role} plan has ${p.timelineBlocks} timeline blocks, ${p.pillarCount} pillars, and a ${p.cheatSheetCount}-point cheat sheet.`;
    },
  },
  {
    id: "daily",
    keywords: ["daily drill", "drill of the day", "today's drill", "todays drill"],
    answer: () =>
      "The home screen shows a Daily Drill — one question a day, picked from your latest plan (or a general one if you have no plan yet), with a tip on how to answer it. It's the low-effort way to keep practising between full sessions.",
  },
  {
    id: "voice",
    keywords: [
      "voice answer",
      "answer by voice",
      "speak my answer",
      "talk to answer",
      "voice capture",
      "microphone",
      "mic",
      "live voice",
    ],
    answer: () =>
      "Voice answer capture is a separate feature from Genie Talk: on any practice question, tap \"Answer by voice\" and the coach reads the question aloud, listens to your answer, and the transcript streams into the answer box — you still tap \"Score my answer\" yourself, and scoring always uses the keyword rubric, never the voice model. If live voice isn't set up, it falls back to your browser's voice, and typing always works.\n\nGenie Talk (this panel's Talk mode) is different: it's a voice conversation with me about your prep — your plan, your weakest area, how scoring works. It never scores an answer and never writes into an answer box.",
  },
  {
    id: "limits",
    keywords: [
      "limit",
      "limitation",
      "what can't you",
      "what can you not",
      "not do",
      "disclaimer",
      "guarantee",
      "advice",
      "llm",
      "ai chat",
      "chatbot",
    ],
    answer: () =>
      "What Genie does NOT do: I'm a rule-based helper, not an AI chat — I answer only from this app's own data (your plans, your scores, the question banks) and fixed how-to guidance, so I never invent a number or a fact. If I don't know something, I say so. I don't score answers (the keyword rubric does that), I don't write answers for you, and nothing here is a guarantee of an interview outcome — it's a prep coach, not advice for any specific employer.",
  },
  {
    id: "help",
    keywords: ["help", "how do i use genie", "what can you", "guide", "what can genie"],
    answer: () =>
      "I can help with how to use Interview Prep Coach — building a plan, scoring, drills, example answers, the hiring-manager check on each question, the cheat sheet and first-30-days plan — and with your own prep: your latest plan, your weakest area, your readiness, and what to practise next. Try one of the suggestions below, or just ask in your own words.",
  },
];

const FALLBACK =
  "I can help with how to use Interview Prep Coach — building a plan, scoring, drills, example answers, the hiring-manager check — and with your own prep: your latest plan, your weakest area, your readiness, and what to practise next. Try one of the suggestions below, or ask about your plan or scoring.";

export function answerQuestion(text: string, ctx: GenieContext): string {
  const lower = text.toLowerCase();
  // A named category in the latest plan beats a topic keyword — the
  // candidate is asking about that area's real numbers.
  const cat = findCategory(text, ctx);
  if (
    cat &&
    (lower.includes("area") ||
      lower.includes("category") ||
      lower.includes("how") ||
      lower.includes("score") ||
      lower.includes("average") ||
      lower.includes("doing"))
  ) {
    return categoryAnswer(cat, ctx);
  }
  let best: Intent | null = null;
  let bestHits = 0;
  for (const intent of INTENTS) {
    let hits = 0;
    for (const kw of intent.keywords) {
      if (kw && lower.includes(kw.toLowerCase())) hits++;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = intent;
    }
  }
  if (best && bestHits > 0) {
    const fn = best.answer;
    return typeof fn === "function" ? fn(ctx) : fn;
  }
  return FALLBACK;
}

/* ---------------- Gemini Live grounding (Talk mode, live voice) ---------------- */

/**
 * Compact live snapshot for the Gemini Live session: the candidate's
 * latest plan and progress, in plain text. Seeded into the session
 * system instruction at connect and re-pushed when the app data
 * changes mid-conversation. Never invents numbers: when there is no
 * plan or nothing scored, it says so.
 */
export function buildLiveSnapshot(ctx: GenieContext): string {
  const lines: string[] = [];
  const p = ctx.latest;
  if (!p) {
    lines.push("The candidate has no saved plan yet.");
    lines.push(
      `The app library: ${ctx.archetypeNames.length} role archetypes, ${ctx.domainLabels.length} technical domain banks, ${ctx.depthArchetypes.length} depth banks. Pass mark ${ctx.passScore}/100.`,
    );
    return lines.join("\n");
  }
  lines.push(
    `Latest plan: ${p.role} (${p.level}, ${p.timing})${p.company ? ` at ${p.company}` : ""}, ${p.archetype} archetype${p.domain ? `, ${p.domain} stack` : ""}. ${p.questionCount} questions, ${p.drillCount} drills, ${p.pillarCount} pillars.`,
  );
  if (p.scored === 0) {
    lines.push(
      `Progress: no answers scored yet out of ${p.questionCount} questions.`,
    );
  } else {
    lines.push(
      `Progress: ${p.scored}/${p.questionCount} questions scored, average ${p.avgScore}/100, ${p.passed} at or above the pass mark ${ctx.passScore}, ${p.unanswered} unanswered. Readiness ${p.readinessPct}% across ${p.areasPractised} practised areas.`,
    );
    if (p.weakestCategory !== null && p.weakestAvg !== null) {
      lines.push(
        `Weakest area: ${p.weakestCategory} (average ${p.weakestAvg}/100).` +
          (p.weakestQuestion ? ` Weakest question: "${p.weakestQuestion}".` : "") +
          (p.weakestFix ? ` Fix: ${p.weakestFix}` : ""),
      );
    }
    if (p.strongestCategory !== null && p.strongestAvg !== null) {
      lines.push(`Strongest area: ${p.strongestCategory} (average ${p.strongestAvg}/100).`);
    }
    const areaLine = p.areas
      .filter((a) => a.avg !== null)
      .map((a) => `${a.cat} ${a.avg}/100`)
      .join(", ");
    if (areaLine) lines.push(`Areas: ${areaLine}.`);
  }
  lines.push(
    `Question mix: ${p.angleMix.map((m) => `${m.aspect} ${m.count}`).join(", ")}.`,
  );
  lines.push(
    `Library: ${ctx.archetypeNames.length} archetypes (${ctx.libraryQuestionCount} questions), ${ctx.domainLabels.length} domain banks (${ctx.domainQuestionCount} questions), depth banks (${ctx.depthQuestionCount} questions). Pass mark ${ctx.passScore}/100.`,
  );
  return lines.join("\n");
}

/**
 * System instruction for the Live session. The snapshot is the model's
 * primary source of numbers, and the getPrepSnapshot tool is its source
 * for anything not in the snapshot — it must never invent a score, a
 * readiness percentage, or a question count, and must say when data is
 * missing. Genie is a prep guide: it explains how the app works and
 * talks about the candidate's own prep. It never scores an answer and
 * never writes into an answer box — that is the separate answer-capture
 * feature.
 */
export function buildLiveSystemInstruction(snapshot: string): string {
  return [
    "You are Genie, the voice helper inside the Interview Prep Coach app. Reply in English only. Keep spoken replies short — one or two sentences where possible, plain numbers, no markdown, no lists unless asked.",
    "Use ONLY the numbers in the live snapshot below, and numbers returned by the getPrepSnapshot tool. Never invent a score, a readiness percentage, a question count, or a plan detail. If a number is missing or nothing is scored yet, say so plainly instead of guessing. When the user asks about anything not already in the snapshot, call getPrepSnapshot before answering.",
    "You are a prep guide, not an examiner: explain how the app works (building a plan, scoring, drills, example answers, the hiring-manager check) and talk about the candidate's own prep (their plan, weakest area, readiness, what to practise next). Never score an answer, never give feedback on an answer's quality, and never write into an answer box — the app has a separate answer-capture feature for that.",
    "If the microphone is denied or unavailable, never offer help by text or typing — this panel has no text input. Say plainly that Talk can't listen until the mic is allowed, and that the user should allow the mic in the browser settings and try again.",
    "If the candidate asks about something outside the snapshot (for example, a question the app does not have), say the app does not have that and suggest what it does have.",
    `Live snapshot (data as stated inside it):\n${snapshot}`,
  ].join("\n\n");
}

/** The function tool the model can call for anything not in the snapshot. */
export const PREP_SNAPSHOT_TOOL: FunctionDeclaration = {
  name: "getPrepSnapshot",
  description:
    "Get the latest Interview Prep Coach snapshot from the app's live data: the candidate's latest plan (role, level, timing, company, archetype, stack, question/drill/pillar counts), progress (scored, average, pass count, readiness, weakest and strongest areas with their weakest question), the question mix across the seven practice angles, the drills, and the library bank sizes. Call this when the user asks about anything not already in the conversation context, or when you need fresh numbers. It costs nothing — it reads data already loaded in the app.",
  parametersJsonSchema: {
    type: "object",
    properties: {
      category: {
        type: "string",
        description: "Optional question category to look up (e.g. Technical, Behavioural).",
      },
      include: {
        type: "array",
        items: { type: "string", enum: ["plan", "progress", "areas", "drills", "banks"] },
        description: "Optional sections to include. Omit for the full snapshot.",
      },
    },
  },
};

export function genieLiveTools(): Tool[] {
  return [{ functionDeclarations: [PREP_SNAPSHOT_TOOL] }];
}

/**
 * Execute the getPrepSnapshot tool call client-side, against the
 * already-loaded app context — zero extra API cost. Returns a plain
 * JSON object the model can read.
 */
export function executePrepSnapshot(
  ctx: GenieContext,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const include = Array.isArray(args.include)
    ? (args.include as unknown[]).map(String)
    : null;
  const want = (section: string) => !include || include.includes(section);
  const p = ctx.latest;
  const out: Record<string, unknown> = {
    hasPlan: p !== null,
    planCount: ctx.planCount,
    passScore: ctx.passScore,
  };
  const category = typeof args.category === "string" ? args.category.trim() : "";
  if (category && p) {
    const area = p.areas.find(
      (a) => a.cat.toLowerCase() === category.toLowerCase(),
    );
    out.category = area
      ? { name: area.cat, total: area.total, answered: area.answered, avg: area.avg }
      : { name: category, found: false };
  }
  if (p && want("plan")) {
    out.plan = {
      role: p.role,
      level: p.level,
      timing: p.timing,
      company: p.company || null,
      archetype: p.archetype,
      domain: p.domain,
      questions: p.questionCount,
      drills: p.drillCount,
      pillars: p.pillarCount,
      cheatSheet: p.cheatSheetCount,
      timelineBlocks: p.timelineBlocks,
      angleMix: p.angleMix,
    };
  }
  if (p && want("progress")) {
    out.progress = {
      scored: p.scored,
      total: p.questionCount,
      unanswered: p.unanswered,
      avgScore: p.avgScore,
      passed: p.passed,
      readinessPct: p.readinessPct,
      areasPractised: p.areasPractised,
      weakestCategory: p.weakestCategory,
      weakestAvg: p.weakestAvg,
      weakestQuestion: p.weakestQuestion,
      weakestFix: p.weakestFix,
      strongestCategory: p.strongestCategory,
      strongestAvg: p.strongestAvg,
    };
  }
  if (p && want("areas")) {
    out.areas = p.areas.map((a) => ({
      category: a.cat,
      total: a.total,
      answered: a.answered,
      avg: a.avg,
    }));
  }
  if (p && want("drills")) {
    out.drills = p.drills;
  }
  if (want("banks")) {
    out.banks = {
      archetypes: ctx.archetypeNames,
      domainBanks: ctx.domainLabels,
      depthArchetypes: ctx.depthArchetypes,
      libraryQuestions: ctx.libraryQuestionCount,
      domainQuestions: ctx.domainQuestionCount,
      depthQuestions: ctx.depthQuestionCount,
    };
  }
  return out;
}

/** Find a plan category the user is asking about, for a direct answer. */
export function findCategory(text: string, ctx: GenieContext): GenieAreaStat | null {
  const p = ctx.latest;
  if (!p) return null;
  const lower = text.toLowerCase();
  return p.areas.find((a) => lower.includes(a.cat.toLowerCase())) ?? null;
}

/** One-line answer for a named category in the latest plan. */
export function categoryAnswer(a: GenieAreaStat, ctx: GenieContext): string {
  const p = ctx.latest;
  if (!p) return FALLBACK;
  if (a.avg === null) {
    return `${a.cat}: ${a.total} questions in your ${p.role} plan, none scored yet. Answer one in the Practice tab and tap "Score my answer" to get your first ${a.cat} score.`;
  }
  return `${a.cat}: ${a.total} questions, ${a.answered} scored, average ${a.avg}/100. ${a.avg >= ctx.passScore ? "At or above the pass mark — keep it up." : `Below the ${ctx.passScore} pass mark — the weakest question in this area is the one to practise next.`}`;
}
