// Voice answer capture for a practice question — Gemini Live first,
// browser voice second, typing always.
//
// Tap the mic: a Live session (gemini-4-live primary, gemini-3.8-live fallback, free tier) reads the
// question aloud, listens to the candidate's answer, and the transcript
// streams into the answer box (appended, never wiping typed text).
// End the session, or let it end after ~60 s of silence — anything
// spoken is committed to the answer box first. Submitting still scores
// with the existing client-side keyword rubric; the voice model never
// scores anything. After scoring, "Hear feedback" reads the scored
// feedback aloud through the same live voice while the session is open.
//
// Fallbacks are never silent: Live -> browser voice -> typing, with a
// plain-language notice naming the path and the reason whenever it
// downgrades. The free-tier note shows whenever Live is configured,
// even before the mic is granted.
//
// The Live engine and the browser-voice dictation both come from the
// shared packages (Rtumma756/shared): @shared/genie (LiveSession) and
// @shared/voice (useSpeechDictation — iOS push-to-talk, desktop
// continuous + restart, mic priming, watchdog). English only (the other
// apps are English-only; IndiaInvest keeps EN/TE/GU).
"use client";

import { useEffect, useRef, useState } from "react";
import { useSpeechDictation } from "@shared/voice";
import {
  FREE_DETAILS,
  FREE_NOTE,
  LiveSession,
  type LiveFailureKind,
  type LiveFetchTokenResult,
  type LiveVoiceState,
} from "@shared/genie";
import { managerCheckFor } from "../lib/generate";
import type { PrepQuestion } from "../lib/types";

function buildSystemInstruction(q: PrepQuestion): string {
  const keywords = (q.keywords ?? []).slice(0, 8).join(", ");
  return [
    "You are the voice coach in the Interview Prep Coach app, speaking with a candidate practising for an interview. Reply in English only.",
    `The interview question is: "${q.text}"`,
    `What the candidate should show: ${q.whatToShow}`,
    `What the hiring manager is checking: ${managerCheckFor(q)}`,
    keywords ? `Strong answers mention these ideas: ${keywords}` : "",
    "Rules: Begin by reading the question aloud once, then wait silently for the candidate's answer. Transcribe the candidate's answer accurately. Never invent a different question. Never score the answer and never give feedback on its quality — just capture what the candidate says. Keep the conversation on this one question.",
  ]
    .filter(Boolean)
    .join("\n");
}

function failureNotice(kind: LiveFailureKind): string {
  switch (kind) {
    case "no-key":
      return "Live voice isn't set up yet, so answers use your browser's voice instead.";
    case "rate-limited":
      return "The free voice service is busy right now, so answers use your browser's voice instead.";
    case "mic-denied":
      return "Microphone access was denied — type your answer instead. You can allow the mic in your browser settings and try again.";
    case "unsupported":
      return "Live voice isn't supported on this device, so answers use your browser's voice instead.";
    case "unavailable":
    default:
      return "Live voice couldn't connect, so answers use your browser's voice instead.";
  }
}

function fmtElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

async function fetchLiveToken(model: string): Promise<LiveFetchTokenResult> {
  try {
    const res = await fetch("/api/live-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model }),
    });
    if (res.status === 503) return { error: "no-key" };
    if (res.status === 429) return { error: "rate-limited" };
    if (!res.ok) return { error: "unavailable" };
    const data: unknown = await res.json().catch(() => ({}));
    const token =
      data && typeof data === "object" && "token" in data
        ? (data as { token?: unknown }).token
        : undefined;
    const lockedModel =
      data && typeof data === "object" && "model" in data
        ? (data as { model?: unknown }).model
        : undefined;
    // Token lock (client side): only use a token locked to this model.
    return typeof token === "string" && token && lockedModel === model
      ? { token }
      : { error: "unavailable" };
  } catch {
    return { error: "unavailable" };
  }
}

/** Browser-voice fallback: the shared dictation hook (iOS push-to-talk,
 * desktop continuous + restart). Transcript chunks append to the answer
 * box, never wiping typed text. */
