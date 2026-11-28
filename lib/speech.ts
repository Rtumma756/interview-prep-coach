// Interview Prep Coach — Web Speech API helpers (free, built into the browser).
// No API key, no backend, no new dependency. Speech recognition (voice-to-text)
// works in Chrome/Edge/Safari; Firefox and some other browsers don't support it,
// so every caller must check `isSpeechRecognitionSupported()` first and keep
// typing as the fallback. Speech synthesis (text-to-speech) is wider supported.

// ---- Minimal typings for the (still partly vendor-prefixed) APIs ----

export interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.speechSynthesis?.speak === "function"
  );
}

/** Plain-language explanation for a SpeechRecognition error code. */
export function speechErrorMessage(error: string): string {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Allow microphone access for this site in your browser settings, then try again — or type your answer instead.";
    case "no-speech":
      return "I didn't hear anything — try again, a little closer to the mic.";
    case "network":
      return "Voice input needs an internet connection (your browser sends the audio to its speech service). Check your connection, or type your answer instead.";
    case "audio-capture":
      return "No microphone was found on this device. Type your answer instead.";
    case "aborted":
      return "";
    default:
      return "Voice input stopped unexpectedly — you can try again, or type your answer instead.";
  }
}

/** Read text aloud via the browser's built-in speech synthesis. No-ops if unsupported. */
export function speakText(
  text: string,
  onEnd?: () => void,
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang =
      typeof navigator !== "undefined" && navigator.language
        ? navigator.language
        : "en-US";
    utterance.rate = 0.95;
    if (onEnd) utterance.onend = onEnd;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore — speech was already stopped.
    }
  }
}
