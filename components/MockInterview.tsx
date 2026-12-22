// Voice mock interviews — the app asks interview questions by voice,
// the user answers by voice, and the app asks ONE follow-up per
// question, chosen from the answer itself (STAR probing — see
// buildMockFollowUp in lib/mock.ts). Talk only: no typing anywhere in
// this flow. The existing Genie help assistant is untouched.
//
// Voice paths (same as answer capture): Gemini Live first (the shared
// @shared/genie LiveSession engine, same /api/live-token route), with
// the browser voice as fallback — speech synthesis reads the question
// aloud and the shared useSpeechDictation hook captures the answer
// (iOS push-to-talk, desktop continuous + restart, mic primed with
// getUserMedia before start()). Every spoken answer is scored with
// the same keyword rubric as practice answers (lib/generate.ts
// scoreAnswer), so mock scores agree with practice scores.
//
// 3-step flow (standing rule): 1 Set up → 2 Talk → 3 Results, each
// with its own photo + animation, swipe navigation, mobile-fit.
// A finished mock saves to localStorage (ipc-mock-sessions-v1, owned
// by app/page.tsx) and counts toward the 3-session weakness analysis.
// Ending early saves nothing — only finished mocks count.
"use client";

import { useEffect, useRef, useState } from "react";
import MiniCarousel from "./MiniCarousel";
import {
  buildMockFollowUp,
  pickMockQuestions,
  scoreMockAnswer,
  type MockSession,
  type MockTurn,
} from "../lib/mock";
import { aspectFor } from "../lib/generate";
import type { AnswerScore, Plan, PrepQuestion, SavedAnswer } from "../lib/types";
import {
  FREE_DETAILS,
  FREE_NOTE,
  LiveSession,
  checkLiveConfigured,
  fetchLiveToken,
  type LiveFailureKind,
  type LiveVoiceState,
} from "@shared/genie";
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
  useSpeechDictation,
} from "@shared/voice";

function fmtElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function failureNotice(kind: LiveFailureKind): string {
  switch (kind) {
    case "no-key":
      return "Live voice isn't set up yet, so the mock uses your browser's voice instead.";
    case "rate-limited":
      return "The free voice service is busy right now, so the mock uses your browser's voice instead.";
    case "mic-denied":
      return "Microphone access was denied — allow the mic in your browser settings and try again.";
    case "unsupported":
      return "Live voice isn't supported on this device, so the mock uses your browser's voice instead.";
    case "unavailable":
    default:
      return "Live voice couldn't connect, so the mock uses your browser's voice instead.";
  }
}

interface FlowTurn {
  question: PrepQuestion;
  answerText: string;
  score: AnswerScore | null;
  followUpText: string | null;
  followUpAnswerText: string | null;
  followUpScore: AnswerScore | null;
}

