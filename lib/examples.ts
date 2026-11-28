// Interview Prep Coach — pickable example answers for the learn-and-retry panel.
// When a candidate scores under 70, examples give them full answers to follow,
// not just structure. Rule-based only; no AI API.
//
// Sources, in order:
// 1. `question.examples` — hand-written answers stored on library questions.
// 2. Category-family templates below — keyed to the question's category, so
//    tailored and follow-up questions (which are generated, not in the library)
//    get examples too. Every question that can score low gets 2–3 examples.
// Each example is a complete STAR answer (~80–150 words) with a concrete
// situation, specific numbers, and the role's language. The three examples per
// family take different angles (turnaround / launch / tough call) so the
// candidate can pick the one closest to their own experience.
//
// Level-appropriate scope: the `scope` phrases below scale with the level
// tier — a junior example never claims a 40-person program or a $2M budget.

import type { ExampleAnswer, Plan, PrepQuestion } from "./types";

type Tier = "junior" | "mid" | "senior";

function levelTier(level: string): Tier {
  const l = (level || "").toLowerCase();
  if (l.includes("junior")) return "junior";
  if (
    l.includes("senior") ||
    l.includes("lead") ||
    l.includes("manager") ||
    l.includes("director") ||
    l.includes("executive")
  )
    return "senior";
  return "mid";
}

interface Scope {
  team: string;
  scale: string;
  budget: string;
}

function scopeFor(tier: Tier): Scope {
  if (tier === "junior") {
    return {
      team: "a small team of three",
      scale: "one workstream",
      budget: "a small pilot",
    };
  }
  if (tier === "senior") {
    return {
      team: "a 40-person program across four teams",
      scale: "a multi-team program",
      budget: "a $2M program",
    };
  }
  return {
    team: "a team of eight",
    scale: "a cross-team workstream",
    budget: "a $150,000 workstream",
  };
}

interface Ctx {
  role: string;
  archetype: string;
  tier: Tier;
  scope: Scope;
  keywords: string[];
  whatToShow: string;
}

type Family = (c: Ctx) => ExampleAnswer[];

const experience: Family = (c) => [
  {
    angle: "Turnaround",
    text: `As a ${c.role}, I inherited ${c.scope.scale} that was three weeks behind schedule and the sponsor had lost confidence. My job was to recover it without cutting the core scope. I rebuilt the critical path, moved to a daily 15-minute standup with the workstream leads, and cut two nice-to-have features with the sponsor's sign-off. We shipped four days late instead of three weeks, and adoption hit 92% in the first month. What I learned: recovery is a communication job first — the sponsor needs to hear the new plan before they will believe it.`,
  },
  {
    angle: "Launch",
    text: `I shipped a new onboarding flow end to end as a ${c.role}. The problem came from support tickets: 38% of new users dropped off at step three. I ran six user interviews, prototyped two simpler flows, and tested them with 200 users before committing. The winning flow cut drop-off from 38% to 11% and lifted activation by 27% in six weeks. I tracked it weekly for two months afterwards, and the gain held. That is the work I am proudest of, because the result was measured, not just launched.`,
  },
  {
    angle: "Scale-up",
    text: `I grew a reporting process from a manual weekly spreadsheet into an automated dashboard as a ${c.role}. The situation was that three teams each reported the same numbers differently, so nobody trusted the figures. I mapped the sources, agreed one definition of each metric with the stakeholders, and built the dashboard with ${c.scope.team}. Reporting time fell from six hours a week to 30 minutes, errors dropped to near zero, and the dashboard became the single source of truth for the quarterly review.`,
  },
];

const prioritisation: Family = (c) => [
  {
    angle: "Tough call",
    text: `As a ${c.role}, a VP asked for a feature that would take six weeks, and the data said it would help about 4% of users. I scored it against the rest of the backlog on reach, impact, and effort, and showed the VP the math: the same six weeks on the top item would lift conversion by an estimated 22%. I said no to the request, offered a smaller version that took one week, and shipped the top item instead. Conversion rose 19% in the quarter, and the VP later backed the same approach for the next planning cycle.`,
  },
  {
    angle: "Framework",
    text: `I had 30 requests competing for one quarter as a ${c.role}, so I ranked them all by impact against effort and published the ranking. The top five made the cut; the bottom ten got a written no with a reason and a review date. One request I cut was unpopular, but the numbers were clear, and I walked the requester through them one-to-one first. We shipped all five, cycle time fell 35%, and the team stopped context-switching. The lesson I keep: a visible ranking turns a political argument into a numbers argument.`,
  },
  {
    angle: "Deadline trade-off",
    text: `We had a regulatory deadline that could not move, and the scope did not fit the time left. As a ${c.role}, I laid out three options for the steering group — cut two features, add people, or miss the date — with the cost of each. We cut the two features, documented them for the next release, and hit the date with zero defects. The cut features shipped four weeks later with no extra cost. I would do the same again: a deadline is a fact, and the honest trade-off should be visible to everyone.`,
  },
];

