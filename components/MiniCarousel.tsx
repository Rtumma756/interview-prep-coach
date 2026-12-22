// Shared 3-step flow carousel for the new features (mock interviews,
// JD + resume check). Same pattern as the Practice/Plan StepCarousel
// in app/page.tsx — one short step at a time, Previous/Next buttons,
// clickable dots, touch swipe on mobile, arrow keys on desktop —
// trimmed to what a 3-step flow needs. Arrow keys are ignored while
// typing in a field, so they never fight a textarea.
"use client";

import { useRef } from "react";

export default function MiniCarousel({
  label,
  total,
  index,
  onChange,
  title,
  maxIndex,
  gateHint,
  children,
}: {
  label: string;
  total: number;
  index: number;
  onChange: (i: number) => void;
  title: string;
  /** Highest step reachable right now (gated flows). Next, swipe,
   * arrow keys and dots all clamp to this — a gated step cannot be
   * reached by bypassing the flow's own Next button. */
  maxIndex?: number;
  /** Plain hint shown while a later step is still locked. */
  gateHint?: string;
  children: React.ReactNode;
}) {
  const touchXRef = useRef<number | null>(null);
  const max = Math.max(0, Math.min(maxIndex ?? total - 1, total - 1));
  const go = (i: number) => onChange(Math.max(0, Math.min(i, max)));
  const next = () => go(index + 1);
  const prev = () => go(index - 1);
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
    <div onKeyDown={onKeyDown} tabIndex={0} className="ipc-carousel-wrap">
      <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap mb-2">
        <h2 className="h5 mb-0" data-testid="flow-title">
          {title}
        </h2>
        <span className="small text-muted">
          {index >= max && max < total - 1
            ? "Next unlocks when this step is done"
            : index >= total - 1
              ? "Last step \u2014 swipe back, or use Previous"
              : index === 0
                ? "Swipe, or use Next \u2192"
                : "Swipe either way, or use Previous / Next"}
        </span>
      </div>
      <div
        className="ipc-carousel"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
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
          data-testid="flow-prev"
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
              onClick={() => go(i)}
              disabled={i > max}
              aria-label={`${label} \u2014 ${i + 1} of ${total}${i > max ? " (locked)" : ""}`}
              aria-current={i === index ? "true" : undefined}
              data-testid="flow-dot"
            />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={next}
          disabled={index >= max}
          aria-label="Next"
          data-testid="flow-next"
        >
          Next &rarr;
        </button>
      </div>
      {gateHint && max < total - 1 && (
        <p className="small text-muted mt-2 mb-0" role="note" data-testid="flow-gate-hint">
          {gateHint}
        </p>
      )}
    </div>
  );
}
