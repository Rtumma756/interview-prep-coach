// Voice-to-text answer input — free Web Speech API, built into the browser.
// Tap the mic to start listening; the transcript streams into the answer box
// (appended to anything already typed, never wiping it). Tap again to stop.
// Mobile browsers stop the recogniser after pauses, so while the mic is on we
// auto-restart on `onend`. Typing always keeps working as the fallback.
//
// iOS notes (learned Nov 28, 2026 — the first version missed both of these):
// - Speech often arrives only as *interim* results and the session ends on a
//   pause before anything is marked final, so interim text must be committed
//   when stopping — otherwise everything spoken is lost.
// - `recognition.stop()` is graceful and can hang on iOS Safari / in-app
//   webviews (onend never fires, the mic stays live). Stop uses `abort()`,
//   which ends the session immediately.

"use client";

import { useEffect, useRef, useState } from "react";
import {
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  speechErrorMessage,
  type SpeechRecognitionLike,
} from "../lib/speech";

function fmtElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function VoiceInput({
  onTranscript,
  disabled,
}: {
  /** Called with each new chunk of transcript — the parent appends it. */
  onTranscript: (chunk: string) => void;
  disabled?: boolean;
}) {
  const [supported] = useState(() => isSpeechRecognitionSupported());
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningRef = useRef(false);
  const latestInterimRef = useRef("");
  const gotResultRef = useRef(false);
  const startTimeRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  function stopTimer() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function clearRestartTimer() {
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }

  function clearWatchdog() {
    if (watchdogRef.current) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }

  /** Save any words heard so far that were never marked final (the iOS case). */
  function commitPendingInterim() {
    const text = latestInterimRef.current.trim();
    latestInterimRef.current = "";
    setInterim("");
    if (text) onTranscriptRef.current(text.endsWith(".") ? `${text} ` : `${text}. `);
  }

  function attach(recognition: SpeechRecognitionLike) {
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      typeof navigator !== "undefined" && navigator.language
        ? navigator.language
        : "en-US";

    recognition.onresult = (event) => {
      gotResultRef.current = true;
      clearWatchdog();
      // Only process results from resultIndex onward — each session's results
      // start at 0, so a cumulative diff across auto-restarts would drop text.
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = Array.from(
          { length: result.length },
          (_, j) => result[j].transcript,
        ).join("");
        if (result.isFinal) {
          if (transcript.trim()) onTranscriptRef.current(transcript);
        } else {
          interimText += transcript;
        }
      }
      // Interim text is cumulative within the session; keep the latest view.
      if (interimText) {
        latestInterimRef.current = interimText;
        setInterim(interimText);
      } else {
        latestInterimRef.current = "";
        setInterim("");
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      if (event.error === "no-speech") {
        // Transient on pauses — the session ends and auto-restarts below.
        // Don't flash a warning for it; the user is simply pausing.
        return;
      }
      // Fatal for this session (blocked mic, no mic, no network): stop listening.
      const message = speechErrorMessage(event.error);
      setError(message);
      stopListening();
    };

    recognition.onend = () => {
      // Mobile browsers end the session after a pause — restart while the mic is on.
      if (listeningRef.current) {
        clearRestartTimer();
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (listeningRef.current && recognitionRef.current) {
            try {
              recognitionRef.current.start();
            } catch {
              // Already started or no longer available — the next onend/onerror handles it.
            }
          }
        }, 150);
      }
    };
  }

  function startListening() {
    if (listeningRef.current) return;
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) return;
    setError("");
    setInterim("");
    latestInterimRef.current = "";
    gotResultRef.current = false;
    const recognition = new Ctor();
    recognitionRef.current = recognition;
    attach(recognition);
    listeningRef.current = true;
    try {
      recognition.start();
      setListening(true);
      startTimeRef.current = Date.now();
      setElapsed(0);
      stopTimer();
      timerRef.current = window.setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);
      // If nothing at all comes back in 10s, the browser's speech service
      // isn't delivering (common in in-app webviews) — say so plainly.
      clearWatchdog();
      watchdogRef.current = window.setTimeout(() => {
        if (listeningRef.current && !gotResultRef.current) {
          setError(
            "Still listening, but no words are coming through. This browser may not support live speech — open this page in Safari and allow microphone access, then try again. Typing still works.",
          );
        }
      }, 10000);
    } catch {
      listeningRef.current = false;
      setError("Voice input couldn't start — try again, or type your answer instead.");
    }
  }

  function stopListening() {
    listeningRef.current = false;
    stopTimer();
    clearRestartTimer();
    clearWatchdog();
    setListening(false);
    // Commit anything heard but never marked final, then end the session now.
    commitPendingInterim();
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      try {
        // abort() ends immediately; stop() can hang on iOS and leave the mic live.
        recognition.abort();
      } catch {
        // Already stopped.
      }
    }
  }

  // Cleanup on unmount (e.g. moving to another question).
  useEffect(() => {
    return () => {
      listeningRef.current = false;
      stopTimer();
      clearRestartTimer();
      clearWatchdog();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore.
        }
        recognitionRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!supported) {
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
          className={`btn mic-btn ${listening ? "btn-danger listening" : "btn-outline-primary"}`}
          onClick={listening ? stopListening : startListening}
          disabled={disabled}
          aria-pressed={listening}
          aria-label={listening ? "Stop voice input" : "Speak your answer"}
        >
          {listening ? "■ Stop" : "🎙️ Speak answer"}
        </button>
        {listening && (
          <span className="d-inline-flex align-items-center gap-2" role="status">
            <span className="pulse-dot" aria-hidden="true" />
            <strong>Listening… {fmtElapsed(elapsed)}</strong>
            <span className="text-muted small">speak naturally — tap Stop when done</span>
          </span>
        )}
      </div>
      {listening && interim && (
        <p className="text-muted small fst-italic mt-2 mb-0" aria-live="polite">
          Hearing: “{interim}”
        </p>
      )}
      {error && (
        <div className="alert alert-warning py-2 mt-2 mb-0" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