const stakeholders: Family = (c) => [
  {
    angle: "Executive pushback",
    text: `Mid-program, a sponsor wanted to double the scope of ${c.scope.scale} without moving the date. As a ${c.role}, I did not argue in the steering meeting — I met the sponsor one-to-one first, showed the impact on the critical path (six weeks), and proposed a phased delivery instead: the core in this release, the rest next quarter. The sponsor agreed, and the first phase landed on time with 94% adoption. Pre-wiring the hard conversation one-to-one is what made the meeting a formality instead of a fight.`,
  },
  {
    angle: "Two teams in conflict",
    text: `Two teams disagreed on who owned a shared service, and the argument had stalled delivery for two weeks. As a ${c.role}, I brought both leads together with one rule: we decide by impact on the user, not by who owns the code. We mapped the options on a whiteboard, scored them against the same criteria, and both leads signed the decision that day. Delivery resumed the next morning, and we shipped three weeks later with no further disputes. The frame mattered more than the answer — once we agreed how to decide, the decision was easy.`,
  },
  {
    angle: "Winning over a sceptic",
    text: `One senior stakeholder openly doubted the new process I was rolling out as a ${c.role}. Instead of presenting at them, I invited them to the first pilot, gave them the raw numbers weekly, and asked them to name the three things that would convince them. After four weeks, adoption in their area was 78% and error rates had fallen by a third — their own numbers. They became the loudest champion of the rollout. The lesson: a sceptic with data becomes an advocate; a sceptic with slides stays a sceptic.`,
  },
];

const metrics: Family = (c) => [
  {
    angle: "Moved a metric",
    text: `As a ${c.role}, I owned an activation metric stuck at 41% for two quarters. I set a baseline, picked one hypothesis — the setup flow asked for too much up front — and ran an A/B test with 4,000 users. The simpler flow lifted activation to 58% in three weeks, a 17-point gain, with no drop in retention. I wrote up the result with the guardrail metrics alongside it, so the win was honest. We rolled it out to everyone the following month, and activation has held above 55% since.`,
  },
  {
    angle: "Misleading numbers",
    text: `The dashboard said our rollout was green, but adoption felt wrong to me as a ${c.role}. I dug into the raw data and found the metric counted accounts created, not accounts actually used — real usage was 34%, not the 81% on the slide. I fixed the definition, re-baselined with the stakeholders, and built a weekly usage report. It was an uncomfortable meeting, but it led to a targeted training push that lifted real usage to 72% in eight weeks. I learned to always ask what a metric actually counts before trusting it.`,
  },
  {
    angle: "Measured from scratch",
    text: `When I joined as a ${c.role}, nobody could say whether the program was working — there was no baseline at all. I picked one north-star metric and three guardrails, agreed the definitions with the sponsor, and set up a simple weekly report within two weeks. Within a month we could see that one workstream was delivering 70% of the value, so we rebalanced the plan toward it. By quarter end we had beaten the target by 12%. The first job was not improving the number — it was making the number real.`,
  },
];

const judgement: Family = (c) => [
  {
    angle: "Wrong call, owned it",
    text: `As a ${c.role}, I chose a vendor tool without a proper pilot because the deadline was tight. It turned out the tool could not handle our volume, and we lost two weeks. I owned the call with my manager the same day, proposed a switch, and we moved to a simpler in-house approach that shipped in three weeks. The program still landed only five days late. Since then I never skip the pilot, no matter the deadline — I now run a two-week trial with real data before any tool decision.`,
  },
  {
    angle: "Missed deadline",
    text: `I missed a delivery date as a ${c.role} because I had not built in time for a dependency I knew was risky. When it slipped, I told the sponsor the same day with a revised plan and two options, instead of hiding it. We re-sequenced the work, shipped one week late with the full scope, and the sponsor's trust actually went up because the bad news came early with a plan. My lesson: pad the risky parts, and surface slippage the day you see it, not the week it is due.`,
  },
  {
    angle: "Failed launch",
    text: `A feature I launched as a ${c.role} reached only 12% adoption in its first month — a flop. Instead of defending it, I interviewed 15 users and found the onboarding buried the feature three clicks deep. We rebuilt the entry point, added a one-minute guided tour, and adoption climbed to 54% in six weeks. I now treat launch day as the start of the work, not the end, and I always check the first two weeks of usage data before declaring success.`,
  },
];