function BrowserVoiceFallback({
  onTranscript,
  disabled,
}: {
  onTranscript: (chunk: string) => void;
  disabled?: boolean;
}) {
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const dictation = useSpeechDictation({
    onFinalText: (text) => onTranscriptRef.current(text),
  });
  const [elapsed, setElapsed] = useState(0);
  const startTimeRef = useRef(0);

  useEffect(() => {
    if (!dictation.listening) return;
    startTimeRef.current = Date.now();
    setElapsed(0);
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictation.listening]);

  if (!dictation.supported) {
    return (
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <button type="button" className="btn btn-outline-secondary" disabled aria-label="Voice input not supported">
          🎙️ Speak answer
        </button>
        <span className="text-muted small">
          Voice input isn&apos;t supported in this browser — try Chrome or Safari, or type your
          answer instead.
        </span>
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <button
          type="button"
          className={`btn mic-btn ${dictation.listening ? "btn-danger listening" : "btn-outline-primary"}`}
          onClick={dictation.listening ? dictation.stop : dictation.start}
          disabled={disabled}
          aria-pressed={dictation.listening}
          aria-label={dictation.listening ? "Stop voice input" : "Speak your answer"}
        >
          {dictation.listening ? "■ Stop" : "🎙️ Speak answer"}
        </button>
        {dictation.listening && (
          <span className="d-inline-flex align-items-center gap-2" role="status">
            <span className="pulse-dot" aria-hidden="true" />
            <strong>Listening… {fmtElapsed(elapsed)}</strong>
            <span className="text-muted small">speak naturally — tap Stop when done</span>
          </span>
        )}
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
    </div>
  );
}

export default function LiveVoiceAnswer({
  question: q,
  onTranscript,
  scoreSummary,
  disabled,
}: {
  question: PrepQuestion;
  /** Called with each committed chunk of transcript — the parent appends it. */
  onTranscript: (chunk: string) => void;
  /** Plain-text scored feedback, when the answer has been scored. */
  scoreSummary?: string | null;
  disabled?: boolean;
}) {
  /** null = still checking; true/false = Live configured or not. */
  const [configured, setConfigured] = useState<boolean | null>(null);
  /** Which voice path is in use right now. */
  const [path, setPath] = useState<"live" | "browser">("live");
  const [liveActive, setLiveActive] = useState(false);
  const [liveState, setLiveState] = useState<LiveVoiceState>("connecting");
  /** Sticky fallback notice — never wiped by the mic-denied status. */
  const [notice, setNotice] = useState("");
  const [interim, setInterim] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [showFreeDetails, setShowFreeDetails] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const sessionRef = useRef<LiveSession | null>(null);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const questionRef = useRef(q);
  questionRef.current = q;

  function stopTimer() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  /** Append a committed chunk to the answer box (never wipes typed text). */
  function commitText(text: string) {
    const t = text.trim();
    if (!t) return;
    onTranscriptRef.current(t.endsWith(".") ? `${t} ` : `${t}. `);
  }

  // Lightweight configured check on mount — mints no token, so the
  // Live path + free-tier note can show before mic permission.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/live-token", { method: "GET" });
        const data: unknown = await res.json().catch(() => ({}));
        if (cancelled) return;
        const ok =
          res.ok &&
          !!data &&
          typeof data === "object" &&
          (data as { configured?: unknown }).configured === true;
        setConfigured(ok);
        if (!ok) {
          setPath("browser");
          setNotice(
            "Live voice isn't set up yet, so answers use your browser's voice instead.",
          );
        }
      } catch {
        if (cancelled) return;
        setConfigured(false);
        setPath("browser");
        setNotice(
          "Live voice couldn't be reached right now, so answers use your browser's voice instead.",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Cleanup on unmount (e.g. moving to another question): commit
  // anything spoken but not yet turned in, then end the session.
  useEffect(() => {
    return () => {
      stopTimer();
      const s = sessionRef.current;
      sessionRef.current = null;
      if (s) {
        const pending = s.getPendingUserTranscript();
        s.end("user");
        if (pending) onTranscriptRef.current(pending.endsWith(".") ? `${pending} ` : `${pending}. `);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFailure(kind: LiveFailureKind) {
    const s = sessionRef.current;
    sessionRef.current = null;
    stopTimer();
    setLiveActive(false);
    setLiveState("ended");
    setInterim("");
    if (s) commitText(s.getPendingUserTranscript());
    if (kind === "mic-denied") {
      // The mic itself is blocked — browser voice would fail the same
      // way, so typing is the honest fallback. Keep the Live path
      // shown so the user can retry after allowing the mic.
      setNotice(failureNotice(kind));
      return;
    }
    setNotice(failureNotice(kind));
    setPath("browser");
  }

  function startLive() {
    if (sessionRef.current) return;
    setNotice("");
    setInterim("");
    setFeedbackSent(false);
    const session = new LiveSession({
      fetchToken: fetchLiveToken,
      systemInstruction: buildSystemInstruction(questionRef.current),
      callbacks: {
        onState: (state) => {
          setLiveState(state);
          if (state === "listening") {
            // Session is open: have the coach read the question aloud.
            session.sendInstruction(
              `Read this question aloud, exactly as written: "${questionRef.current.text}" Then wait silently for my answer.`,
            );
          }
        },
        onUserTranscript: (text, isFinal) => {
          // Interim preview only — the commit happens on turn
          // complete (or session end), so words are never doubled.
          setInterim(isFinal ? "" : text);
        },
        onModelTranscript: () => {
          /* The coach speaking is shown via the state line. */
        },
        onTurnComplete: (userText) => {
          setInterim("");
          commitText(userText);
        },
        onFailure: (kind) => handleFailure(kind),
        onIdleEnd: () => {
          const s = sessionRef.current;
          sessionRef.current = null;
          stopTimer();
          setLiveActive(false);
          setLiveState("ended");
          setInterim("");
          if (s) commitText(s.getPendingUserTranscript());
          setNotice(
            "Voice session ended after a minute of silence — your answer so far is in the box. Tap the mic to continue, or type.",
          );
        },
      },
    });
    sessionRef.current = session;
    setLiveActive(true);
    setLiveState("connecting");
    startTimeRef.current = Date.now();
    setElapsed(0);
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    void session.start();
  }

  function endLive() {
    const s = sessionRef.current;
    sessionRef.current = null;
    stopTimer();
    setLiveActive(false);
    setLiveState("ended");
    setInterim("");
    if (s) {
      commitText(s.getPendingUserTranscript());
      s.end("user");
    }
  }

  function hearFeedback() {
    const s = sessionRef.current;
    if (!s || !scoreSummary) return;
    s.sendInstruction(
      `Read this feedback aloud, exactly as written: ${scoreSummary}`,
    );
    setFeedbackSent(true);
  }

  const statusText =
    liveState === "connecting"
      ? "Connecting to live voice…"
      : liveState === "listening"
        ? `Listening… ${fmtElapsed(elapsed)}`
        : liveState === "speaking"
          ? "Coach speaking…"
          : "Voice ended";

  const micDenied = notice.startsWith("Microphone access was denied");

  return (
    <div>
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <span className="badge badge-soft" data-testid="coach-voice-path">
          {path === "live" ? "Live voice (Gemini)" : "Browser voice"}
        </span>
        {!liveActive && path === "live" && (
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={startLive}
            disabled={disabled || configured === null}
            data-testid="coach-start"
            aria-label="Answer by voice (live)"
          >
            🎙️ Answer by voice
          </button>
        )}
        {liveActive && (
          <>
            <button
              type="button"
              className="btn btn-danger"
              onClick={endLive}
              data-testid="coach-end"
              aria-label="End voice answer"
            >
              ■ End voice
            </button>
            <span className="d-inline-flex align-items-center gap-2" role="status" data-testid="coach-talk-status">
              <span className="pulse-dot" aria-hidden="true" />
              <strong>{statusText}</strong>
              <span className="text-muted small">speak your answer — tap End when done</span>
            </span>
          </>
        )}
        {liveActive && scoreSummary && (
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={hearFeedback}
            data-testid="coach-hear-feedback"
          >
            {feedbackSent ? "🔊 Feedback read aloud ✓" : "🔊 Hear feedback"}
          </button>
        )}
      </div>

      {configured === true && path === "live" && (
        <p className="text-muted small mt-2 mb-0" data-testid="coach-free-note">
          {showFreeDetails ? FREE_DETAILS : FREE_NOTE}{" "}
          <button
            type="button"
            className="btn btn-link btn-sm p-0 align-baseline"
            onClick={() => setShowFreeDetails((v) => !v)}
            data-testid="coach-free-more"
          >
            {showFreeDetails ? "Show less" : "Learn more"}
          </button>
        </p>
      )}

      {liveActive && interim && (
        <p className="text-muted small fst-italic mt-2 mb-0" aria-live="polite" data-testid="coach-transcript">
          Hearing: “{interim}”
        </p>
      )}

      {notice && (
        <div className="alert alert-warning py-2 mt-2 mb-0" role="alert" data-testid="coach-talk-note">
          {notice}
        </div>
      )}

      {path === "browser" && !micDenied && (
        <div className="mt-2">
          <BrowserVoiceFallback
            onTranscript={(chunk) => onTranscriptRef.current(chunk)}
            disabled={disabled}
          />
        </div>
      )}
    </div>
  );
}
