// Interview Prep Coach — plan generation, answer scoring, daily drill.
// Client-side, rule-based only. No AI API, no network calls.

import { ARCHETYPES, type Archetype } from "./library";
import { DEPTH_BANK } from "./depth";
import {
  bankByLabel,
  buildDomainQuestions,
  detectDomain,
  levelTier,
  type DomainBank,
} from "./domains";
import { ASPECTS } from "./types";
import type {
  AnswerScore,
  Aspect,
  ClearSheet,
  DailyDrill,
  First30Week,
  Plan,
  PlanInput,
  PrepQuestion,
  TimelineBlock,
} from "./types";

export function matchArchetype(role: string): Archetype | null {
  const r = ` ${role.toLowerCase().trim()} `;
  for (const a of ARCHETYPES) {
    if (a.match.some((m) => r.includes(m))) return a;
  }
  return null;
}

function genericArchetype(input: PlanInput): Archetype {
  const role = input.role.trim();
  const focusWords = (input.focus || "")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    name: role,
    match: [],
    tagline: `A ${role} role — ownership, stakeholders, delivery, and measurable results.`,
    dayInLife: [
      "Morning: check priorities, messages, and what is due today.",
      "Core work: the main deliverables of the role, with focus time protected.",
      "Meetings with stakeholders and teammates: align, decide, unblock.",
      "Afternoon: deep work on the highest-value task.",
      "Review progress against goals; update plans and stakeholders.",
      "End of day: capture decisions, prepare tomorrow's top 3.",
    ],
    pillars: [
      {
        name: "Ownership and scope",
        what: `Owning the outcomes of the ${role} role end to end.`,
        expert: "Experts define what success looks like, own the result, and make the scope explicit.",
        talk: `Describe a piece of work you owned end to end as a ${role} — the scope, your decisions, and the result.`,
        mistakes: ["Waiting to be told what to do", "Owning the tasks but not the outcome", "Scope that nobody wrote down"],
      },
      {
        name: "Stakeholders and communication",
        what: "Keeping the right people informed, aligned, and bought in.",
        expert: "Experts map who cares, communicate in each audience's language, and surface bad news early.",
        talk: "Tell the story of a stakeholder you brought along on a hard decision.",
        mistakes: ["Surprising stakeholders with bad news", "One generic update for every audience", "Avoiding the hard conversation"],
      },
      {
        name: "Delivery and execution",
        what: "Turning plans into finished work, on time and to standard.",
        expert: "Experts break work down, track what matters, unblock fast, and finish properly.",
        talk: "Walk through a delivery you are proud of — how you planned it and what you shipped.",
        mistakes: ["Starting everything, finishing nothing", "No plan, just effort", "Hiding slippage until it is too late"],
      },
      {
        name: "Measurement and improvement",
        what: "Knowing whether the work worked — and getting better at it.",
        expert: "Experts pick a few honest measures, review them regularly, and change what is not working.",
        talk: "Name a measure you improved and how you did it.",
        mistakes: ["Measuring activity instead of outcomes", "Never reviewing what happened", "Repeating the same mistake twice"],
      },
    ],
    concepts: [
      { term: "Stakeholders", plain: "The people affected by, or able to affect, your work." },
      { term: "Prioritisation", plain: "Choosing what matters most when everything cannot be done." },
      { term: "Trade-off", plain: "What you give up when you choose one thing over another." },
      { term: "KPIs", plain: "The few numbers that tell you whether the work is working." },
      { term: "Feedback loop", plain: "Getting information back fast so you can correct course." },
      { term: "Risk", plain: "Something that could go wrong — and how likely and costly it is." },
      { term: "Scope", plain: "What is included — and just as important, what is not." },
      { term: "Retrospective", plain: "A regular look back: what to keep, stop, and start." },
    ],
    tools: focusWords.length > 0 ? focusWords.slice(0, 8) : ["Spreadsheets", "Email and calendar", "Project tracker (Jira / Asana)", "Docs and slides", "Chat (Slack / Teams)", "Dashboards"],
    habits: [
      "Start the day with the top 3 priorities, not the inbox.",
      "Write decisions down the day they are made.",
      "Surface bad news early, with options.",
      "Review your measures every week and act on them.",
      "Ask for feedback before you need it.",
    ],
    pitfalls: [
      "Saying yes to everything.",
      "Activity without outcomes.",
      "Surprising stakeholders.",
      "No measure of success.",
      "Repeating mistakes instead of reviewing them.",
    ],
    questions: [
      {
        id: "g1",
        text: `Tell me about your experience as a ${role}.`,
        category: "Experience",
        whatToShow: "Relevant experience, scope, and results.",
        keywords: ["experience", "role", "responsibilities", "delivered", "results", "team"],
      },
      {
        id: "g2",
        text: "Tell me about a challenging project you handled.",
        category: "Experience",
        whatToShow: "How you handle difficulty, with a concrete result.",
        keywords: ["challenge", "problem", "solution", "result", "team", "overcame"],
      },
      {
        id: "g3",
        text: "How do you prioritise when everything is urgent?",
        category: "Prioritisation",
        whatToShow: "A repeatable way of choosing, not gut feel.",
        keywords: ["prioritise", "impact", "urgent", "trade-off", "stakeholder", "deadline"],
      },
      {
        id: "g4",
        text: "Describe a time you worked with a difficult stakeholder.",
        category: "Stakeholders",
        whatToShow: "Listening, communication, and a resolution.",
        keywords: ["stakeholder", "listen", "communicate", "align", "resolve", "expectations"],
      },
      {
        id: "g5",
        text: "Tell me about a mistake you made at work and what you learned.",
        category: "Judgement",
        whatToShow: "Honesty and a real lesson applied afterwards.",
        keywords: ["mistake", "learned", "wrong", "fixed", "changed", "responsibility"],
      },
      {
        id: "g6",
        text: "How do you measure whether your work is successful?",
        category: "Measurement",
        whatToShow: "A measure tied to an outcome, not activity.",
        keywords: ["measure", "metric", "kpi", "outcome", "result", "track"],
      },
      {
        id: "g7",
        text: "Describe a time you had to learn something quickly.",
        category: "Learning",
        whatToShow: "How you learn under pressure.",
        keywords: ["learned", "quickly", "research", "mentor", "practice", "applied"],
      },
      {
        id: "g8",
        text: "How do you handle conflict in a team?",
        category: "Teamwork",
        whatToShow: "Facts first, a decision, and follow-through.",
        keywords: ["conflict", "listen", "facilitate", "resolve", "team", "decision"],
      },
      {
        id: "g9",
        text: `What interests you about this ${role} role at ${input.company || "our company"}?`,
        category: "Motivation",
        whatToShow: "Genuine interest tied to the role and the company.",
        keywords: ["interested", "role", "company", "mission", "growth", "impact"],
      },
      {
        id: "g10",
        text: "What would you do in your first 30 days?",
        category: "Onboarding",
        whatToShow: "Listen, learn, map, then add value.",
        keywords: ["listen", "learn", "stakeholders", "quick win", "plan", "goals"],
      },
    ],
    drills: [
      { title: "Ownership story", task: `Write out one piece of work you owned end to end as a ${role}: scope, your decisions, the result with a number.`, minutes: 30, deliverable: "A 2-minute ownership story." },
      { title: "Prioritisation sprint", task: "List 8 things competing for your time this week. Rank them by impact, and write the 'no' for the bottom 3.", minutes: 25, deliverable: "A ranked list with a written 'no'." },
      { title: "Stakeholder map", task: "Map the stakeholders for your next big task: who cares, what they need, and how you will keep each one informed.", minutes: 25, deliverable: "A stakeholder map with a comms plan." },
    ],
    cheatSheet: [
      "Every story: Situation → Task → Action → Result, with one number.",
      "Name the trade-off in every prioritisation answer.",
      "Listen first, then decide — and say what you decided.",
      "Surface bad news early, with options.",
      "Measure outcomes, not activity.",
      "Prepare 2–3 questions to ask them about the role and the team.",
      "Know why this role, why this company, why now.",
      "Ask them: what does success look like in 90 days?",
    ],
  };
}