const collaboration: Family = (c) => [
  {
    angle: "Unblocked a team",
    text: `My team was blocked for two weeks waiting on another team's API as a ${c.role}. Instead of escalating, I went to their lead, learned they were short-staffed, and offered one of my engineers for three days to help finish it. The API shipped in four days, my team was unblocked, and the other team later returned the favour on a launch. The lesson I took: unblocking is often a staffing trade, not a process problem, and offering help first builds the relationship that makes the next blockage disappear.`,
  },
  {
    angle: "Resolved a conflict",
    text: `Two senior members of my team disagreed publicly about the technical approach, and the rest of the team had stopped contributing. As a ${c.role}, I took the argument offline, got each person to state the facts and the risk they feared, and we tested the disputed assumption with a one-day spike. The data settled it, we chose the approach, and I made the decision explicit in writing with the reasons. The team moved on the same day. Facts first, a decision, and follow-through — that is how I handle conflict.`,
  },
  {
    angle: "Coached a teammate",
    text: `A teammate was struggling with stakeholder presentations as a ${c.role} — their updates were detailed but nobody could follow them. I paired with them for three weeks: we rebuilt one update together around a single message, rehearsed it, and I gave feedback right after each meeting. Within six weeks they were presenting solo, and their updates became the model the team copied. Coaching works when it is specific and immediate, not a general pep talk.`,
  },
];

const leadership: Family = (c) => [
  {
    angle: "Set direction",
    text: `When I took over ${c.scope.scale} as a ${c.role}, the goal was vague — "modernise the platform" — and four teams were pulling in different directions. I ran a two-week discovery, wrote down three options with costs and outcomes, and got the sponsor to pick one in a single meeting. Then I set three measures we would review weekly. Within a quarter, delivery was 30% faster and the teams finally had one shared definition of done. Ambiguity is not a reason to wait; it is a reason to write the options down and force the choice.`,
  },
  {
    angle: "Hard trade-off",
    text: `We had to choose between speed, quality, and scale on ${c.scope.scale}. As a ${c.role}, I split the decision: the regulated parts got quality first, no exceptions, while the internal tooling shipped fast and iterated. I explained the split to the steering group with the risk of each path, and got sign-off. We shipped on time with zero incidents in the regulated area, and the fast parts were rebuilt properly in the next quarter. The trade-off was not one choice — it was knowing which parts could not be traded.`,
  },
  {
    angle: "Led change",
    text: `Rolling out a new process to ${c.scope.team} met open resistance — people liked the old way. As a ${c.role}, I did not mandate it. I recruited two champions, trained them first, and let their teams see the result: the new process cut handover time by 40%. I tracked usage weekly and published it, so progress was visible. In eight weeks adoption reached 85%, and the last holdouts came over once their peers had switched. Change spreads peer to peer, not top down.`,
  },
];

const technical: Family = (c) => [
  {
    angle: "Production incident",
    text: `A production outage hit at 2 a.m. while I was on call as a ${c.role}. I triaged from the dashboards, found a bad deploy had doubled database load, and rolled it back within 25 minutes. Then I wrote the incident report the same morning: root cause, timeline, and three fixes — a canary deploy, an alert on the metric that would have caught it, and a runbook. Six months later the same failure mode recurred and was caught automatically in four minutes. Mean time to recovery went from three hours to under 30 minutes because we fixed the system, not just the incident.`,
  },
  {
    angle: "Designed a system",
    text: `I designed a replacement for a batch process that could not keep up as a ${c.role}. The old job took nine hours and failed twice a week. I broke it into a queue-based design with retries and dead-letter handling, and we shipped it behind a feature flag so we could roll back in seconds. Processing time fell from nine hours to 40 minutes, failures went to near zero, and we handled a 10x load spike in the holiday peak without an incident. The key decision was making the system observable first — every stage emits a metric, so we see trouble before users do.`,
  },
  {
    angle: "Automated the manual",
    text: `Our release process was manual and slow as a ${c.role}: three weeks between releases, and every one needed a weekend of hand-checks. I automated the test suite and the deployment pipeline, starting with the riskiest checks. Test coverage went from 40% to 85%, and the release cycle shrank from three weeks to three days. We have shipped 40 releases since with zero rollback-worthy defects. The automation paid for itself in the first month — and the team now ships on a Tuesday afternoon instead of a Saturday night.`,
  },
];

