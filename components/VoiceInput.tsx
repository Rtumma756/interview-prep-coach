// Voice-to-text answer input — free Web Speech API, built into the browser.
// Tap the mic to start listening; the transcript streams into the answer box
// (appended to anything already typed, never wiping it). Tap again to stop.
// Mobile browsers stop the recogniser after pauses, so while the mic is on we
// auto-restart on `onend`. Typing always keeps working as the fallback.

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
  /** Called with each new chunk of final transcript — the parent appends it. */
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
  const sentFinalRef = useRef(0);
  const startTimeRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function startTimer() {
    stopTimer();
    startTimeRef.current = Date.now();
    setElapsed(0);
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
  }

  function attach(recognition: SpeechRecognitionLike) {
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      typeof navigator !== "undefined" && navigator.language
        ? navigator.language
        : "en-US";

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = Array.from({ length: result.length }, (_, j) => result[j].transcript).join("");
        if (result.isFinal) finalText += transcript;
        else interimText += transcript;
      }
      // Send only the *new* final text since the last result event.
      if (finalText.length > sentFinalRef.current) {
        const chunk = finalText.slice(sentFinalRef.current);
        sentFinalRef.current = finalText.length;
        if (chunk.trim()) onTranscriptRef.current(chunk);
      }
      setInterim(interimText);
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      const message = speechErrorMessage(event.error);
      if (event.error === "no-speech") {
        // Transient: the recogniser ends on silence and auto-restarts below.
        if (message) setError(message);
        return;
      }
      // Fatal for this session (blocked mic, no mic, no network): stop listening.
      setError(message);
      stopListening();
    };

    recognition.onend = () => {
      // Mobile browsers end the session after a pause — restart while the mic is on.
      if (listeningRef.current) {
        window.setTimeout(() => {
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
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) return;
    setError("");
    setInterim("");
    sentFinalRef.current = 0;
    const recognition = new Ctor();
    recognitionRef.current = recognition;
    attach(recognition);
    listeningRef.current = true;
    try {
      recognition.start();
      setListening(true);
      startTimer();
    } catch {
      listeningRef.current = false;
      setError("Voice input couldn't start — try again, or type your answer instead.");
    }
  }

  function stopListening() {
    listeningRef.current = false;
    stopTimer();
    setListening(false);
    setInterim("");
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      try {
        recognition.stop();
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