function buildTimeline(a: Archetype, input: PlanInput, questionTotal: number): TimelineBlock[] {
  const p = a.pillars;
  const firstHalf = Math.ceil(questionTotal / 2);
  const secondHalf = questionTotal - firstHalf;
  const day =
    input.timing === "Today"
      ? "today"
      : input.timing === "Tomorrow"
        ? "tomorrow"
        : "on interview day";
  return [
    {
      time: "08:00 – 09:00",
      block: "Role teardown",
      detail: `Read the job description for the ${input.role} role${input.company ? ` at ${input.company}` : ""} line by line. Map every requirement to one of the pillars below and note your best proof story for each.`,
      deliverable: "A mapped job description with one proof story per requirement.",
    },
    {
      time: "09:00 – 10:30",
      block: `Pillar deep dive: ${p[0].name} + ${p[1].name}`,
      detail: `Study both pillars. For each, write your own example in STAR form (Situation → Task → Action → Result) with one number.`,
      deliverable: "2 STAR stories, each with a number.",
    },
    {
      time: "10:30 – 11:00",
      block: "Break + Drill 1",
      detail: `Step away for 10 minutes, then run drill 1: ${a.drills[0].title}.`,
      deliverable: a.drills[0].deliverable,
    },
    {
      time: "11:00 – 12:30",
      block: `Pillar deep dive: ${p[2].name} + ${p[3].name}`,
      detail: "Same as the morning dive: one STAR story per pillar, plus the must-know concepts that belong to each.",
      deliverable: "2 more STAR stories + concepts you can explain out loud.",
    },
    {
      time: "12:30 – 13:30",
      block: "Lunch + company research",
      detail: `Research ${input.company || "the company"}: what they do, recent news, the team, and the interviewers if named. Write 3 questions to ask them.`,
      deliverable: "3 smart questions to ask the interviewers.",
    },
    {
      time: "13:30 – 15:00",
      block: `Mock round 1 — answer the first ${firstHalf} questions`,
      detail: `Answer the first ${firstHalf} coached questions out loud (or type them below — or speak them with the mic) and score each one. Rewrite any answer under 70.`,
      deliverable: `${firstHalf} scored answers; rewrites for any under 70.`,
    },
    {
      time: "15:00 – 16:00",
      block: "Hands-on drills",
      detail: `Run drills 2 and 3: ${a.drills[1].title} and ${a.drills[2].title}. These simulate the real work — talk through them as if the interviewer is watching.`,
      deliverable: "Both drill outputs, ready to talk through.",
    },
    {
      time: "16:00 – 17:00",
      block: `Mock round 2 — answer the last ${secondHalf}`,
      detail: "Answer the remaining questions. Score them, rewrite the weak ones, and pick your single best story for the opener.",
      deliverable: `All ${questionTotal} questions answered and scored; your best story chosen.`,
    },
    {
      time: "17:00 – 17:30",
      block: "Cheat sheet + first-30-days story",
      detail: "Read the cheat sheet out loud once. Then write your first-30-days answer as a 60-second story for the interview.",
      deliverable: "A 60-second first-30-days answer.",
    },
    {
      time: "17:30 – 18:00",
      block: `Rest + logistics for ${day}`,
      detail: "Stop studying. Lay out what you need, check the route or link, set an alarm, and rest. A fresh brain beats one more hour of cramming.",
      deliverable: "Logistics sorted; brain rested.",
    },
  ];
}

function buildFirst30(a: Archetype, input: PlanInput): First30Week[] {
  return [
    {
      week: "Days 1–7 — Listen and map",
      focus: "Learn how the team really works before changing anything.",
      actions: [
        `Meet your manager, your team, and your key stakeholders for the ${input.role} role.`,
        "Learn the tools, the rituals, and where the real information lives.",
        "Read the docs, the backlog, and the last few retros or reviews.",
        "Write down what you observe — questions, risks, and quick wins — but change nothing yet.",
      ],
    },
    {
      week: "Days 8–14 — Deliver a quick win",
      focus: "Pick one small, visible improvement and ship it.",
      actions: [
        "Choose a quick win from your first-week notes — small, safe, and visible.",
        `Apply your strongest pillar (${a.pillars[0].name}) to a real piece of work.`,
        "Ask for feedback on your first deliverable — and act on it.",
        "Start building your stakeholder map: who needs what, and how often.",
      ],
    },
    {
      week: "Days 15–30 — Own an outcome",
      focus: "Take ownership of a real outcome and set the rhythm for the next quarter.",
      actions: [
        "Take ownership of one outcome, with a measure you report on.",
        "Propose one improvement to how the team works — with evidence, not opinion.",
        "Agree 90-day goals with your manager, in writing.",
        "Share a short written summary of what you learned in month one.",
      ],
    },
  ];
}

