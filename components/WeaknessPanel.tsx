// Weakness analysis — shown after 3 completed mock interview
// sessions. Derived from the user's ACTUAL session data via
// analyseWeakness (lib/mock.ts): per-category averages, trend across
// sessions, and practice suggestions that name the real weakest
// questions. Nothing here is canned. With fewer than 3 sessions it
// shows honest progress ("2 of 3") instead of an analysis.
"use client";

import {
  analyseWeakness,
  weaknessProgress,
  type MockSession,
} from "../lib/mock";

export default function WeaknessPanel({
  sessions,
  onStartMock,
}: {
  sessions: MockSession[];
  onStartMock?: () => void;
}) {
  const analysis = analyseWeakness(sessions);
  const progress = weaknessProgress(sessions);

  if (!analysis) {
    return (
      <div className="card p-4" data-testid="weakness-panel">
        <h2 className="section-title h5 mb-1">Your weakness analysis</h2>
        <p className="text-muted small mb-2">
          Finish {progress.needed} voice mock interviews and this panel turns
          into a real weakness report — built from your own answers, not a
          generic list.
        </p>
        <div
          className="progress mb-2"
          role="progressbar"
          aria-valuenow={progress.done}
          aria-valuemin={0}
          aria-valuemax={progress.needed}
          aria-label="Mock sessions toward weakness analysis"
        >
          <div
            className="progress-bar"
            style={{ width: `${(progress.done / progress.needed) * 100}%` }}
          />
        </div>
        <p className="small mb-3">
          {progress.done} of {progress.needed} mock sessions done
          {progress.done > 0
            ? ` — ${progress.needed - progress.done} more to unlock the analysis.`
            : "."}
        </p>
        {onStartMock && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onStartMock}
          >
            Do a mock interview
          </button>
        )}
      </div>
    );
  }

  const trend = analysis.trend;
  return (
    <div className="card p-4" data-testid="weakness-panel">
      <h2 className="section-title h5 mb-1">Your weakness analysis</h2>
      <p className="text-muted small mb-3">
        From {analysis.sessionCount} mock sessions · {analysis.totalTurns}{" "}
        scored spoken answers (base + follow-up) · overall average {analysis.overallAvg}/100
        {trend !== null && (
          <>
            {" · "}
            {trend > 0
              ? `up ${trend} points since your first session`
              : trend < 0
                ? `down ${Math.abs(trend)} points since your first session`
                : "same as your first session"}
          </>
        )}
      </p>

      <div className="alert alert-warning py-2" role="status">
        <strong>Next step:</strong> {analysis.nextStep}
      </div>

      <h3 className="section-title h6 mt-3">Weakest areas first</h3>
      {analysis.areas.map((a) => {
        const color =
          a.avg >= 70
            ? "var(--ipc-accent)"
            : a.avg >= 50
              ? "var(--ipc-warn)"
              : "var(--ipc-danger)";
        return (
          <div key={a.category} className="area-bar-row" data-testid="weakness-area-row">
            <div className="area-bar-head">
              <span className="area-bar-name">{a.category}</span>
              <span className="area-bar-status">
                · average {a.avg}/100 · {a.turns}{" "}
                {a.turns === 1 ? "answer" : "answers"}
              </span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-valuenow={a.avg}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${a.category} average score`}
            >
              <div
                className="progress-bar"
                style={{ width: `${a.avg}%`, backgroundColor: color }}
              />
            </div>
            <p className="text-muted small mb-0 mt-1">
              Weakest question ({a.weakestScore}/100): “{a.weakestQuestion}”
            </p>
            <p className="small mb-0">
              <strong>Fix it:</strong> {a.suggestion}
            </p>
          </div>
        );
      })}

      {analysis.unpractisedAspects.length > 0 && (
        <p className="text-muted small mt-3 mb-0">
          Not yet practised in a mock:{" "}
          {analysis.unpractisedAspects.join(" · ")} — a mock picks questions
          across all seven angles, so these will show up.
        </p>
      )}
      {analysis.strongest && (
        <p className="text-muted small mt-2 mb-0">
          Strongest area: {analysis.strongest.category} (
          {analysis.strongest.avg}/100) — keep it warm, don&apos;t over-practise
          it.
        </p>
      )}
    </div>
  );
}
