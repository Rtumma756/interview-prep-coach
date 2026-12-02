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
        <span className="small text-muted">Swipe, or use Next &rarr;</span>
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
              onClick={() => onChange(i)}
              aria-label={`${label} \u2014 ${i + 1} of ${total}`}
              aria-current={i === index ? "true" : undefined}
              data-testid="flow-dot"
            />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={next}
          disabled={index >= total - 1}
          aria-label="Next"
          data-testid="flow-next"
        >
          Next &rarr;
        </button>
      </div>
    </div>
  );
}