// ---- Aspects: the seven angles every plan must cover ----
// A question's angle is its explicit `aspect` when set; otherwise it is
// inferred from its category. The mix summary lists every angle with its
// count, and `ensureAllAngles` fills any angle that is still empty.

const CATEGORY_ASPECT: Record<string, Aspect> = {
  Technical: "Technical",
  SQL: "Technical",
  Testing: "Technical",
  "Code quality": "Technical",
  Automation: "Technical",
  Security: "Technical",
  Reliability: "Technical",
  Observability: "Technical",
  Deployment: "Technical",
  Modelling: "Technical",
  Data: "Technical",
  Analysis: "Technical",
  Concepts: "Technical",
  Metrics: "Technical",
  Measurement: "Technical",
  Evaluation: "Technical",
  Reporting: "Technical",
  Visualisation: "Technical",
  Craft: "Technical",
  Diagnosis: "Technical",
  Quality: "Technical",
  Fundamentals: "Technical",
  "C# language": "Technical",
  "ASP.NET Core": "Technical",
  "Entity Framework": "Technical",
  "SQL & databases": "Technical",
  "Web APIs": "Technical",
  "Design patterns": "Technical",
  "CI/CD": "Technical",
  "Java / Spring": "Technical",
  Python: "Technical",
  React: "Technical",
  "Data modelling": "Technical",
  "Data engineering": "Technical",
  "Containers & cloud": "Technical",
  Monitoring: "Technical",
  "Test automation": "Technical",
  "Test strategy": "Technical",
  Experience: "Experience",
  Portfolio: "Experience",
  Learning: "Experience",
  Closeout: "Experience",
  Ownership: "Experience",
  Focus: "Experience",
  Design: "Design",
  "System design": "Design",
  Prioritisation: "Design",
  Planning: "Design",
  Execution: "Design",
  Forecasting: "Design",
  Requirements: "Design",
  Process: "Design",
  Discovery: "Design",
  "Product sense": "Design",
  Governance: "Design",
  Risk: "Design",
  Dependencies: "Design",
  Budget: "Design",
  Benefits: "Design",
  Impact: "Design",
  Exploration: "Design",
  Flow: "Design",
  Debugging: "Real-time",
  Incidents: "Real-time",
  Impediments: "Real-time",
  Scenario: "Scenario",
  Judgement: "Situational",
  Leadership: "Situational",
  Change: "Situational",
  Delivery: "Situational",
  Stakeholders: "Behavioural",
  Collaboration: "Behavioural",
  Teamwork: "Behavioural",
  Team: "Behavioural",
  Communication: "Behavioural",
  Facilitation: "Behavioural",
  Coaching: "Behavioural",
  Motivation: "Behavioural",
  Onboarding: "Behavioural",
  Growth: "Behavioural",
  Storytelling: "Behavioural",
};

/** Which of the seven angles a question covers. */
export function aspectFor(q: PrepQuestion): Aspect {
  return q.aspect ?? CATEGORY_ASPECT[q.category] ?? "Behavioural";
}

/** Count of questions per angle, in the fixed angle order. */
export function aspectCounts(questions: PrepQuestion[]): { aspect: Aspect; count: number }[] {
  const counts = new Map<Aspect, number>(ASPECTS.map((a) => [a, 0]));
  for (const q of questions) {
    const a = aspectFor(q);
    counts.set(a, (counts.get(a) ?? 0) + 1);
  }
  return ASPECTS.map((aspect) => ({ aspect, count: counts.get(aspect) ?? 0 }));
}

// ---- Hiring-manager lens: what the interviewer is really checking ----
// Bank and depth questions carry a hand-written line. Everything else
// (library questions, tailored questions, follow-ups) falls back to a
// category-level line, so every question shows one.