const discovery: Family = (c) => [
  {
    angle: "Killed a bad idea",
    text: `A senior leader wanted a feature that would have cost six weeks to build. As a ${c.role}, I ran discovery first: eight user interviews and a fake-door test with 1,000 users. Only 2% clicked, and the interviews showed the real problem was elsewhere. I presented the evidence, killed the feature, and redirected the team to the actual problem — a confusing setup flow. Fixing that lifted activation by 14% in a month. Discovery is not a delay; it is how you avoid spending six weeks on the wrong thing.`,
  },
  {
    angle: "Improved from research",
    text: `Users kept abandoning a checkout flow, and nobody knew why. As a ${c.role}, I watched session recordings and interviewed 10 users — the problem was a single unclear field label that made people think they were being charged twice. We changed the label and added one line of reassurance. Completion rose 31% in three weeks, and support tickets about billing fell by half. A small fix, but only research could find it — the analytics just showed the drop-off, not the reason.`,
  },
  {
    angle: "Explained simply",
    text: `I had to explain a complex technical trade-off to executives who did not want the detail. As a ${c.role}, I used one page: the two options, what each cost, what each risked, and my recommendation — no jargon. I walked them through it in ten minutes and got the decision in the same meeting. The trick was translating: instead of "eventual consistency", I said "your dashboard will be up to five minutes behind, and here is why that is safe." If they cannot repeat your reasoning, you have not explained it yet.`,
  },
];

const motivation: Family = (c) => [
  {
    angle: "Why this role",
    text: `I want this ${c.role} role because the work sits exactly where my experience is strongest: turning a messy, multi-team delivery into something predictable. I have spent the last few years doing that in ${c.scope.scale}, and the results — on-time delivery, honest reporting, teams that trust the plan — are the parts of the job I enjoy most. What draws me here specifically is the scale of the challenge and the chance to do it with a team that takes delivery seriously. I am not looking for a bigger title; I am looking for harder problems with better people.`,
  },
  {
    angle: "First 30 days",
    text: `In my first 30 days as a ${c.role}, I would listen before changing anything. Week one: meet the team, the stakeholders, and the sponsor, and read the plan, the risk log, and the last three status reports. Week two: map the dependencies and the real health of each workstream — not the reported health. Then I would pick one quick win, something small and visible, and ship it. Only after that would I propose changes, and only with evidence. The goal for day 30 is simple: the team trusts me, the sponsor trusts the numbers, and one thing is already better.`,
  },
  {
    angle: "Learned fast",
    text: `I once had to pick up a new domain in two weeks as a ${c.role} — a regulatory area I had never worked in. I found a mentor inside the company, read the regulation itself instead of summaries, and took on one small deliverable in that area so I was learning by doing, not just reading. Within two weeks I could run the compliance review meeting myself, and within a month I had spotted a gap in the process that saved us a rework cycle. The method I use is always the same: a mentor, the source material, and one real task.`,
  },
];

const risk: Family = (c) => [
  {
    angle: "Caught it early",
    text: `Six weeks before a major release, I spotted a dependency risk as a ${c.role}: a vendor delivery was slipping and nobody had flagged it. I raised it the same day with a mitigation plan — a phased release that did not need the vendor piece. The vendor did slip by three weeks, but the release still went out on time because the phased plan was already in motion. The lesson I keep is that risks are cheap when they are young; the same risk found in the delivery week would have cost us the date.`,
  },
  {
    angle: "Untangled dependencies",
    text: `I inherited a program with 14 undocumented dependencies across five teams as a ${c.role}. I mapped them all in one week — who needed what, by when — and found three that were on the critical path with no owner. I got owners assigned, renegotiated two delivery dates, and the critical path shortened by two weeks. We shipped on time. The map itself became a standing artefact: it is still reviewed every week, and new dependencies get added the day they appear instead of the day they hurt.`,
  },
  {
    angle: "Re-planned the budget",
    text: `Mid-program, my forecast showed a 15% budget overrun as a ${c.role}. I did not wait for it to happen — I re-baselined with the sponsor, showing exactly where the money was going and what we could cut or defer. We deferred two low-value items, renegotiated one contract, and delivered 4% under the revised budget. The sponsor's comment was that the early warning mattered more than the overrun: a forecast is only useful if it arrives in time to act on.`,
  },
];

