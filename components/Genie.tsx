// Interview Prep Coach — Genie panel, now a thin wrapper over the shared
// @shared/genie Talk-only panel. All grounding stays in ../lib/genie.ts
// (this app's own data); the panel, the Live engine and the browser-voice
// fallback live in the shared package (Rtumma756/shared).
"use client";

import { useRef } from "react";
import { storageKey } from "../lib/data-env.mjs";
import { Genie as SharedGenie } from "@shared/genie";
import {
  GENIE_GREETING,
  answerQuestion,
  buildLiveSnapshot,
  buildLiveSystemInstruction,
  executePrepSnapshot,
  genieLiveTools,
  type GenieContext,
} from "../lib/genie";

export default function Genie({ ctx }: { ctx: GenieContext }) {
  // The Live session may call the tool handler long after a render, so
  // it reads the context through a ref — always the latest plan state.
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  return (
    <SharedGenie<GenieContext>
      greeting={GENIE_GREETING}
      ctx={ctx}
      buildSnapshot={(c) => buildLiveSnapshot(c)}
      buildSystemInstruction={buildLiveSystemInstruction}
      tools={genieLiveTools}
      onToolCall={async (name, args) => {
        if (name !== "getPrepSnapshot") return { error: "unknown_tool" };
        return executePrepSnapshot(ctxRef.current, args);
      }}
      answerQuestion={answerQuestion}
      legacyStorageKeys={(() => { const k = storageKey("ipc-genie-chat-v1"); return k ? [k] : []; })()}
    />
  );
}