const MANAGER_CHECK_BY_CATEGORY: Record<string, string> = {
  Experience: "Whether you've actually done this yourself, at real scale — or are describing someone else's work.",
  Prioritisation: "Whether you decide with a repeatable frame and numbers, or by gut feel and who shouts loudest.",
  Stakeholders: "Whether you can bring people along on a hard call — or just report what happened afterwards.",
  Metrics: "Whether you pick honest measures and read them straight, or hide behind numbers that always go up.",
  Discovery: "Whether you learn from real users before building, or build on opinions and hope.",
  Judgement: "Whether you own mistakes, learn from them, and change what you do next.",
  Collaboration: "Whether you make the team better — or just protect your own work.",
  "Product sense": "Whether you think from the user's problem to the solution, with a way to measure it.",
  Governance: "Whether you run a rhythm that keeps a program honest, or paperwork nobody reads.",
  Risk: "Whether you see risks early and act on them, or discover them when they hurt.",
  Change: "Whether you can bring people through change — or just announce it.",
  Benefits: "Whether you track the value a program was supposed to deliver, not just the dates.",
  Dependencies: "Whether you map and manage dependencies before they bite.",
  Planning: "Whether your plan is built from real estimates, or from the date someone wanted.",
  Execution: "Whether you finish things properly — or start everything and close nothing.",
  Budget: "Whether you understand the money and can explain it plainly to people who don't.",
  Team: "Whether you lead people, not just tasks — and notice when someone is struggling.",
  Closeout: "Whether you land the ending properly: handover, lessons, and a clean close.",
  Analysis: "Whether you decompose a problem to its real driver, or stop at the first plausible answer.",
  SQL: "Whether you can write SQL that is correct and fast — or just SQL that runs.",
  Quality: "Whether you check the data before you trust it.",
  Storytelling: "Whether you can make analysis land with people who don't live in the data.",
  Visualisation: "Whether your charts answer the question, or just look impressive.",
  Concepts: "Whether you actually understand the idea — or just know the term.",
  Modelling: "Whether your model reflects how the business really works, with assumptions you can defend.",
  Data: "Whether you think about where data comes from and whether it can be trusted.",
  Evaluation: "Whether you can judge an investment with honest numbers — or just pick the one you like.",
  Deployment: "Whether you can get a model or a system live safely — and keep it healthy.",
  Communication: "Whether you can make complex work simple for the people who need to act on it.",
  "Problem solving": "Whether you break a hard problem down and work it through — or guess.",
  Technical: "Whether you know the craft deeply enough to do it under pressure — or just know the terms.",
  "System design": "Whether you can design for the real constraints — scale, failure, trade-offs — not just the happy path.",
  Debugging: "Whether you find the real cause with evidence, or fix the symptom and ship it.",
  Testing: "Whether you test the things that actually break — and think about the failure modes.",
  "Code quality": "Whether you write code others can read, change, and trust.",
  Learning: "Whether you learn fast and deliberately when you don't know something.",
  Motivation: "Whether you want this role for a real reason — or just any job.",
  Onboarding: "Whether you listen and learn first, or charge in changing things on day one.",
  Fundamentals: "Whether your grounding in the basics is solid enough to build on.",
  Growth: "Whether you grow deliberately — or just accumulate years.",
  Ownership: "Whether you take responsibility without being asked.",
  Leadership: "Whether you can set direction when the goal is unclear — and bring people with you.",
  Scenario: "Whether you can work through a real situation — or only answer textbook questions.",
  Focus: "Whether you have a real example for this, with a measurable outcome.",
  "Test automation": "Whether your automation earns trust — fast, stable, and owned — or just adds noise.",
  "Test strategy": "Whether you test by risk and value, or try to test everything and finish nothing.",
  "C# language": "Whether you know the language deeply — or just write code that compiles.",
  "ASP.NET Core": "Whether you understand the framework's pipeline and lifetimes — or copy config and hope.",
  "Entity Framework": "Whether you understand what your ORM actually does to the database.",
  "SQL & databases": "Whether you can make data fast and correct at real scale.",
  "Web APIs": "Whether you design APIs other teams can live with.",
  "Design patterns": "Whether you pick the right pattern for the problem — or force your favourite one.",
  "CI/CD": "Whether your pipeline catches problems early — or just moves code faster.",
  "Java / Spring": "Whether you understand the JVM and Spring — or just annotate and hope.",
  Python: "Whether you know Python's trade-offs — memory, concurrency, and the right tool for the job.",
  React: "Whether you understand how React actually renders — or just copy patterns.",
  "Data modelling": "Whether you model for the questions the business will ask.",
  "Data engineering": "Whether your pipelines fail loudly and recover cleanly.",
  "Containers & cloud": "Whether you understand the pieces and their failure modes.",
  Monitoring: "Whether you alert on what users actually feel.",
  "Incidents": "Whether you stay calm, stabilise first, and learn afterwards.",
  "Impediments": "Whether you remove blockers the same day, or log them and wait.",
  "Exploration": "Whether you can test and learn without a spec.",
  "Process": "Whether you model the real process with the people who live it.",
  "Requirements": "Whether you write requirements that are actually testable.",
  "Facilitation": "Whether you run a meeting that ends in a real decision.",
  "Flow": "Whether you can see and fix how work actually flows.",
};

/** The hiring-manager line for a question: hand-written when present,
    otherwise the category-level line. Never empty. */
export function managerCheckFor(q: PrepQuestion): string {
  if (q.managerCheck?.trim()) return q.managerCheck;
  return (
    MANAGER_CHECK_BY_CATEGORY[q.category] ??
    "Whether you can back this up with a real example and a measurable result."
  );
}

// ---- Angle templates: fill any angle the banks left empty ----
// Generated only when a plan is short on an angle — never a substitute for
// the curated banks. Domain-aware where it matters (the real-time template
// names the stack when one was detected).

function angleTemplate(aspect: Aspect, role: string, domainLabel: string | null): PrepQuestion {
  switch (aspect) {
    case "Technical":
      return {
        id: "ang-technical",
        text: `What are the core technical skills of a ${role}, and which one is your strongest — prove it with a real example.`,
        category: "Fundamentals",
        aspect,
        whatToShow: "Real technical depth in the role's own craft, with proof.",
        managerCheck: "Can you name the craft and prove you have it — or is it all generalities?",
        keywords: ["technical", "skill", "example", "tool", "depth", "experience"],
      };
    case "Experience":
      return {
        id: "ang-experience",
        text: `Tell me about the hardest problem you have solved as a ${role} — what made it hard, and what did you do?`,
        category: "Experience",
        aspect,
        whatToShow: "A real hard problem, your part, and the result.",
        managerCheck: "Have you actually done hard things — or only easy ones?",
        keywords: ["hardest", "problem", "solved", "challenge", "result", "learned"],
      };
    case "Design":
      return {
        id: "ang-design",
        text: `Walk me through how you would design the approach for a brand-new ${role} initiative from scratch — what do you decide first, and why?`,
        category: "Design",
        aspect,
        whatToShow: "Structured thinking: requirements, options, trade-offs.",
        managerCheck: "Can you think before you act — or do you jump straight to doing?",
        keywords: ["design", "approach", "requirements", "trade-off", "plan", "structure"],
      };
    case "Real-time":
      return {
        id: "ang-realtime",
        text: domainLabel
          ? `Your ${domainLabel} system breaks in production the day before a big deadline. Walk me through your first hour: what do you check, what do you fix first, and who do you tell?`
          : `Something breaks on your watch the day before a big deadline. Walk me through your first hour: what do you check, what do you fix first, and who do you tell?`,
        category: "Incidents",
        aspect,
        whatToShow: "Calm triage, evidence, communication — in that order.",
        managerCheck: "Do you stay calm, find the cause, and communicate — or panic and guess?",
        keywords: ["incident", "first", "check", "fix", "communicate", "triage"],
      };
    case "Scenario":
      return {
        id: "ang-scenario",
        text: `Here's the situation: you inherit a ${role} area where the last person left no documentation, the team is behind schedule, and the stakeholders have lost patience. What do you do in your first two weeks?`,
        category: "Scenario",
        aspect,
        whatToShow: "Listening, mapping, quick wins — in a sensible order.",
        managerCheck: "Can you work through a messy real situation — or only answer textbook questions?",
        keywords: ["listen", "map", "quick win", "stakeholders", "plan", "first"],
      };
    case "Situational":
      return {
        id: "ang-situational",
        text: "A senior stakeholder demands a date you know is impossible. What do you do?",
        category: "Judgement",
        aspect,
        whatToShow: "Honesty, evidence, and an alternative — not a yes and not a fight.",
        managerCheck: "Will you say the hard true thing with evidence — or just agree and miss?",
        keywords: ["stakeholder", "date", "evidence", "alternative", "honest", "negotiate"],
      };
    case "Behavioural":
      return {
        id: "ang-behavioural",
        text: "Tell me about a time you disagreed with a teammate on how to do something. How did you handle it, and what happened?",
        category: "Teamwork",
        aspect,
        whatToShow: "Disagreement handled with facts and respect — and a resolution.",
        managerCheck: "Can you disagree well — or do you avoid it, or escalate it?",
        keywords: ["disagree", "teammate", "discuss", "resolve", "team", "respect"],
      };
  }
}