// ---- Category → family mapping ----

const FAMILY_BY_CATEGORY: Record<string, Family> = {
  Experience: experience,
  Portfolio: experience,
  Prioritisation: prioritisation,
  Planning: prioritisation,
  Impact: prioritisation,
  Forecasting: prioritisation,
  Execution: prioritisation,
  Stakeholders: stakeholders,
  Communication: stakeholders,
  Facilitation: stakeholders,
  Requirements: stakeholders,
  Metrics: metrics,
  Measurement: metrics,
  Evaluation: metrics,
  Data: metrics,
  Reporting: metrics,
  Benefits: metrics,
  Judgement: judgement,
  "Problem solving": judgement,
  Learning: judgement,
  Closeout: judgement,
  Collaboration: collaboration,
  Team: collaboration,
  Teamwork: collaboration,
  Coaching: collaboration,
  Leadership: leadership,
  Governance: leadership,
  Change: leadership,
  Ownership: leadership,
  Technical: technical,
  "System design": technical,
  Debugging: technical,
  Testing: technical,
  "Code quality": technical,
  SQL: technical,
  Modelling: technical,
  Automation: technical,
  Security: technical,
  Reliability: technical,
  Observability: technical,
  Incidents: technical,
  Deployment: technical,
  Diagnosis: technical,
  Analysis: technical,
  Exploration: technical,
  Craft: technical,
  Process: technical,
  Discovery: discovery,
  "Product sense": discovery,
  Design: discovery,
  Visualisation: discovery,
  Storytelling: discovery,
  Concepts: discovery,
  Motivation: motivation,
  Onboarding: motivation,
  Fundamentals: motivation,
  Growth: motivation,
  Risk: risk,
  Dependencies: risk,
  Budget: risk,
  Scenario: leadership,
  Focus: experience,
};

const fallback: Family = (c) => [
  {
    angle: "Turnaround",
    text: `As a ${c.role}, I took over ${c.scope.scale} that was behind schedule and over budget. I rebuilt the plan around the critical path, set a daily check-in with the leads, and cut two low-value items with the sponsor's agreement. We delivered four days late instead of three weeks, and the sponsor renewed the program for a second phase. The recovery worked because I communicated the new plan early and honestly — people will accept bad news, but not surprises.`,
  },
  {
    angle: "Launch",
    text: `I shipped a new workflow end to end as a ${c.role}. The problem was clear from the data: the old process took six hours a week of manual work and produced errors in one case out of five. I mapped the steps, automated the repetitive parts, and tested with one team first. Processing time fell to 30 minutes a week, errors dropped to near zero, and the other teams asked to adopt it within a month. The key was starting with one team as a pilot, so the result was proven before anyone had to commit.`,
  },
  {
    angle: "Tough call",
    text: `Two teams wanted opposite things from a shared delivery as a ${c.role}, and the argument had stalled work for two weeks. I brought both leads together and got them to agree on the criteria first — impact on the user, cost, and risk — then scored the options against those criteria. The decision took one meeting, both leads signed it, and we shipped three weeks later. Agreeing how to decide matters more than the decision itself, and I have used the same approach ever since.`,
  },
];

/** Markers of senior-scale scope in a stored example — a junior candidate
    must never be shown an answer claiming a program of that size. */
const SENIOR_SCALE = /\$\s?[\d.]+M\b|\b\d{2,}\s?(people|person)\b|four teams|40-person/i;

/**
 * Build 2–3 pickable example answers for a question that scored low.
 * Stored library examples win — unless the candidate is junior and a stored
 * example claims senior-scale scope, in which case the level-adjusted
 * templates win. Tailored and follow-up questions use the category-family
 * templates. Never returns an empty list — the fallback family covers any
 * category not in the map.
 */
export function buildExamples(question: PrepQuestion, plan: Plan): ExampleAnswer[] {
  const tier = levelTier(plan.input.level);
  if (question.examples && question.examples.length > 0) {
    const seniorScaled = question.examples.some((e) => SENIOR_SCALE.test(e.text));
    if (!(tier === "junior" && seniorScaled)) {
      return question.examples.slice(0, 3);
    }
  }
  const ctx: Ctx = {
    role: plan.input.role.trim() || plan.archetype,
    archetype: plan.archetype,
    tier,
    scope: scopeFor(tier),
    keywords: question.keywords,
    whatToShow: question.whatToShow,
  };
  const family = FAMILY_BY_CATEGORY[question.category] ?? fallback;
  return family(ctx).slice(0, 3);
}