export default function MockInterview({
  plan,
  answers,
  sessionCount,
  onComplete,
  onBack,
}: {
  plan: Plan;
  answers: Record<string, Record<string, SavedAnswer>>;
  /** Completed sessions so far — the results step shows "N of 3". */
  sessionCount: number;
  onComplete: (session: MockSession) => void;
  onBack: () => void;
}) {
  const [step, setStep] = useState(0);
  const [length, setLength] = useState<3 | 5>(3);
  /** null = still checking; true/false = Live configured or not. */
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [path, setPath] = useState<"live" | "browser">("live");
  const [liveActive, setLiveActive] = useState(false);
  const [liveState, setLiveState] = useState<LiveVoiceState>("connecting");
  const [notice, setNotice] = useState("");
  const [interim, setInterim] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [showFreeDetails, setShowFreeDetails] = useState(false);
  const [ttsSupported] = useState(() => isSpeechSynthesisSupported());
  const [ttsNote, setTtsNote] = useState("");
  /** Browser-path transcript for the answer in progress. */
  const [currentAnswer, setCurrentAnswer] = useState("");
  /** Turns as they are completed (results step + save). */
  const [turns, setTurns] = useState<FlowTurn[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [expecting, setExpecting] = useState<"base" | "followup">("base");
  const [savedSession, setSavedSession] = useState<MockSession | null>(null);
  /** Two-tap end: first tap arms, second ends. */
  const [endArmed, setEndArmed] = useState(false);

  const sessionRef = useRef<LiveSession | null>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const endArmTimerRef = useRef<number | null>(null);

  // The flow machine lives in a ref so the Live callbacks (created once
  // per session) always drive the latest flow, not a stale closure.
  const flowRef = useRef<{
    questions: PrepQuestion[];
    qIdx: number;
    expecting: "base" | "followup";
    turns: FlowTurn[];
    finished: boolean;
  }>({ questions: [], qIdx: 0, expecting: "base", turns: [], finished: false });
  /** Text to ask when the Live session reaches "listening" (first
   * question, or the current question after a resume). */
  const askOnListenRef = useRef<string | null>(null);
  /** Guard against a double turn-complete firing for one answer. */
  const processingRef = useRef(false);

  // Browser-voice dictation: final chunks append to the answer in
  // progress (never wipe what's already there).
  const currentAnswerRef = useRef("");
  currentAnswerRef.current = currentAnswer;
  const dictation = useSpeechDictation({
    onFinalText: (text) => {
      const t = text.trim();
      if (!t) return;
      setCurrentAnswer((prev) => {
        const sep = prev && !/\s$/.test(prev) ? " " : "";
        return prev + sep + t + " ";
      });
    },
  });

  // Lightweight configured check on mount — mints no token.
  useEffect(() => {
    let cancelled = false;
    void checkLiveConfigured().then((ok) => {
      if (cancelled) return;
      setConfigured(ok);
      if (!ok) {
        setPath("browser");
        setNotice(
          "Live voice isn't set up yet, so the mock uses your browser's voice instead.",
        );
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup on unmount: stop timers, end any Live session.
  useEffect(() => {
    return () => {
      stopTimer();
      stopSpeaking();
      const s = sessionRef.current;
      sessionRef.current = null;
      if (s) s.end("user");
      if (endArmTimerRef.current) window.clearTimeout(endArmTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopTimer() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function startTimer() {
    startTimeRef.current = Date.now();
    setElapsed(0);
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
  }

  function buildSystemInstruction(questions: PrepQuestion[]): string {
    return [
      `You are the interviewer in a voice mock interview for a ${plan.input.role} role (${plan.input.level}). Reply in English only.`,
      "Rules: Ask ONLY the questions I send you, reading each one aloud exactly as written, one at a time. Wait silently for the candidate's answer — do not rush them. Never score the answer, never give feedback on its quality, and never invent a question. Keep every reply to the question itself.",
      `The interview has ${questions.length} questions. What the candidate should show, per question, is in the question I send.`,
    ].join("\n");
  }

  /** Ask a question out loud on the current voice path. */
  function askOutLoud(text: string) {
    if (path === "live") {
      const s = sessionRef.current;
      if (s) {
        s.sendInstruction(
          `Read this question aloud, exactly as written: "${text}" Then wait silently for my answer.`,
        );
      }
    } else {
      if (!ttsSupported) {
        setTtsNote("Reading aloud isn't supported in this browser — read the question on screen, then tap the mic.");
        return;
      }
      setTtsNote("");
      const ok = speakText(text);
      if (!ok) setTtsNote("Reading aloud couldn't start in this browser.");
    }
  }

  /** Finish the mock: build the session from the turns, save it, show results. */
  function finishMock() {
    const flow = flowRef.current;
    if (flow.finished) return;
    flow.finished = true;
    stopTimer();
    stopSpeaking();
    const s = sessionRef.current;
    sessionRef.current = null;
    if (s) s.end("user");
    setLiveActive(false);
    setLiveState("ended");
    setInterim("");
    const sessionTurns: MockTurn[] = flow.turns.map((t) => ({
      questionId: t.question.id,
      questionText: t.question.text,
      category: t.question.category,
      aspect: aspectFor(t.question),
      answerText: t.answerText,
      score: t.score,
      followUpText: t.followUpText,
      followUpAnswerText: t.followUpAnswerText,
      followUpScore: t.followUpScore,
    }));
    const scores = sessionTurns.flatMap((t) =>
      [t.score?.score, t.followUpScore?.score].filter(
        (n): n is number => typeof n === "number",
      ),
    );
    const session: MockSession = {
      id: `mock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      planId: plan.id,
      role: plan.input.role,
      questionCount: flow.questions.length,
      turns: sessionTurns,
      avgScore: scores.length
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : null,
    };
    setSavedSession(session);
    setStep(2);
    onComplete(session);
  }

  /** Advance after a turn is complete: next question, or finish. */
  function advance() {
    const flow = flowRef.current;
    const nextIdx = flow.qIdx + 1;
    if (nextIdx >= flow.questions.length) {
      finishMock();
      return;
    }
    flow.qIdx = nextIdx;
    flow.expecting = "base";
    setQIdx(nextIdx);
    setExpecting("base");
    setCurrentAnswer("");
    setInterim("");
    askOutLoud(flow.questions[nextIdx].text);
  }

  /**
   * One finished spoken answer (base or follow-up). Scores it, asks
   * the follow-up when there is one, otherwise advances. Empty
   * transcripts are ignored — a Live turn-complete with no user words
   * must not skip a question.
   */
  function completeAnswer(text: string) {
    const flow = flowRef.current;
    if (flow.finished) return;
    const t = text.trim();
    if (!t) return;
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      const q = flow.questions[flow.qIdx];
      if (!q) return;
      if (flow.expecting === "base") {
        const score = scoreMockAnswer(t, q, plan.archetype);
        const followUp = buildMockFollowUp(t, score, q);
        const turn: FlowTurn = {
          question: q,
          answerText: t,
          score,
          followUpText: followUp,
          followUpAnswerText: null,
          followUpScore: null,
        };
        flow.turns = [...flow.turns, turn];
        setTurns(flow.turns);
        setCurrentAnswer("");
        setInterim("");
        if (followUp) {
          flow.expecting = "followup";
          setExpecting("followup");
          askOutLoud(followUp);
        } else {
          advance();
        }
      } else {
        const score = scoreMockAnswer(t, q, plan.archetype);
        flow.turns = flow.turns.map((turn, i) =>
          i === flow.turns.length - 1
            ? { ...turn, followUpAnswerText: t, followUpScore: score }
            : turn,
        );
        setTurns(flow.turns);
        setCurrentAnswer("");
        setInterim("");
        advance();
      }
    } finally {
      processingRef.current = false;
    }
  }

  // The Live callbacks read the flow through this ref, so they always
  // call the latest completeAnswer (never a stale closure).
  const handlerRef = useRef({ completeAnswer });
  handlerRef.current = { completeAnswer };

  function handleFailure(kind: LiveFailureKind) {
    const s = sessionRef.current;
    sessionRef.current = null;
    stopTimer();
    setLiveActive(false);
    setLiveState("ended");
    setInterim("");
    setNotice(failureNotice(kind));
    if (kind === "mic-denied") return; // Browser voice would fail the same way.
    setPath("browser");
    // Browser path takes over at the current question: read it aloud
    // so the candidate can answer with the mic.
    const flow = flowRef.current;
    const q = flow.questions[flow.qIdx];
    if (q && !flow.finished) {
      const text = flow.expecting === "followup" && flow.turns[flow.turns.length - 1]?.followUpText
        ? (flow.turns[flow.turns.length - 1].followUpText as string)
        : q.text;
      window.setTimeout(() => askOutLoud(text), 300);
    }
  }

  function startLive() {
    if (sessionRef.current) return;
    const flow = flowRef.current;
    setNotice("");
    setInterim("");
    const session = new LiveSession({
      fetchToken: fetchLiveToken,
      systemInstruction: buildSystemInstruction(flow.questions),
      callbacks: {
        onState: (state) => {
          setLiveState(state);
          if (state === "listening" && askOnListenRef.current) {
            const text = askOnListenRef.current;
            askOnListenRef.current = null;
            session.sendInstruction(
              `Read this question aloud, exactly as written: "${text}" Then wait silently for my answer.`,
            );
          }
        },
        onUserTranscript: (text, isFinal) => {
          setInterim(isFinal ? "" : text);
        },
        onModelTranscript: () => {
          /* The interviewer speaking is shown via the state line. */
        },
        onTurnComplete: (userText) => {
          setInterim("");
          handlerRef.current.completeAnswer(userText);
        },
        onFailure: (kind) => handleFailure(kind),
        onIdleEnd: () => {
          // A minute of silence: commit anything spoken, then stop
          // with a plain note and a Resume button (the talk step
          // stays, nothing is lost — the turn is still open).
          const s = sessionRef.current;
          sessionRef.current = null;
          stopTimer();
          setLiveActive(false);
          setLiveState("ended");
          setInterim("");
          const pending = s?.getPendingUserTranscript() ?? "";
          setNotice(
            pending
              ? "Voice session ended after a minute of silence — your answer so far is saved below. Tap Resume to keep going."
              : "Voice session ended after a minute of silence. Tap Resume to keep going.",
          );
          if (pending.trim()) {
            // Keep the spoken words as the in-progress answer; the
            // candidate finishes it with Resume + the mic, or taps
            // "Done answering" (browser path) / speaks again (Live).
            setCurrentAnswer((prev) => (prev ? `${prev} ${pending.trim()} ` : `${pending.trim()} `));
          }
        },
      },
    });
    sessionRef.current = session;
    setLiveActive(true);
    setLiveState("connecting");
    startTimer();
    void session.start();
  }

  /** Begin (or resume) the mock at the current question. */
  function beginMock() {
    const flow = flowRef.current;
    if (flow.questions.length === 0) {
      const picked = pickMockQuestions(plan, answers, length);
      flow.questions = picked;
      flow.qIdx = 0;
      flow.expecting = "base";
      flow.turns = [];
      flow.finished = false;
      setTurns([]);
      setQIdx(0);
      setExpecting("base");
    }
    setStep(1);
    setSavedSession(null);
    setNotice("");
    const q = flow.questions[flow.qIdx];
    if (!q) return;
    const text =
      flow.expecting === "followup" && flow.turns[flow.turns.length - 1]?.followUpText
        ? (flow.turns[flow.turns.length - 1].followUpText as string)
        : q.text;
    if (path === "live") {
      askOnListenRef.current = text;
      startLive();
    } else {
      askOutLoud(text);
    }
  }

  /** Resume after an idle end: same question, fresh session. */
  function resumeMock() {
    setNotice("");
    const flow = flowRef.current;
    const q = flow.questions[flow.qIdx];
    if (!q) return;
    const text =
      flow.expecting === "followup" && flow.turns[flow.turns.length - 1]?.followUpText
        ? (flow.turns[flow.turns.length - 1].followUpText as string)
        : q.text;
    if (path === "live") {
      askOnListenRef.current = text;
      startLive();
    } else {
      askOutLoud(text);
    }
  }

  /** Skip the current question (no score) and move on. */
  function skipQuestion() {
    const flow = flowRef.current;
    if (flow.finished) return;
    const q = flow.questions[flow.qIdx];
    if (!q) return;
    const turn: FlowTurn = {
      question: q,
      answerText: "",
      score: null,
      followUpText: null,
      followUpAnswerText: null,
      followUpScore: null,
    };
    flow.turns = [...flow.turns, turn];
    setTurns(flow.turns);
    setCurrentAnswer("");
    setInterim("");
    advance();
  }

  /** End early: nothing is saved — only finished mocks count. */
  function endEarly() {
    if (!endArmed) {
      setEndArmed(true);
      if (endArmTimerRef.current) window.clearTimeout(endArmTimerRef.current);
      endArmTimerRef.current = window.setTimeout(() => setEndArmed(false), 4000);
      return;
    }
    setEndArmed(false);
    stopTimer();
    stopSpeaking();
    const s = sessionRef.current;
    sessionRef.current = null;
    if (s) s.end("user");
    setLiveActive(false);
    flowRef.current = { questions: [], qIdx: 0, expecting: "base", turns: [], finished: false };
    setTurns([]);
    setQIdx(0);
    setExpecting("base");
    setCurrentAnswer("");
    setInterim("");
    setNotice(
      "Mock ended early — nothing saved. Only finished mocks count toward your weakness analysis.",
    );
    setStep(0);
  }

  const questions = flowRef.current.questions;
  const currentQ = questions[qIdx];
  const currentTurn = turns[turns.length - 1];
  const followUpText =
    expecting === "followup" ? (currentTurn?.followUpText ?? null) : null;
  const statusText =
    liveState === "connecting"
      ? "Connecting to live voice…"
      : liveState === "listening"
        ? `Listening… ${fmtElapsed(elapsed)}`
        : liveState === "speaking"
          ? "Interviewer speaking…"
          : "Voice ended";

  const titles = [
    `Set up your mock \u2014 1 of 3`,
    currentQ
      ? `Question ${qIdx + 1} of ${questions.length} \u2014 2 of 3`
      : `Talk \u2014 2 of 3`,
    `Your mock results \u2014 3 of 3`,
  ];

  return (
    <div className="fade-in">
      <button type="button" className="btn btn-link ps-0 no-print" onClick={onBack}>
        ← Back to practice
      </button>
      <MiniCarousel
        label="Mock interview"
        total={3}
        index={step}
        onChange={(i) =>
          setStep(
            Math.max(
              0,
              Math.min(i, savedSession ? 2 : questions.length > 0 ? 1 : 0),
            ),
          )
        }
        title={titles[step]}
        maxIndex={savedSession ? 2 : questions.length > 0 ? 1 : 0}
        gateHint={
          savedSession
            ? undefined
            : questions.length > 0
              ? "Finish the mock to unlock your results \u2014 Next can\u2019t skip the interview."
              : "Tap \u201cStart mock interview\u201d to begin \u2014 the talk and results steps unlock as you go."
        }
      >
        {step === 0 && (
          <div className="card p-4 fade-in">
            <div className="flow-hero mb-3" aria-hidden="true">
              <span className="flow-hero-mic" aria-hidden="true">🎙️</span>
            </div>
            <h3 className="section-title h5">A real interview, by voice</h3>
            <p className="text-muted mb-2">
              The coach asks the questions out loud. You answer out loud. After
              each answer it asks one follow-up — the thing a real interviewer
              would probe next.
            </p>
            <div className="d-flex gap-2 flex-wrap mb-3" aria-label="How a mock works">
              <span className="badge badge-soft">1 · Coach asks</span>
              <span className="badge badge-soft">2 · You answer</span>
              <span className="badge badge-soft">3 · Follow-up</span>
            </div>
            <p className="small mb-1">
              <strong>Role:</strong> {plan.input.role}
              {plan.input.company ? ` · ${plan.input.company}` : ""} ·{" "}
              {plan.input.level}
            </p>
            <p className="text-muted small mb-3">
              {Math.min(sessionCount, 3)} of 3 mock sessions done toward
              your weakness analysis
              {sessionCount >= 3
                ? ` \u2014 it is ready on the home screen (${sessionCount} finished in total).`
                : ` \u2014 ${3 - sessionCount} more to unlock it.`}
            </p>
            <div className="mb-3" role="group" aria-label="How many questions">
              <span className="form-label fw-semibold me-2">Questions:</span>
              {([3, 5] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-sm me-2 ${length === n ? "btn-primary" : "btn-outline-primary"}`}
                  onClick={() => setLength(n)}
                  aria-pressed={length === n}
                >
                  {n} questions
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg w-100"
              onClick={beginMock}
              disabled={configured === null}
              data-testid="mock-start"
            >
              🎙️ Start mock interview
            </button>
            <p className="text-muted small mt-2 mb-0">
              Voice only — no typing in this flow. Answers are scored by the
              same rubric as practice. Sessions save in this browser.
            </p>
            {notice && (
              <div className="alert alert-warning py-2 mt-3 mb-0" role="alert">
                {notice}
              </div>
            )}
          </div>
        )}

        {step === 1 && currentQ && (
          <div className="card p-4 fade-in">
            <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
              <span className="d-flex gap-2 flex-wrap">
                <span className="badge badge-soft">{currentQ.category}</span>
                <span className="badge text-bg-primary">
                  Question {qIdx + 1} of {questions.length}
                </span>
                {expecting === "followup" && (
                  <span className="badge text-bg-info">Follow-up</span>
                )}
              </span>
              <span className="badge badge-soft" data-testid="mock-voice-path">
                {path === "live" ? "Live voice (Gemini)" : "Browser voice"}
              </span>
            </div>

            <h3 className="section-title h4 mt-3">{currentQ.text}</h3>
            {followUpText && (
              <div className="alert alert-info py-2" role="status">
                <strong>Follow-up:</strong> {followUpText}
              </div>
            )}
            <p className="text-muted small">
              <strong>What to show:</strong> {currentQ.whatToShow}
            </p>

            {path === "live" ? (
              <div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  {!liveActive && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={resumeMock}
                      data-testid="mock-resume"
                    >
                      🎙️ Resume
                    </button>
                  )}
                  {liveActive && (
                    <span className="d-inline-flex align-items-center gap-2" role="status" data-testid="mock-talk-status">
                      <span className="pulse-dot" aria-hidden="true" />
                      <strong>{statusText}</strong>
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={skipQuestion}
                  >
                    Skip question
                  </button>
                  <button
                    type="button"
                    className={`btn ${endArmed ? "btn-danger" : "btn-outline-danger"}`}
                    onClick={endEarly}
                  >
                    {endArmed ? "Tap again to end" : "End mock"}
                  </button>
                </div>
                {liveActive && interim && (
                  <p className="text-muted small fst-italic mt-2 mb-0" aria-live="polite" data-testid="mock-transcript">
                    Hearing: “{interim}”
                  </p>
                )}
                {configured === true && path === "live" && (
                  <p className="text-muted small mt-2 mb-0" data-testid="mock-free-note">
                    {showFreeDetails ? FREE_DETAILS : FREE_NOTE}{" "}
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 align-baseline"
                      onClick={() => setShowFreeDetails((v) => !v)}
                    >
                      {showFreeDetails ? "Show less" : "Learn more"}
                    </button>
                  </p>
                )}
              </div>
            ) : (
              <div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    className={`btn mic-btn ${dictation.listening ? "btn-danger listening" : "btn-outline-primary"}`}
                    onClick={dictation.listening ? dictation.stop : dictation.start}
                    aria-pressed={dictation.listening}
                    aria-label={dictation.listening ? "Stop voice input" : "Speak your answer"}
                    data-testid="mock-mic"
                  >
                    {dictation.listening ? "■ Stop" : "🎙️ Speak answer"}
                  </button>
                  {dictation.listening && (
                    <span className="d-inline-flex align-items-center gap-2" role="status">
                      <span className="pulse-dot" aria-hidden="true" />
                      <strong>Listening…</strong>
                      <span className="text-muted small">
                        {dictation.pushToTalk
                          ? "one tap = one answer — tap Stop when done"
                          : "speak naturally — tap Stop when done"}
                      </span>
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => askOutLoud(followUpText ?? currentQ.text)}
                  >
                    🔊 Hear it again
                  </button>
                </div>
                {dictation.listening && dictation.heardSoFar && (
                  <p className="text-muted small fst-italic mt-2 mb-0" aria-live="polite">
                    Hearing: “{dictation.heardSoFar}”
                  </p>
                )}
                {dictation.listening && dictation.hint && (
                  <p className="text-muted small mt-2 mb-0">{dictation.hint}</p>
                )}
                {dictation.note && (
                  <div className="alert alert-warning py-2 mt-2 mb-0" role="alert">
                    {dictation.note}
                  </div>
                )}
                {currentAnswer.trim() && (
                  <div className="mt-3">
                    <p className="fw-semibold mb-1">Your answer so far:</p>
                    <p className="text-muted small mb-2">{currentAnswer.trim()}</p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handlerRef.current.completeAnswer(currentAnswerRef.current)}
                      data-testid="mock-done-answering"
                    >
                      Done answering — next
                    </button>
                  </div>
                )}
                <div className="d-flex gap-2 flex-wrap mt-3">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={skipQuestion}
                  >
                    Skip question
                  </button>
                  <button
                    type="button"
                    className={`btn ${endArmed ? "btn-danger" : "btn-outline-danger"}`}
                    onClick={endEarly}
                  >
                    {endArmed ? "Tap again to end" : "End mock"}
                  </button>
                </div>
                {ttsNote && <p className="text-muted small mt-2 mb-0">{ttsNote}</p>}
              </div>
            )}

            {notice && (
              <div className="alert alert-warning py-2 mt-3 mb-0" role="alert" data-testid="mock-talk-note">
                {notice}
              </div>
            )}

            {turns.length > 0 && (
              <div className="mt-3 pt-3 border-top">
                <p className="text-muted small mb-1">Answered so far:</p>
                <ul className="small mb-0">
                  {turns.map((t, i) => (
                    <li key={i}>
                      Q{i + 1} · {t.question.category} —{" "}
                      {t.score ? `${t.score.score}/100` : "skipped"}
                      {t.followUpScore ? ` · follow-up ${t.followUpScore.score}/100` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="card p-4 fade-in">
            <h3 className="section-title h5">Mock complete — nice work.</h3>
            {savedSession && (
              <>
                <p className="mb-1">
                  <strong>Average: {savedSession.avgScore ?? "—"}/100</strong>{" "}
                  across{" "}
                  {savedSession.turns.reduce(
                    (n, t) =>
                      n + (t.score ? 1 : 0) + (t.followUpScore ? 1 : 0),
                    0,
                  )}{" "}
                  scored answers (base + follow-up) from{" "}
                  {savedSession.turns.length} questions
                  {savedSession.avgScore !== null && savedSession.avgScore >= 70
                    ? " — at or above the pass mark."
                    : savedSession.avgScore !== null
                      ? " — below the 70 pass mark. The follow-ups above are your practice list."
                      : "."}
                </p>
                <p className="text-muted small mb-3">
                  Saved in this browser — that&apos;s{" "}
                  {Math.min(sessionCount, 3)} of 3 toward your weakness
                  analysis
                  {sessionCount >= 3
                    ? `. Your weakness analysis is ready on the home screen (${sessionCount} finished in total).`
                    : "."}
                </p>
                <ul className="mb-3">
                  {savedSession.turns.map((t, i) => (
                    <li key={i} className="mb-2">
                      <strong>
                        Q{i + 1} · {t.category} —{" "}
                        {t.score ? `${t.score.score}/100` : "skipped"}
                      </strong>
                      <br />
                      <span className="text-muted small">{t.questionText}</span>
                      {t.followUpText && (
                        <>
                          <br />
                          <span className="text-muted small">
                            Follow-up: {t.followUpText}{" "}
                            {t.followUpScore ? `— ${t.followUpScore.score}/100` : "— not answered"}
                          </span>
                        </>
                      )}
                      {t.score && t.score.gaps.length > 0 && (
                        <>
                          <br />
                          <span className="text-muted small">
                            Fix: {t.score.gaps[0]}
                          </span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {!savedSession && (
              <p className="text-muted">
                No finished session to show — run a mock to the end and the
                results land here.
              </p>
            )}
            <div className="d-flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  flowRef.current = { questions: [], qIdx: 0, expecting: "base", turns: [], finished: false };
                  setTurns([]);
                  setQIdx(0);
                  setExpecting("base");
                  setCurrentAnswer("");
                  setSavedSession(null);
                  setNotice("");
                  setStep(0);
                }}
              >
                Do another mock
              </button>
              <button type="button" className="btn btn-outline-secondary" onClick={onBack}>
                Back to practice
              </button>
            </div>
          </div>
        )}
      </MiniCarousel>
    </div>
  );
}