/**
 * NO ANGLE EMPTY: every plan gets at least one question from each of the
 * seven angles. Missing angles are filled from the templates above — the
 * curated banks cover them in practice, so this is a safety net (and the
 * only source for the generic fallback archetype).
 */
export function ensureAllAngles(
  questions: PrepQuestion[],
  role: string,
  domainLabel: string | null,
): PrepQuestion[] {
  const seen = new Set(questions.map((q) => q.text.trim().toLowerCase()));
  const present = new Set(questions.map((q) => aspectFor(q)));
  const out = [...questions];
  for (const aspect of ASPECTS) {
    if (present.has(aspect)) continue;
    const t = angleTemplate(aspect, role, domainLabel);
    if (!seen.has(t.text.trim().toLowerCase())) {
      out.push(t);
      seen.add(t.text.trim().toLowerCase());
    }
  }
  return out;
}

function topicKeywords(topic: string): string[] {
  const words = topic
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2)
    .slice(0, 4);
  return [...words, "example", "result", "team"];
}

export function buildTailoredQuestions(input: PlanInput, archetypeName: string): PrepQuestion[] {
  const role = input.role.trim();
  const company = input.company.trim();
  const tier = levelTier(input.level);
  const tailored: PrepQuestion[] = [];

  // Company: scenario questions that name the employer.
  if (company) {
    tailored.push({
      id: "t-company-1",
      text: `Why do you want this ${role} role at ${company} — and what would you bring to it in your first 90 days?`,
      category: "Motivation",
      whatToShow: "Genuine interest in this company specifically, plus a concrete first-90-days plan.",
      keywords: ["company", "role", "90 days", "bring", "impact", "team"],
      tailoredFrom: `Company: ${company}`,
    });
    tailored.push({
      id: "t-company-2",
      text: `How would you approach ${role} work at ${company} — what would you learn first, and what would you change first?`,
      category: "Scenario",
      whatToShow: "Listening before changing, and a sensible order of operations for a new joiner.",
      keywords: ["learn", "first", "change", "stakeholders", "listen", "plan"],
      tailoredFrom: `Company: ${company}`,
    });
  }

  // Focus: up to 3 questions drawn from the focus topics the user listed.
  const topics = (input.focus || "")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i];
    tailored.push({
      id: `t-focus-${i + 1}`,
      text: `Tell me about a time you handled ${topic} — what was the situation, what did you do, and what was the result?`,
      category: "Focus",
      whatToShow: `A real example of ${topic}, with a measurable outcome.`,
      keywords: topicKeywords(topic),
      tailoredFrom: `Focus: ${topic}`,
    });
  }

  // Level: difficulty and depth shift with seniority.
  if (tier === "junior") {
    tailored.push({
      id: "t-level-1",
      text: `What are the fundamentals of ${archetypeName.toLowerCase()} work that you would lean on in your first month — and how are you learning them?`,
      category: "Fundamentals",
      whatToShow: "Honest grounding in the basics plus a real learning plan.",
      keywords: ["fundamentals", "learn", "basics", "practice", "mentor", "example"],
      tailoredFrom: `Level: ${input.level}`,
    });
  } else if (tier === "senior") {
    tailored.push({
      id: "t-level-1",
      text: `Tell me about a time you had to make a hard trade-off between speed, quality, and scale — how did you decide, and who did you bring along?`,
      category: "Leadership",
      whatToShow: "Trade-off thinking at scale, plus stakeholder management on a hard call.",
      keywords: ["trade-off", "scale", "stakeholder", "decided", "quality", "speed"],
      tailoredFrom: `Level: ${input.level}`,
    });
    tailored.push({
      id: "t-level-2",
      text: `How do you set direction for a team when the goal is unclear — and how do you know you are on the right track?`,
      category: "Leadership",
      whatToShow: "Ambiguity tolerance, direction-setting, and honest measures of progress.",
      keywords: ["direction", "unclear", "team", "measure", "goals", "align"],
      tailoredFrom: `Level: ${input.level}`,
    });
  } else {
    tailored.push({
      id: "t-level-1",
      text: `Tell me about a time you took ownership of something beyond your job description — what did you do, and what changed?`,
      category: "Ownership",
      whatToShow: "Initiative and ownership without being asked.",
      keywords: ["ownership", "initiative", "took", "result", "team", "improved"],
      tailoredFrom: `Level: ${input.level}`,
    });
  }

  // Background: one question that draws on the experience the user described.
  if (input.background.trim()) {
    tailored.push({
      id: "t-background-1",
      text: `Walk me through a project from your background that best proves you can do this ${role} role — what was your part, and what was the measurable result?`,
      category: "Experience",
      whatToShow: "The strongest proof story from your own background, tied to this role.",
      keywords: ["project", "background", "experience", "result", "role", "delivered"],
      tailoredFrom: "Your background",
    });
  }

  return tailored;
}

/**
 * Display title for a role: the level + role, but never doubled — if the
 * role the user typed already starts with the level ("Senior .NET
 * Developer" + level "Senior"), the role alone is the title.
 */
export function displayRole(input: PlanInput): string {
  const role = input.role.trim();
  const level = input.level.trim();
  if (!level) return role;
  const firstWord = role.split(/\s+/)[0]?.toLowerCase() ?? "";
  if (firstWord === level.toLowerCase()) return role;
  return `${level} ${role}`;
}

