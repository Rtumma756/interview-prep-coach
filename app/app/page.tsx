"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ARCHETYPES } from "../../lib/library";
import { buildClearSheet, buildDailyDrill, buildFollowUps, displayRole, generatePlan, PASS_SCORE, areaRatingLabel, aspectCounts, aspectFor, managerCheckFor, readinessVerdict, scoreAnswer } from "../../lib/generate";
import { detectDomain } from "../../lib/domains";
import { buildExamples } from "../../lib/examples";
import type { AnswerScore, ClearSheet, DailyDrill, ExampleAnswer, Plan, PlanInput, PrepQuestion, SavedAnswer } from "../../lib/types";
import LiveVoiceAnswer from "../../components/LiveVoiceAnswer";
import Genie from "../../components/Genie";
import MockInterview from "../../components/MockInterview";
import WeaknessPanel from "../../components/WeaknessPanel";
import JdAnalysis from "../../components/JdAnalysis";
import { MOCK_SESSIONS_KEY, type MockSession } from "../../lib/mock";
import { JD_ANALYSES_KEY, type JdAnalysis as JdAnalysisResult } from "../../lib/jd";
import { buildGenieContext } from "../../lib/genie";
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from "@shared/voice";
import { storageGet, storageSet } from "../../lib/data-env.mjs";
import { asRecordMap, filterJdAnalyses, filterMockSessions, filterPlans } from "../../lib/store-guard.mjs";

const PLANS_KEY = "ipc-plans-v1";
const ANSWERS_KEY = "ipc-answers-v1";
const EXTRAS_KEY = "ipc-extras-v1";
const CHECKS_KEY = "ipc-checks-v1";
const THEME_KEY = "ipc-theme";

const LEVELS = ["Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"];
const TIMINGS = ["Today", "Tomorrow", "In 2–3 days", "Next week"];

const EXTRA_ROLES = [
  "Engineering Manager",
  "Data Engineer",
  "Product Owner",
  "UX Researcher",
  "Customer Success Manager",
  "Operations Manager",
  "Marketing Manager",
  "Sales Manager",
];

const ROLE_SUGGESTIONS = [...ARCHETYPES.map((a) => a.name), ...EXTRA_ROLES];

/** Plan-view sections. Practice lives in its own top-level view now. */
type Section = "sprint" | "pillars" | "drills" | "cheatsheet";
type TopView = "practice" | "plan";

const STEPS: { id: string; label: string; sections: Section[] }[] = [
  { id: "role", label: "Role", sections: [] },
  { id: "practice", label: "Practice", sections: [] },
  { id: "plan", label: "Plan", sections: ["sprint", "pillars", "drills"] },
  { id: "cheatsheet", label: "Cheat sheet", sections: ["cheatsheet"] },
];