export function generatePlan(input: PlanInput): Plan {
  const matched = matchArchetype(input.role);
  const a = matched ?? genericArchetype(input);
  const tier = levelTier(input.level);
  const domain = detectDomain(input.role, input.focus);
  const focus = (input.focus || "").trim();
  const headline =
    `One-day prep plan for ${displayRole(input)}${input.company ? ` — ${input.company}` : ""}` +
    (matched ? "" : " (general plan — role not in the library yet)");

  // Question assembly — every plan must cover all seven angles:
  // - A matching stack bank supplies the technical depth, real-time problems,
  //   scenarios, situational judgement and design for that stack (all of it),
  //   plus a small archetype slice for experience and behavioural angles.
  // - A matched archetype with no stack bank gets its 10 questions plus its
  //   domain-depth bank (2 depth, 1 real-time, 1 scenario, 1 situational).
  // - An unmatched role gets the generic 10.
  // Then tailored questions are added, and ensureAllAngles fills any angle
  // still missing from templates — so no plan ever has an empty angle.
  let base: PrepQuestion[];
  if (domain) {
    const domainQs = buildDomainQuestions(domain, tier);
    const archSlice = pickByAspect(a.questions, {
      Experience: 2,
      Design: 1,
      Situational: 1,
      Behavioural: 2,
    });
    base = [...domainQs, ...archSlice];
  } else if (matched) {
    base = [...a.questions, ...(DEPTH_BANK[a.name] ?? [])];
  } else {
    base = [...a.questions];
  }
  const questions = ensureAllAngles(
    dedupeQuestions([...base, ...buildTailoredQuestions(input, a.name)]),
    input.role.trim(),
    domain?.label ?? null,
  );
  return {
    id: `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    input,
    archetype: a.name,
    domain: domain?.label ?? null,
    headline,
    timeline: buildTimeline(a, input, questions.length),
    dayInLife: a.dayInLife,
    pillars: a.pillars,
    concepts: a.concepts,
    // A matched stack bank supplies the real tools of that stack; otherwise
    // the archetype's own tools (or the generic focus-word list).
    tools: domain?.tools ?? a.tools,
    habits: a.habits,
    pitfalls: a.pitfalls,
    questions,
    drills: a.drills,
    cheatSheet: a.cheatSheet,
    first30: buildFirst30(a, input),
  };
}

/** Remove duplicate questions (same text), keeping the first occurrence. */
function dedupeQuestions(questions: PrepQuestion[]): PrepQuestion[] {
  const seen = new Set<string>();
  return questions.filter((q) => {
    const key = q.text.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Pick up to N questions per angle from a list, in original order — used to
 * take a small archetype slice (experience, design, situational, behavioural)
 * alongside a full domain bank.
 */
function pickByAspect(
  questions: PrepQuestion[],
  quotas: Partial<Record<Aspect, number>>,
): PrepQuestion[] {
  const remaining = new Map(Object.entries(quotas)) as Map<Aspect, number>;
  const out: PrepQuestion[] = [];
  for (const q of questions) {
    const aspect = aspectFor(q);
    const left = remaining.get(aspect) ?? 0;
    if (left > 0) {
      out.push(q);
      remaining.set(aspect, left - 1);
    }
  }
  return out;
}

// ---- Answer scoring: keyword / coverage rubric, 0–100 ----

const STRUCTURE_MARKERS = [
  "situation", "task", "action", "result", "first", "then", "finally",
  "because", "so i", "we decided", "outcome", "impact", "after that",
  "initially", "in the end", "step",
  // Diagnostic structure: how engineers actually narrate debugging.
  "root cause", "diagnos", "reproduc", "verif", "prevent", "after",
];
const METRIC_WORDS = [
  "increased", "decreased", "reduced", "grew", "cut", "saved", "improved",
  "faster", "revenue", "cost", "conversion", "retention", "users", "customers",
  // Outcome language engineers actually use for performance work.
  "dropped", "latency", "throughput", "fell",
];
const HAS_NUMBER = /(\d+\s?%|\$\s?\d|\d+\s?(x|times|days|weeks|months|people|users|customers)|\d{2,})/i;

// Outcome/comparison language a correct technical answer uses instead of
// a number: what something makes faster/slower, what it avoids, the cost.
const EVIDENCE_WORDS = [
  "faster", "slower", "avoids", "avoid", "prevents", "prevent", "reduces",
  "reduce", "improves", "instead", "rather than", "trade-off", "tradeoff",
  "when to", "costs", "cheaper", "scales", "bottleneck", "deadlock",
  "compared", "versus", "vs",
];

export function scoreAnswer(
  answer: string,
  question: PrepQuestion,
  archetypeName: string,
): AnswerScore {
  const text = answer.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = ` ${text.toLowerCase()} `;

  // Technical questions are judged as explanations, not stories: no STAR
  // structure and no number are required — correctness, completeness and
  // a concrete outcome or comparison are what count.
  const technical = aspectFor(question) === "Technical";

  // Structure (0–25): STAR-ish markers + length that allows structure.
  const structHits = STRUCTURE_MARKERS.filter((m) => lower.includes(m)).length;
  let structure = Math.min(25, structHits * 5);
  if (wordCount >= 80) structure = Math.min(25, structure + 5);

  // Specifics (0–25): concrete detail — enough words, named things.
  let specifics = 0;
  if (wordCount >= 40) specifics = 10;
  if (wordCount >= 80) specifics = 18;
  if (wordCount >= 120) specifics = 25;
  if (wordCount < 20) specifics = 0;

  // Metrics (0–25): numbers and outcome language. For technical answers
  // the "evidence" may be a comparison or an outcome instead of a number.
  let metrics = 0;
  const hasEvidence =
    HAS_NUMBER.test(text) ||
    (technical &&
      EVIDENCE_WORDS.some((w) => lower.includes(w)));
  if (hasEvidence) metrics += 15;
  const metricHits = METRIC_WORDS.filter((m) => lower.includes(m)).length;
  metrics += Math.min(10, metricHits * 3);

  // Role language (0–25): question keywords + archetype signal words.
  // Five distinct technical terms is full marks — questions with long
  // keyword lists shouldn't punish an answer that already uses five.
  const kwHits = question.keywords.filter((k) => lower.includes(k.toLowerCase())).length;
  const kwDenominator = Math.min(question.keywords.length, 5);
  let language = Math.min(25, Math.round((kwHits / kwDenominator) * 25));
  if (wordCount < 15) language = Math.min(language, 8);

  const score = Math.max(0, Math.min(100, structure + specifics + metrics + language));

  const strengths: string[] = [];
  const gaps: string[] = [];
  if (structure >= 18) strengths.push("Clear structure — easy to follow.");
  else if (technical)
    gaps.push("Structure it as: what it is → how it works → when to use it (and when not to).");
  else gaps.push("Add structure: walk through Situation → Task → Action → Result.");
  if (specifics >= 18) strengths.push("Good detail — a real example, not generalities.");
  else if (wordCount < 40) gaps.push("Too short to be convincing — add a concrete example with context.");
  else gaps.push("Add more concrete detail — who, where, what exactly happened.");
  if (metrics >= 15)
    strengths.push(
      technical
        ? "You backed it with a number or a concrete outcome / comparison."
        : "You backed it with numbers or a measurable outcome.",
    );
  else if (technical)
    gaps.push("Add one concrete outcome or comparison — what it makes faster/slower, what it avoids, or a number.");
  else gaps.push("No number in the answer — add one outcome: %, time, money, or people.");
  if (language >= 18) strengths.push("Strong role language — sounds like a practitioner.");
  else gaps.push(`Use more of the role's language: ${question.keywords.slice(0, 3).join(", ")}.`);

  const rewrite =
    score >= 85
      ? "Strong answer. Keep it as is — just rehearse it out loud once so it lands in under 2 minutes."
      : technical
        ? `Try this shape: "What it is: [one line]. How it works: [the mechanism — use ${question.keywords.slice(0, 3).join(", ")}]. When to use it: [the case for it]. The trade-off: [what it costs, or when not to use it]." End with one concrete example.`
        : `Try this shape: "Situation: [one line of context]. Task: [what was yours to do]. Action: [the 2–3 steps you took — use ${question.keywords.slice(0, 3).join(", ")}]. Result: [one number — what changed]." Then add the line: "What I would do differently next time is…" — interviewers love that.`;

  return { score, strengths, gaps, rewrite, wordCount };
}

// ---- Learn-and-retry loop: clear sheet + follow-up questions ----
// Correct = score >= 70, needs work = score < 70. The rubric above was
// fixed in v1.5 for technical answers: diagnostic structure markers,
// metric formats engineers actually use (900ms), and five technical
// terms as full marks for role language.

export const PASS_SCORE = 70;

/** Rating label for one area, from its average score and answered count. */
export function areaRatingLabel(avg: number | null, answered: number): string {
  if (answered === 0 || avg === null) return "Not yet practised";
  if (avg >= 80) return "Strong";
  if (avg >= 60) return "Developing";
  return "Needs work";
}

/** Plain-language readiness verdict from the overall readiness percentage. */
export function readinessVerdict(readiness: number): string {
  if (readiness >= 85) return "Ready";
  if (readiness >= 70) return "Nearly ready";
  if (readiness >= 50) return "Getting there";
  return "Not yet ready";
}

/** Find the plan pillar that best matches a question's category, if any. */
function pillarForCategory(plan: Plan, category: string): Plan["pillars"][number] | null {
  const catWords = category.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  let best: Plan["pillars"][number] | null = null;
  let bestHits = 0;
  for (const p of plan.pillars) {
    const name = p.name.toLowerCase();
    const hits = catWords.filter((w) => name.includes(w)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = p;
    }
  }
  return bestHits > 0 ? best : null;
}

/**
 * Build the quick clear sheet for a wrong answer: the concept it missed,
 * the key points a strong answer must hit, and the shape of a good answer.
 * Short enough to read in under a minute. Derived from the question's
 * whatToShow, the score's gaps, and the matching pillar — no new data.
 */
export function buildClearSheet(
  question: PrepQuestion,
  gaps: string[],
  plan: Plan,
): ClearSheet {
  const pillar = pillarForCategory(plan, question.category);
  const concept = pillar
    ? `${question.whatToShow} In this area (${pillar.name}), the expert move is: ${pillar.expert}`
    : question.whatToShow;

  // The gaps already say what to fix, in plain language — turn each into a
  // "must hit" point, and add the role-language point from the keywords.
  const keyPoints = gaps.slice(0, 4).map((g) => g.replace(/\.$/, ""));
  if (keyPoints.length < 5) {
    keyPoints.push(
      `Use the role's language: ${question.keywords.slice(0, 3).join(", ")}.`,
    );
  }
  const uniquePoints = [...new Set(keyPoints)].slice(0, 5);

  // Technical questions are explained, not storied: the shape is
  // what-it-is → how-it-works → example → trade-off, not STAR.
  const technical = aspectFor(question) === "Technical";
  const outline = technical
    ? [
        `What it is — one line: the idea in plain words (lean on: ${question.keywords.slice(0, 3).join(", ")}).`,
        "How it works — the mechanism, step by step.",
        "A concrete example — where you used it, or where it goes wrong.",
        "The trade-off — what it costs, and when not to use it.",
      ]
    : [
        "Situation — one line of context: where, when, who was involved.",
        "Task — what was yours to do, in one sentence.",
        `Action — the 2–3 steps you took (lean on: ${question.keywords.slice(0, 3).join(", ")}).`,
        "Result — one number: what changed, by how much, over what time.",
        "Closer — what you would do differently next time.",
      ];

  return { concept, keyPoints: uniquePoints, outline };
}

function gapDrillText(gap: string, question: PrepQuestion): string {
  const g = gap.toLowerCase();
  const technical = aspectFor(question) === "Technical";
  if (g.includes("structure") || g.includes("situation")) {
    return technical
      ? `Same answer, in the technical shape: what it is, how it works, one concrete example, and the trade-off. What do you add, and what do you cut?`
      : `Same example, told in order: retell your last answer in strict STAR order — Situation, Task, Action, Result. What do you add, and what do you cut?`;
  }
  if (g.includes("number") || g.includes("outcome") || g.includes("comparison")) {
    return technical
      ? `Same answer, with the evidence: answer again, but lead with the outcome or comparison — what it makes faster/slower, what it avoids, or a number.`
      : `Same example, with the numbers: answer the question again, but lead with the outcome — what changed, by how much, and over what time?`;
  }
  if (g.includes("concrete detail") || g.includes("too short")) {
    return `Give a second, different example of ${question.category} — name the project, the people involved, and the exact decision you made.`;
  }
  if (g.includes("role's language")) {
    return `Using the words ${question.keywords.slice(0, 3).join(", ")}, describe a time you handled ${question.category} at work.`;
  }
  return technical
    ? `Answer the question again, slower: what it is, how it works, one concrete example, and the trade-off.`
    : `Answer the question again, slower: one concrete example, in STAR order, ending with a number.`;
}

/**
 * Build 1–2 follow-up questions for a sub-70 answer: one drill that targets
 * the biggest gap, and one "sister" question in the same area. Follow-ups
 * are new questions, never repeats — checked against the questions already
 * in the list. Only base/tailored questions spawn follow-ups (follow-ups
 * themselves do not, so the list cannot grow without bound).
 */
export function buildFollowUps(
  question: PrepQuestion,
  score: AnswerScore,
  plan: Plan,
  existing: PrepQuestion[],
): PrepQuestion[] {
  if (question.followUpFor) return [];
  const seen = new Set(existing.map((q) => q.text.trim().toLowerCase()));
  const out: PrepQuestion[] = [];
  const firstGap = score.gaps[0] ?? "";

  const drill: PrepQuestion = {
    id: `f-${question.id}-1`,
    text: gapDrillText(firstGap, question),
    category: question.category,
    whatToShow: `Fix the gap: ${firstGap.replace(/\.$/, "")}.`,
    keywords: question.keywords,
    followUpFor: question.id,
  };
  if (!seen.has(drill.text.trim().toLowerCase())) {
    out.push(drill);
    seen.add(drill.text.trim().toLowerCase());
  }

  // Sister question in the same area: first try an unused bank question in
  // the same category (so follow-ups stay technical and on-stack), then the
  // matching pillar's "talk" prompt, then a generic second-example prompt.
  const bankSister = unusedBankQuestion(question, plan, existing);
  if (bankSister && !seen.has(bankSister.text.trim().toLowerCase())) {
    out.push(bankSister);
    return out;
  }
  const pillar = pillarForCategory(plan, question.category);
  const sisterText = pillar
    ? pillar.talk
    : `Tell me about another situation that tested your ${question.category} — what did you do differently this time?`;
  const sister: PrepQuestion = {
    id: `f-${question.id}-2`,
    text: sisterText,
    category: question.category,
    whatToShow: `A second example of ${question.category}, with a measurable outcome.`,
    keywords: question.keywords,
    followUpFor: question.id,
  };
  if (!seen.has(sister.text.trim().toLowerCase())) {
    out.push(sister);
  }

  return out;
}

/**
 * For a question in a domain bank, find an unused bank question in the same
 * category to use as the follow-up "sister" — so follow-ups stay technical
 * and on-stack instead of falling back to a generic pillar prompt.
 */
function unusedBankQuestion(
  question: PrepQuestion,
  plan: Plan,
  existing: PrepQuestion[],
): PrepQuestion | null {
  const bank: DomainBank | null =
    bankByLabel(plan.domain) ?? detectDomain(plan.input.role, plan.input.focus);
  if (!bank) return null;
  const seen = new Set(existing.map((q) => q.text.trim().toLowerCase()));
  const tier = levelTier(plan.input.level);
  for (const bq of buildDomainQuestions(bank, tier)) {
    if (
      bq.category === question.category &&
      bq.id !== question.id &&
      !seen.has(bq.text.trim().toLowerCase())
    ) {
      return { ...bq, id: `f-${question.id}-2`, followUpFor: question.id };
    }
  }
  return null;
}

// ---- Daily drill: deterministic per date, tuned to the latest plan ----

/**
 * Local calendar day-of-year (Jan 1 = 1). Computed from the local
 * year/month/day via Date.UTC so DST transitions cannot shift it:
 * dividing local elapsed milliseconds by 86400000 under-counts by one
 * in the first hour after spring-forward (e.g. Mar 9 00:30 in Toronto
 * read as day 67, same as Mar 8), repeating yesterday's drill.
 */
export function dayOfYear(d: Date): number {
  const start = Date.UTC(d.getFullYear(), 0, 0);
  const day = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((day - start) / 86400000);
}

/**
 * Local YYYY-MM-DD for a date. `toISOString().slice(0, 10)` is the UTC
 * date, which flips to tomorrow in the evening in western timezones
 * (19:00 EST) while the drill itself is still today's.
 */
export function localDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function buildDailyDrill(latestPlan: Plan | null, today = new Date()): DailyDrill {
  const date = localDateKey(today);
  const doy = dayOfYear(today);
  if (!latestPlan) {
    const genericTips = [
      "Every interview answer should follow Situation → Task → Action → Result, with one number.",
      "Prepare 2–3 questions to ask the interviewer — it is half the interview.",
      "Rehearse your best story out loud once today. Written answers feel different spoken.",
    ];
    const genericQs = [
      "Tell me about yourself — in 90 seconds, ending on why this role.",
      "Tell me about a challenge you overcame at work.",
      "Why this role, why this company, why now?",
    ];
    return {
      date,
      planRole: "General",
      question: genericQs[doy % genericQs.length],
      category: "Warm-up",
      tip: genericTips[doy % genericTips.length],
      tipKind: "Expert habit",
    };
  }
  const qs: PrepQuestion[] = latestPlan.questions;
  const q = qs[doy % qs.length];
  const tips = [
    ...latestPlan.habits.map((h) => ({ text: h, kind: "Expert habit" })),
    ...latestPlan.pitfalls.map((p) => ({ text: `Avoid this: ${p}`, kind: "Pitfall to avoid" })),
  ];
  const tip = tips[(doy * 7) % tips.length];
  return {
    date,
    planRole: latestPlan.input.role,
    question: q.text,
    category: q.category,
    tip: tip.text,
    tipKind: tip.kind,
  };
}