function load<T>(key: string, fallback: T): T {
  try {
    const raw = storageGet(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function fmtClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Headline and tools are derived LIVE from the plan's input — never read
 * from the values baked into a saved plan. Plans saved before the round-1
 * fixes carry a stale headline ("Senior Software Engineer") and generic
 * archetype tools, while the saved-plan card and cheat-sheet heading (which
 * already derive from the input) show the right role — that split is
 * exactly what the re-test caught.
 */
function planHeadline(plan: Plan): string {
  return `One-day prep plan for ${displayRole(plan.input)}${plan.input.company ? ` — ${plan.input.company}` : ""}`;
}

/** Stack tools for the plan's detected domain; archetype tools only when no stack matches. */
function planTools(plan: Plan): string[] {
  return detectDomain(plan.input.role, plan.input.focus)?.tools ?? plan.tools;
}

/** Repair a saved plan's baked headline/tools in place (same derivation). */
function refreshPlan(p: Plan): Plan {
  return { ...p, headline: planHeadline(p), tools: planTools(p) };
}

/* ---------- SVG visuals (no animation libraries) ---------- */

function ProgressRing({ value, total, size = 76 }: { value: number; total: number; size?: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = total === 0 ? 0 : Math.max(0, Math.min(1, value / total));
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      role="img"
      aria-label={`${Math.round(pct * 100)} percent of the sprint complete`}
    >
      <circle cx="36" cy="36" r={r} fill="none" stroke="var(--ipc-border)" strokeWidth="7" />
      <circle
        cx="36"
        cy="36"
        r={r}
        fill="none"
        stroke="var(--ipc-accent)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 36 36)"
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
      <text x="36" y="41" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--ipc-text)">
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

function ScoreGauge({ score }: { score: number }) {
  const R = 50;
  const LEN = Math.PI * R;
  const offset = LEN * (1 - score / 100);
  const color =
    score >= 85 ? "#1d4ed8" : score >= 70 ? "#0d9488" : score >= 50 ? "#d97706" : "#dc2626";
  const label =
    score >= 85
      ? "Interview-ready"
      : score >= 70
        ? "Strong"
        : score >= 50
          ? "Getting there"
          : "Needs work";
  return (
    <div className="text-center">
      <svg
        width="150"
        height="88"
        viewBox="0 0 120 70"
        role="img"
        aria-label={`Score ${score} out of 100 — ${label}`}
      >
        <path
          d="M 10 65 A 50 50 0 0 1 110 65"
          fill="none"
          stroke="var(--ipc-border)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 10 65 A 50 50 0 0 1 110 65"
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={LEN}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s ease" }}
        />
        <text x="60" y="60" textAnchor="middle" fontSize="22" fontWeight="800" fill="var(--ipc-text)">
          {score}
        </text>
      </svg>
      <div className="fw-bold" style={{ color }}>
        {label}
      </div>
      <div className="text-muted small">out of 100</div>
    </div>
  );
}

function StepFlow({
  currentStep,
  planOpen,
  onJump,
}: {
  currentStep: string;
  planOpen: boolean;
  onJump: (stepId: string) => void;
}) {
  const order = ["role", "practice", "plan", "cheatsheet"];
  const currentIdx = order.indexOf(currentStep);
  return (
    <div className="d-flex align-items-center gap-2 gap-md-3 flex-wrap" role="list" aria-label="Prep steps">
      {STEPS.map((s, i) => {
        const state = i < currentIdx ? "done" : i === currentIdx ? "current" : "todo";
        const clickable = planOpen && i > 0;
        return (
          <div key={s.id} className="d-flex align-items-center gap-2" role="listitem">
            <button
              type="button"
              className={`step-item d-flex align-items-center gap-2 ${state}`}
              disabled={!clickable}
              onClick={() => onJump(s.id)}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="step-dot">{state === "done" ? "✓" : i + 1}</span>
              <span className="step-label">{s.label}</span>
            </button>
            {i < STEPS.length - 1 && <span className="text-muted d-none d-md-inline">›</span>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Shared step carousel (same pattern as the Exam Prep
   dashboard redesign, cfa-level-i-prep c2b3db4): one thing at a time,
   Previous/Next buttons, clickable dots, touch swipe on mobile,
   arrow keys on desktop. Arrow keys are ignored while typing in a
   field, so they never fight the answer box. ---------- */

function StepCarousel({
  label,
  total,
  index,
  onChange,
  title,
  children,
}: {
  label: string;
  total: number;
  index: number;
  onChange: (i: number) => void;
  title: string;
  children: React.ReactNode;
}) {
  const touchXRef = useRef<number | null>(null);
  const next = () => onChange(Math.min(index + 1, total - 1));
  const prev = () => onChange(Math.max(index - 1, 0));
  function onTouchStart(e: React.TouchEvent) {
    touchXRef.current = e.touches[0].clientX;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchXRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchXRef.current;
    touchXRef.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) next();
    else prev();
  }
  // Pointer drag (mouse / trackpad / pen): a drag across a card advances
  // the carousel instead of selecting its text. Touch is excluded here —
  // touch swipes are already handled by onTouchStart/onTouchEnd above,
  // and handling both would advance two steps per swipe. Drags that start
  // on a form control, button or link are left alone so taps, typing and
  // the mic/score controls keep working; a drag that ends on a control
  // has its click suppressed so a swipe across a button never also clicks it.
  const dragRef = useRef({ x: 0, y: 0, active: false, moved: false });
  const suppressClickRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (e.button !== 0) return;
    const t = e.target as HTMLElement | null;
    if (t && t.closest("input, textarea, select, button, a")) return;
    dragRef.current = { x: e.clientX, y: e.clientY, active: true, moved: false };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is best-effort (e.g. synthetic events in tests).
    }
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      d.moved = true;
      // Clear any selection the drag started, so no text stays highlighted.
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) sel.removeAllRanges();
    }
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.x;
    dragRef.current = { x: 0, y: 0, active: false, moved: false };
    setDragging(false);
    if (d.moved && Math.abs(dx) >= 50) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 350);
      if (dx < 0) next();
      else prev();
    }
  }
  function onPointerCancel() {
    dragRef.current = { x: 0, y: 0, active: false, moved: false };
    setDragging(false);
  }
  function onClickCapture(e: React.MouseEvent) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }
  function onKeyDown(e: React.KeyboardEvent) {
    const t = e.target as HTMLElement | null;
    if (
      t &&
      (t.tagName === "TEXTAREA" ||
        t.tagName === "INPUT" ||
        t.tagName === "SELECT" ||
        t.isContentEditable)
    )
      return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
  }
  return (
    // Key handler lives on the outer wrapper so arrow keys work from the
    // nav buttons and dots too (they sit outside the swipe area). The
    // guard still ignores arrows while typing in a field.
    <div onKeyDown={onKeyDown} tabIndex={0} className="ipc-carousel-wrap">
      <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap mb-2">
        <h2 className="h5 mb-0" data-testid="carousel-title">
          {title}
        </h2>
        <span className="small text-muted">
          {index >= total - 1
            ? "Last step \u2014 drag or swipe back, or use Previous"
            : index === 0
              ? "Drag, swipe, or use Next \u2192"
              : "Drag or swipe either way, or use Previous / Next"}
        </span>
      </div>
      <div
        className={`ipc-carousel${dragging ? " ipc-dragging" : ""}`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClickCapture={onClickCapture}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${label} \u2014 step ${index + 1} of ${total}`}
      >
        {children}
      </div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2 no-print">
        <button
          type="button"
          className="btn btn-outline-primary"
          onClick={prev}
          disabled={index === 0}
          aria-label="Previous"
          data-testid="carousel-prev"
        >
          &larr; Previous
        </button>
        <div
          className="d-flex gap-2 align-items-center flex-wrap"
          role="tablist"
          aria-label={`Choose ${label} step`}
        >
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              className={`ipc-dot ${i === index ? "active" : ""}`}
              onClick={() => onChange(i)}
              aria-label={`${label} \u2014 ${i + 1} of ${total}`}
              aria-current={i === index ? "true" : undefined}
              data-testid="carousel-dot"
            />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={next}
          disabled={index >= total - 1}
          aria-label="Next"
          data-testid="carousel-next"
        >
          Next &rarr;
        </button>
      </div>
    </div>
  );
}

/** Per-area average scores as small horizontal bars (visual, not a grid
 * of text). The row text keeps the "Category \u00b7 average N/100" wording
 * the session panels have always shown.
 *
 * Previously an SVG with a fixed 360-wide viewBox: the status text starts
 * at x=310, so "\u00b7 not yet scored" ran past the right edge and was
 * clipped (live, twice), and long area names collided with the bar. HTML
 * rows wrap instead of clipping: the name flexes and wraps, the status
 * never wraps mid-phrase, and the bar sits on its own line — full text
 * at desktop and 390px widths. */
function AreaBars({
  areas,
}: {
  areas: { cat: string; total: number; answered: number; avg: number | null }[];
}) {
  return (
    <div aria-label="Per-area average scores" data-testid="area-bars">
      {areas.map((a) => {
        const color =
          a.avg === null
            ? "var(--ipc-border)"
            : a.avg >= 70
              ? "var(--ipc-accent)"
              : a.avg >= 50
                ? "var(--ipc-warn)"
                : "var(--ipc-danger)";
        return (
          <div key={a.cat} className="area-bar-row" data-testid="area-bar-row">
            <div className="area-bar-head">
              <span className="area-bar-name">{a.cat}</span>
              <span className="area-bar-status">
                {a.answered} of {a.total} answered
                {a.avg !== null ? ` \u00b7 average ${a.avg}/100` : " \u00b7 not yet scored"}
              </span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-valuenow={a.avg ?? 0}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${a.cat} average score`}
            >
              <div
                className="progress-bar"
                style={{ width: `${a.avg ?? 0}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** How it works, as a 3-node diagram instead of a paragraph list. */
function HowItWorksDiagram() {
  const nodes = [
    { x: 60, label: "Role", sub: "type it in" },
    { x: 180, label: "Practise", sub: "answer + score" },
    { x: 300, label: "Plan", sub: "sprint + drills" },
  ];
  return (
    <svg
      viewBox="0 0 360 96"
      width="100%"
      role="img"
      aria-label="How it works: enter your role, practise questions, follow your plan"
      data-testid="how-it-works-diagram"
    >
      <line x1="84" y1="32" x2="156" y2="32" stroke="var(--ipc-primary)" strokeWidth="2" />
      <line x1="204" y1="32" x2="276" y2="32" stroke="var(--ipc-primary)" strokeWidth="2" />
      {nodes.map((n, i) => (
        <g key={n.label}>
          <circle cx={n.x} cy="32" r="24" fill="var(--ipc-primary)" />
          <text x={n.x} y="37" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">
            {i + 1}
          </text>
          <text x={n.x} y="72" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ipc-text)">
            {n.label}
          </text>
          <text x={n.x} y="88" textAnchor="middle" fontSize="11" fill="var(--ipc-muted)">
            {n.sub}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ---------- Main app ---------- */

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [answers, setAnswers] = useState<Record<string, Record<string, SavedAnswer>>>({});
  /** Follow-up questions generated by sub-70 answers, per plan. */
  const [extras, setExtras] = useState<Record<string, PrepQuestion[]>>({});
  const [checks, setChecks] = useState<Record<string, boolean[]>>({});
  const [openPlanId, setOpenPlanId] = useState<string | null>(null);
  /** Voice mock interview open for this plan (null = closed). */
  const [mockPlanId, setMockPlanId] = useState<string | null>(null);
  /** JD + resume check open (no plan needed). */
  const [jdOpen, setJdOpen] = useState(false);
  /** Completed voice mock sessions (persisted, drive weakness analysis). */
  const [mockSessions, setMockSessions] = useState<MockSession[]>([]);
  /** Saved JD match reports (persisted). */
  const [jdHistory, setJdHistory] = useState<JdAnalysisResult[]>([]);
  /** Practice questions are the main view; the plan is a separate tab. */
  const [view, setView] = useState<TopView>("practice");
  const [section, setSection] = useState<Section>("sprint");
  const [qIndex, setQIndex] = useState(0);
  /** Question card to scroll to once the practice view has rendered it.
   * Cross-view jumps (Daily Drill) park the target here; the PracticeView
   * effect consumes it after mount. No fixed-delay setTimeout guess. */
  const [pendingScroll, setPendingScroll] = useState<string | null>(null);
  const [openPillar, setOpenPillar] = useState<number | null>(0);
  const [search, setSearch] = useState("");
  const [timers, setTimers] = useState<Record<string, { left: number; running: boolean }>>({});
  const [form, setForm] = useState<PlanInput>({
    role: "",
    level: "Senior",
    timing: "Tomorrow",
    company: "",
    background: "",
    focus: "",
  });
  const [formError, setFormError] = useState("");

  // Hydrate from localStorage (client only) + detect theme.
  // Saved plans are refreshed on load so pre-fix plans get the derived
  // headline and stack tools (see planHeadline/planTools above).
  useEffect(() => {
    setPlans(filterPlans<Plan>(load(PLANS_KEY, [])).map(refreshPlan));
    setAnswers(asRecordMap<typeof answers>(load(ANSWERS_KEY, {})));
    setExtras(asRecordMap<typeof extras>(load(EXTRAS_KEY, {})));
    setChecks(asRecordMap<typeof checks>(load(CHECKS_KEY, {})));
    setMockSessions(filterMockSessions<MockSession>(load(MOCK_SESSIONS_KEY, [])));
    setJdHistory(filterJdAnalyses<JdAnalysisResult>(load(JD_ANALYSES_KEY, [])));
    const stored = storageGet(THEME_KEY);
    const isDark =
      stored === "dark" ||
      (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(isDark ? "dark" : "light");
    setLoaded(true);
  }, []);

  // Persist.
  useEffect(() => {
    if (loaded) storageSet(PLANS_KEY, JSON.stringify(plans));
  }, [plans, loaded]);
  useEffect(() => {
    if (loaded) storageSet(ANSWERS_KEY, JSON.stringify(answers));
  }, [answers, loaded]);
  useEffect(() => {
    if (loaded) storageSet(EXTRAS_KEY, JSON.stringify(extras));
  }, [extras, loaded]);
  useEffect(() => {
    if (loaded) storageSet(CHECKS_KEY, JSON.stringify(checks));
  }, [checks, loaded]);
  useEffect(() => {
    if (loaded) storageSet(MOCK_SESSIONS_KEY, JSON.stringify(mockSessions));
  }, [mockSessions, loaded]);
  useEffect(() => {
    if (loaded) storageSet(JD_ANALYSES_KEY, JSON.stringify(jdHistory));
  }, [jdHistory, loaded]);

  // Drill countdown ticker.
  useEffect(() => {
    const id = setInterval(() => {
      setTimers((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.running && v.left > 0) {
            next[k] = { left: v.left - 1, running: v.left - 1 > 0 };
            changed = true;
          } else {
            next[k] = v;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const openPlan = useMemo(
    () => plans.find((p) => p.id === openPlanId) ?? null,
    [plans, openPlanId],
  );
  const latestPlan = useMemo(
    () => [...plans].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0] ?? null,
    [plans],
  );
  const dailyDrill: DailyDrill = useMemo(
    () => buildDailyDrill(latestPlan),
    [latestPlan],
  );

  // Genie (floating prep helper) reads the same live state — plans and
  // scored answers — so its answers use the app's real numbers.
  const genieCtx = useMemo(
    () => buildGenieContext(plans, answers),
    [plans, answers],
  );

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...plans].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    if (!q) return sorted;
    return sorted.filter((p) =>
      `${p.input.role} ${p.input.company} ${p.archetype} ${p.input.level}`
        .toLowerCase()
        .includes(q),
    );
  }, [plans, search]);

  const currentStep = !openPlan
    ? "role"
    : view === "practice"
      ? "practice"
      : section === "cheatsheet"
        ? "cheatsheet"
        : "plan";

  /** The question list the candidate practises: base + tailored + follow-ups. */
  function displayedQuestions(plan: Plan): PrepQuestion[] {
    return [...plan.questions, ...(extras[plan.id] ?? [])];
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-bs-theme", next);
    storageSet(THEME_KEY, next);
  }

  function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.role.trim()) {
      setFormError("Type in the role first — e.g. Program Manager.");
      return;
    }
    setFormError("");
    const plan = generatePlan({ ...form, role: form.role.trim() });
    setPlans((prev) => [plan, ...prev]);
    setOpenPlanId(plan.id);
    setView("practice");
    setSection("sprint");
    setQIndex(0);
    setOpenPillar(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleDeletePlan(id: string) {
    setPlans((prev) => prev.filter((p) => p.id !== id));
    setExtras((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (openPlanId === id) setOpenPlanId(null);
  }

  /** Open the voice mock interview for a plan (from home or practice). */
  function startMock(planId: string) {
    setOpenPlanId(planId);
    setView("practice");
    setMockPlanId(planId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleJump(stepId: string) {
    if (!openPlan) return;
    if (stepId === "practice") setView("practice");
    else if (stepId === "plan") {
      setView("plan");
      setSection("sprint");
    } else if (stepId === "cheatsheet") {
      setView("plan");
      setSection("cheatsheet");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleCheck(planId: string, idx: number) {
    setChecks((prev) => {
      const arr = [...(prev[planId] ?? [])];
      arr[idx] = !arr[idx];
      return { ...prev, [planId]: arr };
    });
  }

  function setAnswerText(planId: string, qId: string, text: string) {
    setAnswers((prev) => ({
      ...prev,
      [planId]: {
        ...(prev[planId] ?? {}),
        [qId]: { ...(prev[planId]?.[qId] ?? {}), text, score: prev[planId]?.[qId]?.score ?? null },
      },
    }));
  }

  function handleScore(plan: Plan, qId: string) {
    const questions = displayedQuestions(plan);
    const q = questions.find((x) => x.id === qId);
    const text = answers[plan.id]?.[qId]?.text ?? "";
    if (!q || text.trim().length < 5) return;
    const result = scoreAnswer(text, q, plan.archetype);
    setAnswers((prev) => {
      const cur = prev[plan.id]?.[qId];
      return {
        ...prev,
        [plan.id]: {
          ...(prev[plan.id] ?? {}),
          [qId]: {
            text,
            score: result,
            attempts: cur?.attempts ?? 1,
            prevScore: cur?.prevScore ?? null,
            // A pass clears the learn material; a miss keeps it on the score.
            learnFrom: result.score >= PASS_SCORE ? null : (cur?.learnFrom ?? null),
          },
        },
      };
    });
    // Sub-70 on a base/tailored question: grow the list with follow-ups.
    if (result.score < PASS_SCORE && !q.followUpFor) {
      setExtras((prev) => {
        const existing = prev[plan.id] ?? [];
        if (existing.some((e) => e.followUpFor === q.id)) return prev;
        const followUps = buildFollowUps(q, result, plan, questions);
        if (followUps.length === 0) return prev;
        return { ...prev, [plan.id]: [...existing, ...followUps] };
      });
    }
  }

  // "Try this question again": clear the answer, keep the attempt count and
  // the gaps that need fixing, so the clear sheet stays visible while retrying.
  function handleRetry(plan: Plan, qId: string) {
    setAnswers((prev) => {
      const cur = prev[plan.id]?.[qId];
      const old = cur?.score ?? null;
      return {
        ...prev,
        [plan.id]: {
          ...(prev[plan.id] ?? {}),
          [qId]: {
            text: "",
            score: null,
            attempts: (cur?.attempts ?? 1) + 1,
            prevScore: old ? old.score : (cur?.prevScore ?? null),
            learnFrom:
              old && old.score < PASS_SCORE
                ? { score: old.score, gaps: old.gaps }
                : (cur?.learnFrom ?? null),
          },
        },
      };
    });
  }

  // Voice-to-text: append a spoken chunk to the answer (never wipes typed text).
  function appendAnswerText(planId: string, qId: string, chunk: string) {
    setAnswers((prev) => {
      const cur = prev[planId]?.[qId]?.text ?? "";
      const sep = cur && !/\s$/.test(cur) ? " " : "";
      const text = cur + sep + chunk;
      return {
        ...prev,
        [planId]: {
          ...(prev[planId] ?? {}),
          [qId]: { ...(prev[planId]?.[qId] ?? {}), text, score: prev[planId]?.[qId]?.score ?? null },
        },
      };
    });
  }

  // "Practice weakest again": navigate to the WEAKEST AREA's weakest
  // question. Weakest area = lowest per-area average among areas with at
  // least one score — the same definition the session summary uses for its
  // "Weakest area", so the button lands where the summary says is weakest.
  // Within that area: the lowest-scored base question; if none scored yet,
  // the first unanswered one. Base questions only — follow-ups are retries
  // of a base question. Returns the target question (or null) so the caller
  // can scroll to it. It NEVER clears answers or scores — the round-1
  // version called handleRetry on the 3 weakest questions, which silently
  // wiped every recorded answer/score (a data-loss regression: readiness
  // 3% → 0%, session summary gone, no way back). Clearing a single answer
  // lives only on that question's own "Try this question again" control.
  function retryWeakest(plan: Plan): PrepQuestion | null {
    const base = plan.questions;
    const byCat = new Map<string, number[]>();
    for (const qq of base) {
      const s = answers[plan.id]?.[qq.id]?.score?.score;
      if (typeof s === "number") {
        const arr = byCat.get(qq.category) ?? [];
        arr.push(s);
        byCat.set(qq.category, arr);
      }
    }
    if (byCat.size === 0) return null;
    // Same ordering as the session summary's weakest area: sort by average
    // DESCENDING and take the last entry, so ties resolve identically in
    // both places and the button lands in the area the summary names.
    const catAvgs = [...byCat.entries()]
      .map(([cat, scores]) => ({
        cat,
        avg: scores.reduce((a, s) => a + s, 0) / scores.length,
      }))
      .sort((a, b) => b.avg - a.avg);
    const weakestCat = catAvgs[catAvgs.length - 1].cat;
    const inArea = base.filter((qq) => qq.category === weakestCat);
    const scoredInArea = inArea
      .map((qq) => ({ qq, s: answers[plan.id]?.[qq.id]?.score?.score }))
      .filter((x): x is { qq: PrepQuestion; s: number } => typeof x.s === "number")
      .sort((a, b) => a.s - b.s);
    const target =
      scoredInArea[0]?.qq ??
      inArea.find((qq) => !answers[plan.id]?.[qq.id]?.score) ??
      inArea[0] ??
      null;
    if (!target) return null;
    setQIndex(displayedQuestions(plan).indexOf(target));
    return target;
  }

  function timerKey(planId: string, drillIdx: number) {
    return `${planId}-${drillIdx}`;
  }

  function startTimer(planId: string, drillIdx: number, minutes: number) {
    const key = timerKey(planId, drillIdx);
    setTimers((prev) => {
      const cur = prev[key];
      if (cur && cur.left > 0) return { ...prev, [key]: { ...cur, running: true } };
      return { ...prev, [key]: { left: minutes * 60, running: true } };
    });
  }

  function pauseTimer(planId: string, drillIdx: number) {
    const key = timerKey(planId, drillIdx);
    setTimers((prev) =>
      prev[key] ? { ...prev, [key]: { ...prev[key], running: false } } : prev,
    );
  }

  function resetTimer(planId: string, drillIdx: number, minutes: number) {
    const key = timerKey(planId, drillIdx);
    setTimers((prev) => ({ ...prev, [key]: { left: minutes * 60, running: false } }));
  }

  if (!loaded) {
    return (
      <main id="main-content" tabIndex={-1} className="container py-5">
        <p className="text-muted">Loading your prep coach…</p>
      </main>
    );
  }

  const openLatestDrill = () => {
    if (!latestPlan) return;
    const questions = displayedQuestions(latestPlan);
    const idx = questions.findIndex((q) => q.text === dailyDrill.question);
    setOpenPlanId(latestPlan.id);
    setView("practice");
    setQIndex(idx >= 0 ? idx : 0);
    // Instant, not the default smooth scroll: the pending-scroll effect
    // below scrolls to the drill card as soon as it mounts, and a smooth
    // scroll-to-top still animating would fight it (see
    // scrollToQuestionCard for why "auto" animates here).
    window.scrollTo({ top: 0, behavior: "instant" });
    // Park the target card id: the PracticeView effect scrolls to it once
    // the cards have mounted. (Round 1 used a 200ms setTimeout + smooth
    // scroll, which fought the scroll-to-top and landed on the wrong card.)
    if (idx >= 0) setPendingScroll(questions[idx].id);
  };

  return (
    <div>
      <nav
        className="navbar sticky-top no-print"
        style={{ background: "var(--ipc-surface)", borderBottom: "1px solid var(--ipc-border)" }}
      >
        <div className="container d-flex justify-content-between align-items-center flex-wrap row-gap-1">
          <span className="navbar-brand mb-0">Interview Prep Coach{" "}<span className="badge text-bg-warning align-middle" style={{ fontSize: "0.65rem" }}>Beta</span></span>
          <div className="d-flex gap-2 align-items-center">
            {openPlan && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setOpenPlanId(null)}
              >
                All plans
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
            >
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </button>
          </div>
        </div>
      </nav>

      <main id="main-content" tabIndex={-1} className="container py-4">
        {/* JD check renders its own detailed breadcrumb; rendering this
            one too stacked two breadcrumb bars (duplicate). */}
        {!jdOpen && (
        <nav aria-label="Breadcrumb" className="no-print">
          <ol className="breadcrumb mb-3">
            <li className="breadcrumb-item">
              <a href="/">Home</a>
            </li>
            {mockPlanId || jdOpen || openPlan ? (
              <li className="breadcrumb-item">
                <button
                  type="button"
                  className="btn btn-link p-0 align-baseline"
                  onClick={() => {
                    setMockPlanId(null);
                    setJdOpen(false);
                    setOpenPlanId(null);
                  }}
                >
                  Interview Prep
                </button>
              </li>
            ) : (
              <li className="breadcrumb-item active" aria-current="page">
                Interview Prep
              </li>
            )}
            {(mockPlanId || jdOpen || openPlan) && (
              <li className="breadcrumb-item active" aria-current="page">
                {mockPlanId
                  ? "Mock interview"
                  : jdOpen
                    ? "JD check"
                    : view === "practice"
                      ? `Practice \u2014 ${displayRole((openPlan as Plan).input)}`
                      : section === "cheatsheet"
                        ? `Cheat sheet \u2014 ${displayRole((openPlan as Plan).input)}`
                        : `My plan \u2014 ${displayRole((openPlan as Plan).input)}`}
              </li>
            )}
          </ol>
        </nav>
        )}
        {!mockPlanId && !jdOpen && (
          <div className="mb-4 no-print">
            <StepFlow currentStep={currentStep} planOpen={!!openPlan} onJump={handleJump} />
          </div>
        )}

        {mockPlanId && plans.find((p) => p.id === mockPlanId) ? (
          <MockInterview
            plan={plans.find((p) => p.id === mockPlanId) as Plan}
            answers={answers}
            sessionCount={mockSessions.length}
            onComplete={(session) => setMockSessions((prev) => [session, ...prev])}
            onBack={() => setMockPlanId(null)}
          />
        ) : jdOpen ? (
          <JdAnalysis
            history={jdHistory}
            onSave={(analysis) =>
              setJdHistory((prev) => [
                analysis,
                ...prev.filter((h) => h.id !== analysis.id),
              ])
            }
            onDelete={(id) =>
              setJdHistory((prev) => prev.filter((h) => h.id !== id))
            }
            onBack={() => setJdOpen(false)}
          />
        ) : openPlan ? (
          <>
            <div className="btn-group mb-4 no-print" role="group" aria-label="Practice or plan">
              <button
                type="button"
                className={`btn btn-outline-primary tab-btn ${view === "practice" ? "active" : ""}`}
                onClick={() => setView("practice")}
              >
                Practice questions
              </button>
              <button
                type="button"
                className={`btn btn-outline-primary tab-btn ${view === "plan" ? "active" : ""}`}
                onClick={() => setView("plan")}
              >
                My plan
              </button>
            </div>
            {view === "practice" ? (
              <PracticeView
                plan={openPlan}
                questions={displayedQuestions(openPlan)}
                qIndex={qIndex}
                setQIndex={setQIndex}
                answers={answers}
                setAnswerText={setAnswerText}
                appendAnswerText={appendAnswerText}
                handleScore={handleScore}
                handleRetry={handleRetry}
                retryWeakest={retryWeakest}
                pendingScroll={pendingScroll}
                onPendingScrollDone={() => setPendingScroll(null)}
                onOpenPlan={() => setView("plan")}
                onBack={() => setOpenPlanId(null)}
                onStartMock={() => startMock(openPlan.id)}
              />
            ) : (
              <PlanView
                plan={openPlan}
                section={section}
                setSection={setSection}
                openPillar={openPillar}
                setOpenPillar={setOpenPillar}
                checks={checks}
                toggleCheck={toggleCheck}
                timers={timers}
                startTimer={startTimer}
                pauseTimer={pauseTimer}
                resetTimer={resetTimer}
                onBack={() => setOpenPlanId(null)}
              />
            )}
          </>
        ) : (
          <>
            {/* Mobile-only photo band: real element (not a body
                background) so the interview photo is actually visible
                on phones, above the hero. Hidden on desktop via CSS. */}
            <div className="ipc-photo-band" aria-hidden="true" />
            <section className="hero p-4 p-md-5 mb-4">
              <h1>Interview practice that scores you — in one day.</h1>
              <p className="lead mb-3">Type your role, practise questions, get scored.</p>
              <button
                type="button"
                className="btn btn-light btn-lg"
                data-testid="get-started"
                onClick={() => {
                  document
                    .getElementById("role-form")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  document.getElementById("role")?.focus({ preventScroll: true });
                }}
              >
                Get started
              </button>
            </section>

            <div className="row g-4">
              <div className="col-lg-7">
                <div className="card p-4" id="role-form">
                  <h2 className="section-title h4">Build your practice set</h2>
                  <p className="text-muted small">
                    30 seconds. No account — saved in this browser.
                  </p>
                  <form onSubmit={handleGenerate}>
                    <div className="mb-3">
                      <label htmlFor="role" className="form-label fw-semibold">
                        Role you are interviewing for *
                      </label>
                      <input
                        id="role"
                        className="form-control form-control-lg"
                        list="role-suggestions"
                        value={form.role}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                        placeholder="e.g. Program Manager"
                        autoComplete="off"
                      />
                      <datalist id="role-suggestions">
                        {ROLE_SUGGESTIONS.map((r) => (
                          <option key={r} value={r} />
                        ))}
                      </datalist>
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        {ROLE_SUGGESTIONS.slice(0, 8).map((r) => (
                          <button
                            key={r}
                            type="button"
                            className="btn btn-sm btn-outline-primary suggestion-chip"
                            onClick={() => setForm({ ...form, role: r })}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="row g-3 mb-3">
                      <div className="col-sm-6">
                        <label htmlFor="level" className="form-label fw-semibold">
                          Level
                        </label>
                        <select
                          id="level"
                          className="form-select"
                          value={form.level}
                          onChange={(e) => setForm({ ...form, level: e.target.value })}
                        >
                          {LEVELS.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-sm-6">
                        <label htmlFor="timing" className="form-label fw-semibold">
                          When is the interview?
                        </label>
                        <select
                          id="timing"
                          className="form-select"
                          value={form.timing}
                          onChange={(e) => setForm({ ...form, timing: e.target.value })}
                        >
                          {TIMINGS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="mb-3">
                      <label htmlFor="company" className="form-label fw-semibold">
                        Company <span className="text-muted fw-normal">(optional)</span>
                      </label>
                      <input
                        id="company"
                        className="form-control"
                        value={form.company}
                        onChange={(e) => setForm({ ...form, company: e.target.value })}
                        placeholder="e.g. Canada Life"
                      />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="background" className="form-label fw-semibold">
                        Your background <span className="text-muted fw-normal">(optional)</span>
                      </label>
                      <textarea
                        id="background"
                        className="form-control"
                        rows={2}
                        value={form.background}
                        onChange={(e) => setForm({ ...form, background: e.target.value })}
                        placeholder="e.g. 10 years in IT delivery, PMP, led a $5M migration"
                      />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="focus" className="form-label fw-semibold">
                        What to focus on <span className="text-muted fw-normal">(optional)</span>
                      </label>
                      <input
                        id="focus"
                        className="form-control"
                        value={form.focus}
                        onChange={(e) => setForm({ ...form, focus: e.target.value })}
                        placeholder="e.g. stakeholder management, metrics, agile delivery"
                      />
                    </div>
                    {formError && (
                      <div className="alert alert-warning py-2" role="alert">
                        {formError}
                      </div>
                    )}
                    <button type="submit" className="btn btn-primary btn-lg w-100">
                      Build my practice questions
                    </button>
                  </form>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="card drill-card p-4 mb-4">
                  <div className="d-flex justify-content-between align-items-start">
                    <h2 className="section-title h5 mb-1">Daily Drill</h2>
                    <span className="badge badge-soft">{dailyDrill.date}</span>
                  </div>
                  <p className="text-muted small mb-2">
                    Fresh every morning
                    {latestPlan ? ` · tuned to your ${latestPlan.input.role} plan` : ""}.
                  </p>
                  <p className="fw-semibold mb-1">{dailyDrill.question}</p>
                  <p className="text-muted small mb-3">{dailyDrill.category}</p>
                  <div className="alert alert-info mb-3" role="note">
                    <strong>{dailyDrill.tipKind}:</strong> {dailyDrill.tip}
                  </div>
                  {latestPlan ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={openLatestDrill}>
                      Practice this question
                    </button>
                  ) : (
                    <p className="text-muted small mb-0">
                      Build a plan and the drill tunes itself to your role.
                    </p>
                  )}
                </div>

                <div className="card p-4">
                  <h2 className="section-title h5">How it works</h2>
                  <HowItWorksDiagram />
                  <p className="text-muted small mb-0">
                    Role in, practice out, plan ready — cheat sheet included.
                  </p>
                </div>
              </div>
            </div>

            <section className="mt-5">
              <h2 className="section-title h4 mb-3">Go further</h2>
              <div className="row g-4">
                <div className="col-md-6">
                  <div className="card p-4 h-100">
                    <h3 className="section-title h5">Voice mock interview</h3>
                    <p className="text-muted small mb-3">
                      A real interview, by voice: the coach asks, you answer,
                      it follows up. Scored like practice — and 3 finished
                      mocks unlock your weakness analysis.
                    </p>
                    {latestPlan ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => startMock(latestPlan.id)}
                      >
                        🎙️ Start a mock — {latestPlan.input.role}
                      </button>
                    ) : (
                      <p className="text-muted small mb-0">
                        Build a plan first — the mock interviews you for that role.
                      </p>
                    )}
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="card p-4 h-100">
                    <h3 className="section-title h5">JD + resume check</h3>
                    <p className="text-muted small mb-3">
                      Paste a job description and your resume — get your match
                      score, the gaps to fix, and the questions the JD suggests.
                      Runs entirely in this browser.
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setJdOpen(true)}
                    >
                      Check a job description
                    </button>
                    {jdHistory.length > 0 && (
                      <p className="text-muted small mt-2 mb-0">
                        Latest: {jdHistory[0].jdTitle} —{" "}
                        {jdHistory[0].matchPct}% weighted skill match.
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <WeaknessPanel
                  sessions={mockSessions}
                  onStartMock={latestPlan ? () => startMock(latestPlan.id) : undefined}
                />
              </div>
            </section>

            <section className="mt-5">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h2 className="section-title h4 mb-0">
                  Your saved plans{" "}
                  {plans.length > 0 && (
                    <span className="text-muted fs-6">({filteredPlans.length})</span>
                  )}
                </h2>
                {plans.length > 0 && (
                  <input
                    className="form-control"
                    style={{ maxWidth: 280 }}
                    placeholder="Search role or company…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Search saved plans"
                  />
                )}
              </div>
              {plans.length === 0 ? (
                <div className="card p-4 text-center">
                  <p className="mb-0">No plans yet — pick a role above.</p>
                </div>
              ) : filteredPlans.length === 0 ? (
                <div className="card p-4 text-center">
                  <p className="mb-0 text-muted">
                    No plans match “{search}”. Try a different role or company.
                  </p>
                </div>
              ) : (
                <div className="row g-3">
                  {filteredPlans.map((p) => {
                    // Base questions only — follow-ups in extras never
                    // count toward the total (same denominator as the
                    // readiness panel), so this card cannot disagree
                    // with Practice or drop when a follow-up is added.
                    const total = p.questions.length;
                    const scored = p.questions.filter(
                      (q) => answers[p.id]?.[q.id]?.score,
                    ).length;
                    const done = Math.min(
                      (checks[p.id] ?? []).filter(Boolean).length,
                      p.timeline.length,
                    );
                    return (
                      <div className="col-md-6 col-lg-4" key={p.id}>
                        <div className="card p-3 h-100">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <span className="badge badge-soft">{p.archetype}</span>
                            <span className="text-muted small">{fmtDate(p.createdAt)}</span>
                          </div>
                          <h3 className="h5 mt-2 mb-1">
                            {displayRole(p.input)}
                          </h3>
                          <p className="text-muted small mb-2">
                            {p.input.company || "No company set"} · Interview{" "}
                            {p.input.timing.toLowerCase()}
                          </p>
                          <p className="small mb-3">
                            {scored} of {total} base questions scored · {done} of{" "}
                            {p.timeline.length} sprint blocks done
                          </p>
                          <div className="d-flex gap-2 mt-auto">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setOpenPlanId(p.id);
                                setView("practice");
                                setQIndex(0);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              Practice
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleDeletePlan(p.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="container pb-5">
        <p className="footer-note mb-1">
          A prep coach, not a guarantee — and not advice for any specific employer.
        </p>
        <details className="footer-note">
          <summary>Learn more</summary>
          <span>
            Built-in role library — no account needed. Plans and answers save in localStorage on
            this device; the question banks and scoring run entirely in your browser. Voice answers
            can use live voice (Gemini, free tier — your spoken audio goes to Google) or your
            browser&apos;s built-in speech recognition (Chrome/Safari); typing always works too.
            Questions adapt:
            a score under 70 gets a quick clear sheet, follow-up questions on the gap, and a retry —
            your readiness score updates as you improve. Voice mock interviews ask questions by voice,
            follow up on your answers, and score them the same way; 3 finished mocks unlock a weakness
            analysis built from your own sessions. The JD check compares a pasted job description
            against your pasted resume entirely in this browser — match score, gaps, and the questions
            the JD suggests.
          </span>
        </details>
      </footer>

      <Genie ctx={genieCtx} />
    </div>
  );
}

/* ---------- Plan view ---------- */

interface PlanViewProps {
  plan: Plan;
  section: Section;
  setSection: (s: Section) => void;
  openPillar: number | null;
  setOpenPillar: (n: number | null) => void;
  checks: Record<string, boolean[]>;
  toggleCheck: (planId: string, idx: number) => void;
  timers: Record<string, { left: number; running: boolean }>;
  startTimer: (planId: string, drillIdx: number, minutes: number) => void;
  pauseTimer: (planId: string, drillIdx: number) => void;
  resetTimer: (planId: string, drillIdx: number, minutes: number) => void;
  onBack: () => void;
}

function PlanView(props: PlanViewProps) {
  const { plan, section, setSection } = props;
  const totalBlocks = plan.timeline.length;
  const doneBlocks = Math.min(
    (props.checks[plan.id] ?? []).filter(Boolean).length,
    totalBlocks,
  );
  // One block / pillar / drill at a time — each section is a carousel.
  const [sprintIdx, setSprintIdx] = useState(0);
  const [pillarIdx, setPillarIdx] = useState(0);
  const [drillIdx, setDrillIdx] = useState(0);
  const sprintTotal = 1 + plan.timeline.length + 1;
  // Pillars carousel steps = one step per pillar + 4 summary steps
  // (Must-know concepts, Tools, Expert habits, Pitfalls to avoid).
  const pillarTotal = plan.pillars.length + 4;
  const safeSprintIdx = Math.min(sprintIdx, sprintTotal - 1);
  const safePillarIdx = Math.min(pillarIdx, pillarTotal - 1);
  const safeDrillIdx = Math.min(drillIdx, Math.max(0, plan.drills.length - 1));
  // A different plan starts every carousel back at step 1. Without this,
  // the indices survive a plan change while this view stays mounted, so
  // opening another plan's Pillars could land mid-carousel (e.g. on the
  // Must-know concepts step) instead of on the first pillar — the one
  // stale-state gap in this view (PracticeView already resets on plan.id).
  // Section switches also reset via goSection below; tab switches remount.
  useEffect(() => {
    setSprintIdx(0);
    setPillarIdx(0);
    setDrillIdx(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.id]);
  function goSection(next: Section) {
    setSection(next);
    setSprintIdx(0);
    setPillarIdx(0);
    setDrillIdx(0);
  }

  const navItems: { id: Section; label: string; hint: string }[] = [
    { id: "sprint", label: "Sprint", hint: `${doneBlocks}/${totalBlocks} blocks` },
    // The Pillars carousel has pillarTotal steps, not plan.pillars.length:
    // the old "${plan.pillars.length} pillars" hint said 4 while the
    // carousel has 8 steps. Derived from pillarTotal, never hardcoded.
    { id: "pillars", label: "Pillars", hint: `${pillarTotal} steps` },
    { id: "drills", label: "Drills", hint: `${plan.drills.length} drills` },
    { id: "cheatsheet", label: "Cheat sheet", hint: "Print-ready" },
  ];

  return (
    <div className="fade-in">
      <button type="button" className="btn btn-link ps-0 no-print" onClick={props.onBack}>
        ← All plans
      </button>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
        <div>
          <h1 className="section-title h3 mb-1">{planHeadline(plan)}</h1>
          <p className="text-muted mb-0">{displayRole(plan.input)} · Interview {plan.input.timing}</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <span className="badge badge-soft">{plan.input.level}</span>
          {plan.input.company && <span className="badge badge-soft">{plan.input.company}</span>}
          <span className="badge badge-soft">{fmtDate(plan.createdAt)}</span>
        </div>
      </div>

      <div className="btn-group flex-wrap mb-4 no-print" role="group" aria-label="Plan sections">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`btn btn-outline-primary tab-btn ${section === n.id ? "active" : ""}`}
            onClick={() => goSection(n.id)}
          >
            {n.label} <span className="small opacity-75">· {n.hint}</span>
          </button>
        ))}
      </div>

      {section === "sprint" && (
        <StepCarousel
          label="Sprint"
          total={sprintTotal}
          index={safeSprintIdx}
          onChange={setSprintIdx}
          title={
            safeSprintIdx === 0
              ? `Your one-day sprint \u2014 1 of ${sprintTotal}`
              : safeSprintIdx <= totalBlocks
                ? `${plan.timeline[safeSprintIdx - 1].block} \u2014 ${safeSprintIdx + 1} of ${sprintTotal}`
                : `A day in the life \u2014 ${sprintTotal} of ${sprintTotal}`
          }
        >
          {safeSprintIdx === 0 ? (
            <div className="card p-4 fade-in">
              <div className="d-flex align-items-center gap-4 flex-wrap">
                <ProgressRing value={doneBlocks} total={totalBlocks} />
                <div className="flex-grow-1" style={{ minWidth: 220 }}>
                  <h2 className="section-title h5 mb-1">Your one-day sprint</h2>
                  <p className="text-muted mb-2">
                    {doneBlocks} of {totalBlocks} blocks done — check each off as you finish it.
                  </p>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-valuenow={doneBlocks}
                    aria-valuemin={0}
                    aria-valuemax={totalBlocks}
                    aria-label="Sprint progress"
                  >
                    <div
                      className="progress-bar"
                      style={{
                        width: `${totalBlocks ? (doneBlocks / totalBlocks) * 100 : 0}%`,
                        transition: "width 0.5s ease",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : safeSprintIdx <= totalBlocks ? (
            (() => {
              const b = plan.timeline[safeSprintIdx - 1];
              const i = safeSprintIdx - 1;
              const done = !!props.checks[plan.id]?.[i];
              return (
                <div className="card p-4 fade-in">
                  <div
                    className={`checklist-item d-flex gap-3 p-2 ${done ? "done" : ""}`}
                    onClick={() => props.toggleCheck(plan.id, i)}
                    role="checkbox"
                    aria-checked={done}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === " " || e.key === "Enter") {
                        e.preventDefault();
                        props.toggleCheck(plan.id, i);
                      }
                    }}
                  >
                    <input
                      className="form-check-input mt-1 flex-shrink-0"
                      type="checkbox"
                      checked={done}
                      onChange={() => props.toggleCheck(plan.id, i)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Mark block ${i + 1} done`}
                    />
                    <div>
                      <div className="d-flex flex-wrap gap-2 align-items-baseline">
                        <span className="badge badge-soft">{b.time}</span>
                        <strong className="checklist-label">{b.block}</strong>
                      </div>
                      <p className="mb-1 small">{b.detail}</p>
                      <p className="mb-0 small text-muted">
                        <strong>Done looks like:</strong> {b.deliverable}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="card p-4 fade-in">
              <h2 className="section-title h5">A day in the life of this role</h2>
              <ul className="mb-0">
                {plan.dayInLife.map((d, i) => (
                  <li key={i} className="mb-1">
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </StepCarousel>
      )}

      {section === "pillars" && (
        <StepCarousel
          label="Pillars"
          total={pillarTotal}
          index={safePillarIdx}
          onChange={setPillarIdx}
          title={
            safePillarIdx < plan.pillars.length
              ? `${plan.pillars[safePillarIdx].name} \u2014 ${safePillarIdx + 1} of ${pillarTotal}`
              : safePillarIdx === plan.pillars.length
                ? `Must-know concepts \u2014 ${safePillarIdx + 1} of ${pillarTotal}`
                : safePillarIdx === plan.pillars.length + 1
                  ? `Tools \u2014 ${safePillarIdx + 1} of ${pillarTotal}`
                  : safePillarIdx === plan.pillars.length + 2
                    ? `Expert habits \u2014 ${safePillarIdx + 1} of ${pillarTotal}`
                    : `Pitfalls to avoid \u2014 ${safePillarIdx + 1} of ${pillarTotal}`
          }
        >
          {safePillarIdx < plan.pillars.length ? (
            (() => {
              const p = plan.pillars[safePillarIdx];
              return (
                <div className="card pillar-card p-4 fade-in">
                  <h2 className="section-title h5 mb-3">
                    {safePillarIdx + 1}. {p.name}
                  </h2>
                  <p className="mb-2">
                    <strong>What it is:</strong> {p.what}
                  </p>
                  <p className="mb-2">
                    <strong>How experts do it:</strong> {p.expert}
                  </p>
                  <p className="mb-2">
                    <strong>How to talk about it:</strong> {p.talk}
                  </p>
                  <p className="mb-0">
                    <strong>Common mistakes:</strong>
                  </p>
                  <ul className="mb-0">
                    {p.mistakes.map((m, j) => (
                      <li key={j}>{m}</li>
                    ))}
                  </ul>
                </div>
              );
            })()
          ) : safePillarIdx === plan.pillars.length ? (
            <div className="card p-4 fade-in">
              <h2 className="section-title h5">Must-know concepts</h2>
              {plan.concepts.map((c, i) => (
                <p key={i} className="mb-2">
                  <strong>{c.term}:</strong> {c.plain}
                </p>
              ))}
            </div>
          ) : safePillarIdx === plan.pillars.length + 1 ? (
            <div className="card p-4 fade-in">
              <h2 className="section-title h5">Tools they will expect you to know</h2>
              <div className="d-flex flex-wrap gap-2">
                {planTools(plan).map((t, i) => (
                  <span key={i} className="badge badge-soft fs-6">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ) : safePillarIdx === plan.pillars.length + 2 ? (
            <div className="card p-4 fade-in">
              <h2 className="section-title h5">Expert habits</h2>
              <ul className="mb-0">
                {plan.habits.map((h, i) => (
                  <li key={i} className="mb-1">
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="card p-4 fade-in">
              <h2 className="section-title h5">Pitfalls to avoid</h2>
              <ul className="mb-0">
                {plan.pitfalls.map((p, i) => (
                  <li key={i} className="mb-1">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </StepCarousel>
      )}

      {section === "drills" && (
        <StepCarousel
          label="Drills"
          total={plan.drills.length}
          index={safeDrillIdx}
          onChange={setDrillIdx}
          title={`${plan.drills[safeDrillIdx]?.title ?? "Drill"} \u2014 ${safeDrillIdx + 1} of ${plan.drills.length}`}
        >
          {(() => {
            const d = plan.drills[safeDrillIdx];
            const i = safeDrillIdx;
            if (!d) return null;
            const key = `${plan.id}-${i}`;
            const t = props.timers[key];
            const left = t ? t.left : d.minutes * 60;
            const running = !!t?.running;
            const finished = !!t && t.left === 0;
            return (
              <div className="card drill-card p-4 fade-in">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <h3 className="section-title h5 mb-1">{d.title}</h3>
                  <span className="badge badge-soft flex-shrink-0">{d.minutes} min</span>
                </div>
                <p className="mb-2">{d.task}</p>
                <p className="text-muted small mb-3">
                  <strong>Deliverable:</strong> {d.deliverable}
                </p>
                <div className="d-flex align-items-center gap-3 mt-auto flex-wrap">
                  <span className="timer-display" aria-label="Drill timer">
                    {fmtClock(left)}
                  </span>
                  <div className="d-flex gap-2">
                    {running ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-warning"
                        onClick={() => props.pauseTimer(plan.id, i)}
                      >
                        Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => props.startTimer(plan.id, i, d.minutes)}
                      >
                        {t && left < d.minutes * 60 ? "Resume" : "Start timer"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => props.resetTimer(plan.id, i, d.minutes)}
                    >
                      Reset
                    </button>
                  </div>
                </div>
                {finished && (
                  <div className="alert alert-success mt-3 mb-0 py-2" role="status">
                    Time&apos;s up — nice work. Talk through your deliverable out loud once.
                  </div>
                )}
              </div>
            );
          })()}
        </StepCarousel>
      )}

      {section === "cheatsheet" && <CheatSheetSection plan={plan} />}
    </div>
  );
}

/* ---------- One question card (used by both practice views) ---------- */

interface QuestionCardProps {
  plan: Plan;
  q: PrepQuestion;
  /** 0-based position in the displayed question list. */
  index: number;
  /** Total questions in the displayed list (grows with follow-ups). */
  total: number;
  answerText: string;
  savedScore: AnswerScore | null;
  /** Attempt count (1 on first try; retry counts up). */
  attempts?: number;
  /** Score of the previous attempt, if any. */
  prevScore?: number | null;
  /** Quick clear sheet for a sub-70 answer (from the score, or carried through a retry). */
  clearSheet?: ClearSheet | null;
  /** Pickable example answers for the learn panel (present when clearSheet is). */
  examples?: ExampleAnswer[] | null;
  /** Label naming the question this follow-up targets, e.g. "Q3". */
  followUpOf?: string;
  setAnswerText: (planId: string, qId: string, text: string) => void;
  appendAnswerText: (planId: string, qId: string, chunk: string) => void;
  handleScore: (plan: Plan, qId: string) => void;
  /** "Try this question again" — clears the answer, keeps the attempt count. */
  onRetry?: () => void;
  /** One-by-one view only: advance to the next question from the score card. */
  onNext?: () => void;
  /** One-by-one view only: this is the last question. */
  isLast?: boolean;
}

function QuestionCard(props: QuestionCardProps) {
  const { plan, q } = props;
  const wordCount = props.answerText.trim() ? props.answerText.trim().split(/\s+/).length : 0;

  const [speaking, setSpeaking] = useState(false);
  const [ttsSupported] = useState(() => isSpeechSynthesisSupported());
  const [ttsNote, setTtsNote] = useState("");
  /** Which example answer the candidate just picked (shows the "edit it" hint). */
  const [usedExample, setUsedExample] = useState<number | null>(null);

  // Reset the picked-example hint when the card switches to another question.
  useEffect(() => {
    setUsedExample(null);
  }, [q.id]);

  // Plain-text scored feedback, for the live voice to read aloud while
  // its session is open. Scores always come from the keyword rubric.
  const scoreSummary = props.savedScore
    ? `You scored ${props.savedScore.score} out of 100. ${
        props.savedScore.strengths.length
          ? `What worked: ${props.savedScore.strengths.join("; ")} `
          : ""
      }${
        props.savedScore.gaps.length
          ? `What to improve: ${props.savedScore.gaps.join("; ")} `
          : ""
      }A stronger rewrite: ${props.savedScore.rewrite}`
    : null;

  // Stop any read-aloud when this card unmounts.
  useEffect(() => () => stopSpeaking(), []);

  function handleHearQuestion() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!ttsSupported) {
      setTtsNote("Reading aloud isn't supported in this browser — try Chrome or Safari.");
      return;
    }
    setTtsNote("");
    const ok = speakText(q.text, () => setSpeaking(false));
    setSpeaking(ok);
    if (!ok) setTtsNote("Reading aloud couldn't start in this browser.");
  }

  return (
    <div className="card p-4 question-card" id={`q-${q.id}`}>
      <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
        <span className="d-flex gap-2 flex-wrap">
          <span className="badge badge-soft">{q.category}</span>
          <span className="badge text-bg-primary" title={`Practice angle: ${aspectFor(q)}`}>
            {aspectFor(q)}
          </span>
          {q.followUpFor && (
            <span className="badge text-bg-info" title={props.followUpOf ? `Follows up ${props.followUpOf}` : "Follow-up question"}>
              Follow-up{props.followUpOf ? ` · ${props.followUpOf}` : ""}
            </span>
          )}
          {q.tailoredFrom && (
            <span
              className="badge badge-tailored"
              title={`Tailored from: ${q.tailoredFrom}`}
            >
              Tailored · {q.tailoredFrom}
            </span>
          )}
          {props.savedScore && (
            <span className="badge text-bg-success">Scored {props.savedScore.score}/100</span>
          )}
          {(props.attempts ?? 1) > 1 && (
            <span className="badge badge-soft">Attempt {props.attempts}</span>
          )}
        </span>
        <span className="text-muted small">
          Question {props.index + 1} of {props.total} in your practice
          list{q.followUpFor ? " (follow-up \u2014 not counted in readiness)" : ""}
        </span>
      </div>
      <h2 className="section-title h4 mt-2">{q.text}</h2>
      <div className="d-flex gap-2 flex-wrap mb-2 no-print">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={handleHearQuestion}
          aria-pressed={speaking}
        >
          {speaking ? "■ Stop reading" : "🔊 Hear the question"}
        </button>
      </div>
      {ttsNote && <p className="text-muted small mb-2">{ttsNote}</p>}
      <p className="text-muted">
        <strong>What to show:</strong> {q.whatToShow}
      </p>
      <p className="text-muted">
        <strong>What the hiring manager is checking:</strong> {managerCheckFor(q)}
      </p>
      <label htmlFor={`answer-${q.id}`} className="form-label fw-semibold">
        Your answer
      </label>
      <textarea
        id={`answer-${q.id}`}
        className="form-control"
        rows={6}
        value={props.answerText}
        onChange={(e) => props.setAnswerText(plan.id, q.id, e.target.value)}
        placeholder="Type your answer as you would say it — a real example, with a number if you can. Or tap the mic and speak it."
      />
      <div className="mt-2 no-print">
        <LiveVoiceAnswer
          key={q.id}
          question={q}
          onTranscript={(chunk) => props.appendAnswerText(plan.id, q.id, chunk)}
          scoreSummary={scoreSummary}
        />
      </div>
      <div className="d-flex justify-content-between align-items-center mt-2 flex-wrap gap-2">
        <span className="text-muted small">{wordCount} words</span>
        <button
          type="button"
          className="btn btn-primary"
          disabled={props.answerText.trim().length < 5}
          onClick={() => props.handleScore(plan, q.id)}
        >
          Score my answer
        </button>
      </div>
      {props.savedScore && (
        <div className="mt-4 pt-3 border-top fade-in">
          <div className="row g-4 align-items-center">
            <div className="col-md-4">
              <ScoreGauge score={props.savedScore.score} />
            </div>
            <div className="col-md-8">
              {props.savedScore.strengths.length > 0 && (
                <>
                  <h3 className="section-title h5">What worked</h3>
                  <ul className="mb-3">
                    {props.savedScore.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </>
              )}
              {props.savedScore.gaps.length > 0 && (
                <>
                  <h3 className="section-title h5">What to improve</h3>
                  <ul className="mb-3">
                    {props.savedScore.gaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </>
              )}
              <h3 className="section-title h5">A stronger rewrite</h3>
              <p className="mb-0">{props.savedScore.rewrite}</p>
              {props.onNext && (
                <button
                  type="button"
                  className="btn btn-primary mt-3 no-print"
                  onClick={props.onNext}
                >
                  Next question →
                </button>
              )}
              {props.isLast && (
                <p className="text-muted small mt-3 mb-0">
                  That was the last question — your session summary is at the top of
                  this page.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {props.clearSheet && (
        <div className="mt-4 p-3 learn-panel fade-in">
          <h3 className="section-title h5">Learn it, then retry</h3>
          <p className="mb-2">
            <strong>The idea:</strong> {props.clearSheet.concept}
          </p>
          <p className="mb-1">
            <strong>A strong answer must hit:</strong>
          </p>
          <ul className="mb-2">
            {props.clearSheet.keyPoints.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          <p className="mb-1">
            <strong>Shape of a good answer:</strong>
          </p>
          <ol className="mb-3">
            {props.clearSheet.outline.map((o, i) => (
              <li key={i} className="mb-1">
                {o}
              </li>
            ))}
          </ol>
          {props.examples && props.examples.length > 0 && (
            <div className="mt-3">
              <h4 className="section-title h6">
                Example answers — pick one and make it yours
              </h4>
              <p className="text-muted small mb-2">
                Don&apos;t memorise these word for word — pick the one closest to your
                experience and rewrite it with your own numbers and names.
              </p>
              {props.examples.map((ex, i) => (
                <div key={i} className="card p-3 mb-2 bg-body-tertiary">
                  <span className="badge badge-soft mb-2 align-self-start">{ex.angle}</span>
                  <p className="mb-2">{ex.text}</p>
                  <div className="d-flex align-items-center gap-2 flex-wrap no-print">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => {
                        // Append, don't replace: the note says the example is
                        // "added to your answer above", so the user's own
                        // words stay. Empty box: just fill it.
                        const existing = props.answerText.trim();
                        props.setAnswerText(
                          plan.id,
                          q.id,
                          existing
                            ? `${props.answerText}\n\n${ex.text}`
                            : ex.text,
                        );
                        setUsedExample(i);
                      }}
                    >
                      Use this answer
                    </button>
                    {usedExample === i && (
                      <span className="text-muted small">
                        Added to your answer above — rewrite it with your own details,
                        then tap Score my answer.
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {props.onRetry && (
            <button
              type="button"
              className="btn btn-primary no-print"
              onClick={props.onRetry}
            >
              Try this question again
            </button>
          )}
          <p className="text-muted small mt-2 mb-0">
            Read it once (under a minute), then answer again — the follow-up
            questions added below target the same gap.
          </p>
        </div>
      )}
      {props.savedScore &&
        props.savedScore.score >= PASS_SCORE &&
        props.prevScore != null &&
        props.prevScore < PASS_SCORE && (
          <div className="alert alert-success mt-3 mb-0" role="status">
            Got it — that answer scored {props.savedScore.score}/100, up from{" "}
            {props.prevScore}. This area&apos;s rating has moved up.
          </div>
        )}
    </div>
  );
}

/* ---------- Practice: adaptive learning loop ---------- */

interface PracticeViewProps {
  plan: Plan;
  /** Base + tailored + follow-up questions (grows as you learn). */
  questions: PrepQuestion[];
  qIndex: number;
  setQIndex: (n: number) => void;
  answers: Record<string, Record<string, SavedAnswer>>;
  setAnswerText: (planId: string, qId: string, text: string) => void;
  appendAnswerText: (planId: string, qId: string, chunk: string) => void;
  handleScore: (plan: Plan, qId: string) => void;
  handleRetry: (plan: Plan, qId: string) => void;
  retryWeakest: (plan: Plan) => PrepQuestion | null;
  /** Card id parked by a cross-view jump (Daily Drill); null when none. */
  pendingScroll: string | null;
  onPendingScrollDone: () => void;
  onOpenPlan: () => void;
  onBack: () => void;
  /** Open the voice mock interview for this plan. */
  onStartMock: () => void;
}

function PracticeView(props: PracticeViewProps) {
  const { plan, questions } = props;
  const total = questions.length;
  const safeIndex = Math.min(props.qIndex, Math.max(0, total - 1));
  const q = questions[safeIndex];
  /** Carousel step: 0 = readiness overview, 1..total = questions[step - 1]. */
  const [step, setStep] = useState(0);
  const safeStep = Math.min(step, total);
  /** Move the carousel; keeps qIndex in sync so the question card, the
   * dots and the drill jump all agree on the current question. */
  function goToStep(n: number) {
    const c = Math.max(0, Math.min(n, total));
    setStep(c);
    if (c > 0) props.setQIndex(c - 1);
  }
  // A different plan starts back at the overview.
  useEffect(() => {
    setStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.id]);
  // Scored count, base questions only: follow-ups appended by the
  // learn-and-retry loop do NOT count toward any total or average —
  // otherwise readiness drops and averages drift just because a follow-up
  // was added, which is not a real regression. The session summary, list
  // header, area cards and readiness all use this same base-only set so
  // the panels agree with each other.
  const scored = scoredCountForList(props.answers, plan.id, plan.questions);
  const baseTotal = plan.questions.length;
  const baseScored = scored; // same base-only count; alias kept for readability
  // Technical domain for this plan (stored at generation; re-detected for
  // plans saved before domains existed).
  const domainLabel =
    plan.domain ?? detectDomain(plan.input.role, plan.input.focus)?.label ?? null;
  // Question mix across the seven angles — every angle is listed with its
  // count, so the candidate can see at a glance that all angles are covered.
  // Base questions only: the mix must sum to baseTotal, not grow
  // when follow-ups are appended (they are retries, not new angles).
  const mix = aspectCounts(plan.questions);

  // Step-by-step carousel is the default — one thing at a time.
  // "Full list" is still there for free-flow answering in any order.
  const [listView, setListView] = useState(false);

  const allScored = baseTotal > 0 && baseScored === baseTotal;

  // Per-area aggregates, BASE questions only (see the note on `scored`
  // above): a follow-up's score must not change an area's average or
  // answered count, or the area cards disagree with the session summary.
  const areas = useMemo(() => {
    const byCat = new Map<string, { total: number; scores: number[] }>();
    for (const qq of plan.questions) {
      const entry = byCat.get(qq.category) ?? { total: 0, scores: [] };
      entry.total += 1;
      const s = props.answers[plan.id]?.[qq.id]?.score?.score;
      if (typeof s === "number") entry.scores.push(s);
      byCat.set(qq.category, entry);
    }
    return [...byCat.entries()]
      .map(([cat, e]) => ({
        cat,
        total: e.total,
        answered: e.scores.length,
        avg: e.scores.length
          ? Math.round(e.scores.reduce((a, s) => a + s, 0) / e.scores.length)
          : null,
      }))
      .sort((a, b) => (a.avg ?? -1) - (b.avg ?? -1));
  }, [plan.questions, plan.id, props.answers]);

  // Readiness = average of the per-area averages, penalised for unanswered
  // base questions (multiplied by the share of base questions answered).
  // Areas with no scored question yet do not count toward the average.
  const readiness = useMemo(() => {
    const practised = areas.filter((a) => a.avg !== null);
    if (practised.length === 0) return { pct: 0, areasPractised: 0 };
    const areaAvg =
      practised.reduce((sum, a) => sum + (a.avg ?? 0), 0) / practised.length;
    const share = baseTotal > 0 ? baseScored / baseTotal : 0;
    return { pct: Math.round(areaAvg * share), areasPractised: practised.length };
  }, [areas, baseScored, baseTotal]);

  // Session summary: shown as soon as anything is scored, not only when
  // every question is done — the breakdown lists the answered BASE
  // questions; follow-ups are retries of a base question, so they do not
  // add to the answered/total counts (keeps the summary's total at the
  // same base count the readiness panel uses).
  const summary = useMemo(() => {
    if (scored === 0) return null;
    const rows = plan.questions
      .map((qq, i) => ({
        i,
        q: qq,
        score: props.answers[plan.id]?.[qq.id]?.score?.score ?? null,
      }))
      .filter(
        (r): r is { i: number; q: PrepQuestion; score: number } =>
          r.score !== null,
      );
    const overall = Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length);
    const byCategory = new Map<string, number[]>();
    for (const r of rows) {
      const arr = byCategory.get(r.q.category) ?? [];
      arr.push(r.score);
      byCategory.set(r.q.category, arr);
    }
    const catAvgs = [...byCategory.entries()]
      .map(([cat, scores]) => ({
        cat,
        avg: Math.round(scores.reduce((a, s) => a + s, 0) / scores.length),
      }))
      .sort((a, b) => b.avg - a.avg);
    return {
      rows,
      overall,
      strongest: catAvgs[0],
      weakest: catAvgs[catAvgs.length - 1],
      answered: rows.length,
      unanswered: baseTotal - rows.length,
    };
  }, [scored, questions, plan, props.answers]);

  // Focus next: weakest areas first — each names its weakest question and
  // the one thing to fix (its first gap), or its first unanswered question.
  // Unpractised ANGLES are gaps too: an angle with zero answered questions
  // is listed first as "not yet practised", so the candidate can see which
  // angle is still open.
  const focusNext = useMemo(() => {
    const areaEntries = areas
      .filter((a) => a.avg === null || a.avg < PASS_SCORE)
      .map((a) => {
        const inArea = plan.questions.filter((qq) => qq.category === a.cat);
        const scoredInArea = inArea
          .map((qq) => ({
            qq,
            i: questions.indexOf(qq),
            s: props.answers[plan.id]?.[qq.id]?.score,
          }))
          .filter((x) => x.s)
          .sort((x, y) => (x.s?.score ?? 0) - (y.s?.score ?? 0));
        const weakest = scoredInArea[0];
        const firstUnanswered = inArea.find(
          (qq) => !props.answers[plan.id]?.[qq.id]?.score,
        );
        const target = weakest?.qq ?? firstUnanswered ?? inArea[0];
        return {
          area: a,
          weakestQ: target,
          weakestIndex: questions.indexOf(target),
          fix: weakest?.s?.gaps?.[0] ?? "Not attempted yet — start with this one.",
        };
      });
    const targeted = new Set(areaEntries.map((e) => e.weakestQ.id));
    const angleEntries = aspectCounts(plan.questions)
      .filter((m) => {
        const answeredInAspect = plan.questions.filter(
          (qq) =>
            aspectFor(qq) === m.aspect &&
            props.answers[plan.id]?.[qq.id]?.score,
        ).length;
        return answeredInAspect === 0;
      })
      .map((m) => {
        const first = plan.questions.find((qq) => aspectFor(qq) === m.aspect);
        if (!first || targeted.has(first.id)) return null;
        return {
          area: {
            cat: `${m.aspect} angle`,
            total: m.count,
            answered: 0,
            avg: null as number | null,
          },
          weakestQ: first,
          weakestIndex: questions.indexOf(first),
          fix: "Not yet practised — this angle is still open. Start with this one.",
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return [...angleEntries, ...areaEntries];
  }, [areas, questions, plan.id, props.answers]);

  // Average of the BASE questions scored so far (list-view progress
  // line) — same base-only set as the summary, so the two averages agree.
  const scoredAvg = useMemo(() => {
    const scores = plan.questions
      .map((qq) => props.answers[plan.id]?.[qq.id]?.score?.score)
      .filter((s): s is number => typeof s === "number");
    return scores.length
      ? Math.round(scores.reduce((a, s) => a + s, 0) / scores.length)
      : null;
  }, [plan, props.answers]);

  /** Jump-scroll a card to the top at once, in every browser.
   * "instant" alone is not enough: a browser that does not know the
   * "instant" keyword treats it as "auto", and Bootstrap's smooth
   * scroll-behavior on :root then ANIMATES the jump — the Nov 29
   * symptom (tap Q1, still looking at Q13 a second later). Forcing the
   * root to "auto" for the jump makes it a single jump everywhere; the
   * previous value is restored right after (the scroll itself is
   * synchronous, so restoring immediately is safe). */
  function instantScrollTo(el: HTMLElement) {
    const root = document.documentElement;
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    el.scrollIntoView({ behavior: "instant", block: "start" });
    root.style.scrollBehavior = prev;
  }

  /** Scroll a question card exactly to the top of the viewport.
   * MUST be instant, not "auto": Bootstrap 5.3 sets `scroll-behavior:
   * smooth` on :root, so behavior "auto" ANIMATES the scroll over ~1–1.5s
   * for a long list — anyone checking <1s after the click sees the page
   * mid-scroll several cards short (jump Q23 → Q19, drill Q4 → Q3, twice
   * in a row). "instant" overrides the CSS smooth scrolling — see
   * instantScrollTo for the browsers that ignore that keyword. The sticky
   * navbar is handled by .question-card's scroll-margin-top (90px). A rAF
   * re-check corrects the position once if layout shifted after the
   * scroll (fonts, panels). */
  function scrollToQuestionCard(id: string) {
    const el = document.getElementById(`q-${id}`);
    if (!el) return;
    instantScrollTo(el);
    requestAnimationFrame(() => {
      const top = el.getBoundingClientRect().top;
      if (top < 70 || top > 160) {
        instantScrollTo(el);
      }
    });
  }

  /** Consume a parked cross-view jump (Daily Drill) once the cards exist. */
  useEffect(() => {
    if (!props.pendingScroll) return;
    const id = props.pendingScroll;
    if (!questions.some((qq) => qq.id === id)) {
      // Stale target (different plan) — drop it rather than scrolling nowhere.
      props.onPendingScrollDone();
      return;
    }
    if (!listView) {
      // Carousel mode: show the drill question as its step.
      const idx = questions.findIndex((qq) => qq.id === id);
      if (idx >= 0) {
        setStep(idx + 1);
        props.setQIndex(idx);
      }
      props.onPendingScrollDone();
      return;
    }
    const el = document.getElementById(`q-${id}`);
    if (el) {
      // Instant: see scrollToQuestionCard — Bootstrap's smooth
      // scroll-behavior would animate this and land mid-list.
      instantScrollTo(el);
      props.onPendingScrollDone();
    }
    // Card not rendered yet: leave it parked; this effect re-runs when
    // `questions` changes (view mount, follow-ups appended).
  }, [props.pendingScroll, questions, listView]);

  /** Jump to a question: in list view scroll to its card, otherwise show it. */
  function jumpToQuestion(i: number) {
    props.setQIndex(i);
    if (listView) {
      scrollToQuestionCard(questions[i].id);
    } else {
      goToStep(i + 1);
    }
  }

  /** "Practice weakest again": go to the weakest AREA's weakest question
   * (the target retryWeakest picks — same definition as the session
   * summary's "Weakest area"). Navigation only — it never clears
   * anything (see Home). */
  function handleRetryWeakest() {
    const target = props.retryWeakest(plan);
    if (!target) return;
    if (listView) {
      scrollToQuestionCard(target.id);
    } else {
      goToStep(questions.indexOf(target) + 1);
    }
  }

  /** Clear sheet for a card: from its live sub-70 score, or carried through a retry. */
  function clearSheetFor(qq: PrepQuestion): ClearSheet | null {
    const saved = props.answers[plan.id]?.[qq.id];
    if (saved?.score && saved.score.score < PASS_SCORE) {
      return buildClearSheet(qq, saved.score.gaps, plan);
    }
    if (!saved?.score && saved?.learnFrom) {
      return buildClearSheet(qq, saved.learnFrom.gaps, plan);
    }
    return null;
  }

  /** Shared props for one question card (list and one-by-one views). */
  function questionCardProps(qq: PrepQuestion, i: number) {
    const s = props.answers[plan.id]?.[qq.id];
    const sheet = clearSheetFor(qq);
    const followUpOf = qq.followUpFor
      ? `Q${questions.findIndex((x) => x.id === qq.followUpFor) + 1}`
      : undefined;
    return {
      plan,
      q: qq,
      index: i,
      total,
      answerText: s?.text ?? "",
      savedScore: s?.score ?? null,
      attempts: s?.attempts ?? 1,
      prevScore: s?.prevScore ?? null,
      clearSheet: sheet,
      // Pickable example answers — only when the learn panel is showing.
      examples: sheet ? buildExamples(qq, plan) : null,
      followUpOf,
      setAnswerText: props.setAnswerText,
      appendAnswerText: props.appendAnswerText,
      handleScore: props.handleScore,
      // Retry is offered from a live sub-70 score; while retrying, the sheet
      // stays visible and the answer box is the retry.
      onRetry:
        s?.score && sheet ? () => props.handleRetry(plan, qq.id) : undefined,
    };
  }

  return (
    <div className="fade-in">
      <button type="button" className="btn btn-link ps-0 no-print" onClick={props.onBack}>
        ← All plans
      </button>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-1">
        <div>
          <h1 className="section-title h3 mb-1">{planHeadline(plan)}</h1>
          <p className="text-muted mb-0">
            {displayRole(plan.input)} · Interview {plan.input.timing} ·{" "}
            <button
              type="button"
              className="btn btn-link p-0 align-baseline"
              onClick={props.onOpenPlan}
            >
              see My plan
            </button>
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <span className="badge badge-soft">{plan.input.level}</span>
          {domainLabel && <span className="badge text-bg-primary">Domain: {domainLabel}</span>}
          {plan.input.company && <span className="badge badge-soft">{plan.input.company}</span>}
          <span className="badge badge-soft">{fmtDate(plan.createdAt)}</span>
        </div>
      </div>
      <p className="text-muted small mb-0 mt-2">
        Question mix ({baseTotal} base questions; follow-ups not counted) —{" "}
        {mix.map((m) => `${m.aspect} ${m.count}`).join(" · ")}
      </p>
      {!domainLabel && (
        <p className="text-muted small mb-0 mt-1">
          No stack detected — add it to the Focus field (e.g. .NET, Java) for
          stack-specific questions.
        </p>
      )}

      <div
        className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 no-print"
        role="group"
        aria-label="Question layout"
      >
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className={`btn btn-outline-primary ${listView ? "active" : ""}`}
                onClick={() => setListView(true)}
              >
                Full list
              </button>
              <button
                type="button"
                className={`btn btn-outline-primary ${!listView ? "active" : ""}`}
                onClick={() => { setStep(safeIndex + 1); setListView(false); }}
              >
                One by one
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm no-print"
              onClick={props.onStartMock}
            >
              🎙️ Mock interview
            </button>
            {listView && (
              <span className="text-muted small">
                {baseScored} of {baseTotal} answered
                {scoredAvg !== null ? ` · average ${scoredAvg}/100` : ""}
                {" · "}answer any question, in any order
              </span>
            )}
          </div>

      {listView ? (
        <>
      {/* Interview readiness */}
      <div className="card p-4 mb-3 mt-3">
        <div className="row g-4 align-items-center">
          <div className="col-md-3 text-center">
            <div className="display-5 fw-bold">{readiness.pct}%</div>
            <div className="fw-semibold">{readinessVerdict(readiness.pct)}</div>
            <div className="text-muted small">interview readiness</div>
          </div>
          <div className="col-md-9">
            <div
              className="progress mb-2"
              role="progressbar"
              aria-valuenow={readiness.pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Interview readiness"
            >
              <div
                className="progress-bar"
                style={{ width: `${readiness.pct}%`, transition: "width 0.5s ease" }}
              />
            </div>
            <p className="text-muted small mb-2">
              Readiness = average area score × share of base questions answered
              — {baseScored} of {baseTotal} answered,{" "}
              {readiness.areasPractised} of {areas.length} areas practised.
              Follow-up questions don&apos;t count toward the total. A question
              counts as learned at 70+.
            </p>
            {focusNext.length > 0 && (
              <>
                <h3 className="section-title h6 mb-1">Focus next</h3>
                <ul className="mb-0">
                  {focusNext.slice(0, 3).map((f) => (
                    <li key={f.area.cat} className="mb-1">
                      <strong>{f.area.cat}</strong> (
                      {areaRatingLabel(f.area.avg, f.area.answered)}) —{" "}
                      <button
                        type="button"
                        className="btn btn-link p-0 align-baseline text-start"
                        onClick={() => jumpToQuestion(f.weakestIndex)}
                      >
                        {f.weakestQ.text}
                      </button>
                      <br />
                      <span className="text-muted small">Fix this: {f.fix}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {scored > 0 && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm mt-2 no-print"
                onClick={handleRetryWeakest}
              >
                Practice weakest again
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Your areas */}
      <div className="card p-4 mb-3">
        <h2 className="section-title h5 mb-3">Your areas</h2>
        <div className="row g-2">
          {areas.map((a) => (
            <div key={a.cat} className="col-md-6 col-lg-4">
              <div className="border rounded p-3 h-100">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <strong>{a.cat}</strong>
                  <span
                    className={`badge ${
                      a.avg !== null && a.avg >= 80
                        ? "text-bg-success"
                        : a.avg !== null && a.avg >= 60
                          ? "text-bg-warning"
                          : a.avg !== null
                            ? "text-bg-danger"
                            : "badge-soft"
                    }`}
                  >
                    {areaRatingLabel(a.avg, a.answered)}
                  </span>
                </div>
                <p className="text-muted small mb-0 mt-1">
                  {a.answered} of {a.total} answered
                  {a.avg !== null ? ` · average ${a.avg}/100` : ""}
                </p>
                {a.avg !== null && (
                  <div
                    className="progress mt-2"
                    role="progressbar"
                    aria-valuenow={a.avg}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${a.cat} average score`}
                  >
                    <div className="progress-bar" style={{ width: `${a.avg}%` }} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

          {summary && (
            <div className="card p-4 mb-3 fade-in" role="status">
              <h2 className="section-title h4">Your session summary</h2>
              <p className="text-muted">
                {allScored
                  ? `All ${baseTotal} questions answered and scored.`
                  : `${summary.answered} of ${baseTotal} answered so far — average ${summary.overall}/100. ${summary.unanswered} still to practise.`}
              </p>
              <div className="row g-4 align-items-center">
                <div className="col-md-4">
                  <ScoreGauge score={summary.overall} />
                  <p className="text-center text-muted small mb-0">overall average</p>
                </div>
                <div className="col-md-8">
                  <p className="mb-1">
                    <strong>Strongest area:</strong> {summary.strongest.cat} (
                    {summary.strongest.avg}/100)
                  </p>
                  <p className="mb-3">
                    <strong>Weakest area:</strong> {summary.weakest.cat} ({summary.weakest.avg}
                    /100)
                  </p>
                  <h3 className="section-title h6">Per-question breakdown</h3>
                  <ul className="list-unstyled mb-3">
                    {summary.rows.map((r) => (
                      <li key={r.q.id} className="d-flex justify-content-between gap-2 mb-1">
                        <button
                          type="button"
                          className="btn btn-link p-0 text-start"
                          onClick={() => jumpToQuestion(r.i)}
                        >
                          Q{r.i + 1} · {r.q.category}
                        </button>
                        <span className="fw-semibold flex-shrink-0">{r.score}/100</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleRetryWeakest}
                  >
                    Practice weakest again
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="d-flex flex-wrap gap-2 mb-3 no-print" role="group" aria-label="Jump to a question">
            {questions.map((qq, i) => {
              const s = props.answers[plan.id]?.[qq.id]?.score;
              return (
                <button
                  key={qq.id}
                  type="button"
                  className={`q-dot ${i === safeIndex ? "current" : ""} ${s ? "scored" : ""}`}
                  onClick={() => jumpToQuestion(i)}
                  aria-label={`Question ${i + 1}${s ? `, scored ${s.score}` : ""}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          {listView ? (
            <div className="d-flex flex-column gap-3">
              {questions.map((qq, i) => (
                <QuestionCard key={qq.id} {...questionCardProps(qq, i)} />
              ))}
            </div>
          ) : (
            q && (
              <>
                <div className="mb-3">
                  <QuestionCard
                    {...questionCardProps(q, safeIndex)}
                    onNext={
                      safeIndex < total - 1
                        ? () => props.setQIndex(safeIndex + 1)
                        : undefined
                    }
                    isLast={safeIndex === total - 1}
                  />
                </div>

                <div className="d-flex justify-content-between no-print">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={safeIndex === 0}
                    onClick={() => props.setQIndex(safeIndex - 1)}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={safeIndex === total - 1}
                    onClick={() => props.setQIndex(safeIndex + 1)}
                  >
                    Next →
                  </button>
                </div>
              </>
            )
          )}
        </>
      ) : (
        <StepCarousel
          label="Practice"
          total={total + 1}
          index={safeStep}
          onChange={goToStep}
          title={
            safeStep === 0
              ? `Readiness \u2014 1 of ${total + 1}`
              : `Question ${safeStep} of ${total}`
          }
        >
          {safeStep === 0 ? (
            <div className="fade-in">
              {/* Readiness — one short line, not a paragraph */}
              <div className="card p-4 mb-3">
                <div className="row g-4 align-items-center">
                  <div className="col-md-3 text-center">
                    <div className="display-5 fw-bold">{readiness.pct}%</div>
                    <div className="fw-semibold">{readinessVerdict(readiness.pct)}</div>
                    <div className="text-muted small">interview readiness</div>
                  </div>
                  <div className="col-md-9">
                    <div
                      className="progress mb-2"
                      role="progressbar"
                      aria-valuenow={readiness.pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Interview readiness"
                    >
                      <div
                        className="progress-bar"
                        style={{ width: `${readiness.pct}%`, transition: "width 0.5s ease" }}
                      />
                    </div>
                    <p className="text-muted small mb-2">
                      {baseScored} of {baseTotal} answered · {readiness.areasPractised} of{" "}
                      {areas.length} areas practised · learned at 70+.
                    </p>
                    {focusNext.length > 0 && (
                      <>
                        <h3 className="section-title h6 mb-1">Focus next</h3>
                        <ul className="mb-0">
                          {focusNext.slice(0, 3).map((f) => (
                            <li key={f.area.cat} className="mb-1">
                              <strong>{f.area.cat}</strong> (
                              {areaRatingLabel(f.area.avg, f.area.answered)}) —{" "}
                              <button
                                type="button"
                                className="btn btn-link p-0 align-baseline text-start"
                                onClick={() => jumpToQuestion(f.weakestIndex)}
                              >
                                {f.weakestQ.text}
                              </button>
                              <br />
                              <span className="text-muted small">Fix this: {f.fix}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {scored > 0 && (
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm mt-2 no-print"
                        onClick={handleRetryWeakest}
                      >
                        Practice weakest again
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Your areas — bar chart, one short row per area */}
              <div className="card p-4 mb-3">
                <h2 className="section-title h5 mb-3">Your areas</h2>
                <AreaBars areas={areas} />
                <p className="text-muted small mb-0 mt-2">
                  {areas.filter((a) => a.avg !== null).length} of {areas.length} areas scored
                  so far.
                </p>
              </div>

              {summary && (
                <div className="card p-4 mb-3 fade-in" role="status">
                  <h2 className="section-title h4">Your session summary</h2>
                  <p className="text-muted">
                    {allScored
                      ? `All ${baseTotal} questions answered and scored.`
                      : `${summary.answered} of ${baseTotal} answered so far — average ${summary.overall}/100. ${summary.unanswered} still to practise.`}
                  </p>
                  <div className="row g-4 align-items-center">
                    <div className="col-md-4">
                      <ScoreGauge score={summary.overall} />
                      <p className="text-center text-muted small mb-0">overall average</p>
                    </div>
                    <div className="col-md-8">
                      <p className="mb-1">
                        <strong>Strongest area:</strong> {summary.strongest.cat} (
                        {summary.strongest.avg}/100)
                      </p>
                      <p className="mb-3">
                        <strong>Weakest area:</strong> {summary.weakest.cat} ({summary.weakest.avg}
                        /100)
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleRetryWeakest}
                      >
                        Practice weakest again
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            q && (
              <div className="fade-in">
                <QuestionCard
                  {...questionCardProps(q, safeIndex)}
                  onNext={
                    safeStep < total ? () => goToStep(safeStep + 1) : undefined
                  }
                  isLast={safeStep === total}
                />
              </div>
            )
          )}
        </StepCarousel>
      )}
    </div>
  );
}


function scoredCountForList(
  answers: Record<string, Record<string, SavedAnswer>>,
  planId: string,
  questions: PrepQuestion[],
): number {
  return questions.filter((q) => answers[planId]?.[q.id]?.score).length;
}

/* ---------- Cheat sheet: print-friendly ---------- */

function CheatSheetSection({ plan }: { plan: Plan }) {
  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 no-print">
        <p className="text-muted mb-0">
          Print this one-pager for interview morning — or save it as a PDF.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          Print cheat sheet
        </button>
      </div>

      <div className="cheat-sheet-print">
        <div className="card p-4 mb-4">
          <h2 className="section-title h4">
            Cheat sheet — {displayRole(plan.input)}
            {plan.input.company ? ` · ${plan.input.company}` : ""}
          </h2>
          <p className="text-muted small mb-3">
            Interview {plan.input.timing} · {displayRole(plan.input)}
          </p>
          <ol className="mb-0">
            {plan.cheatSheet.map((c, i) => (
              <li key={i} className="mb-2">
                {c}
              </li>
            ))}
          </ol>
        </div>

        <div className="card p-4">
          <h2 className="section-title h4">Your first 30 days</h2>
          {plan.first30.map((w, i) => (
            <div key={i} className="mb-3">
              <h3 className="h5 mb-1">{w.week}</h3>
              <p className="text-muted mb-1">{w.focus}</p>
              <ul className="mb-0">
                {w.actions.map((a, j) => (
                  <li key={j}>{a}</li>
                ))}
              </ul>
            </div>
          ))}
          <hr />
          <p className="mb-0 small text-muted">
            Must-know tools: {planTools(plan).join(" · ")}
          </p>
        </div>
      </div>
    </div>
  );
}
