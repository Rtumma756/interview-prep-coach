// JD upload + resume analysis — paste text and/or upload a file
// (.txt/.md) for each, get a match report built from the actual
// texts: how well the resume matches the JD, the gaps to fix, and
// interview questions the JD itself suggests (lib/jd.ts, rule-based,
// client-side, free — no API, nothing leaves the browser).
//
// 3-step flow (standing rule): 1 Job description → 2 Your resume →
// 3 Match report, each with its own photo + animation, swipe
// navigation, mobile-fit. A "Try a sample" button on steps 1–2 fills
// in a realistic JD + resume so the flow can be tried in one tap.
// PDFs / Word files can't be read in the browser here — the UI says
// so plainly and asks for pasted text instead.
"use client";

import { useEffect, useRef, useState } from "react";
import MiniCarousel from "./MiniCarousel";
import {
  SAMPLE_JD,
  SAMPLE_RESUME,
  analyseJdResume,
  type JdAnalysis,
} from "../lib/jd";

function readTextFile(file: File): Promise<string> {
  return file.text();
}

export default function JdAnalysis({
  history,
  onSave,
  onDelete,
  onBack,
}: {
  history: JdAnalysis[];
  onSave: (analysis: JdAnalysis) => void;
  onDelete: (id: string) => void;
  onBack: () => void;
}) {
  const [step, setStep] = useState(0);
  const [jdText, setJdText] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [result, setResult] = useState<JdAnalysis | null>(null);
  const [error, setError] = useState("");
  const [fileNote, setFileNote] = useState("");
  const jdInputRef = useRef<HTMLInputElement | null>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFile(
    file: File | undefined,
    setText: (t: string) => void,
  ) {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith(".txt") && !name.endsWith(".md")) {
      setFileNote(
        `“${file.name}” can't be read here — PDFs and Word files need pasting. Copy the text and paste it into the box instead.`,
      );
      return;
    }
    setFileNote("");
    try {
      const text = await readTextFile(file);
      setText(text);
    } catch {
      setFileNote(`Couldn't read “${file.name}” — paste the text instead.`);
    }
  }

  function runAnalysis() {
    setError("");
    const analysis = analyseJdResume(jdText, resumeText);
    if (!analysis) {
      setError(
        "Not enough text to analyse — the job description and the resume each need at least 20 words. Paste more, or try the samples.",
      );
      return;
    }
    setResult(analysis);
    onSave(analysis);
    setStep(2);
  }

  const latest = history[0] ?? null;
  const shown = result ?? latest;
  // Gated steps: step 2 needs a job description (same 20-character
  // minimum as the "Next: your resume" button); step 3 needs an
  // analysis result (just run, or the latest saved check). The
  // carousel Next/swipe/dots clamp to maxStep, so the gate cannot
  // be bypassed.
  const jdValid = jdText.trim().length >= 20;
  const maxStep = shown ? 2 : jdValid ? 1 : 0;
  const goToStep = (i: number) =>
    setStep(Math.max(0, Math.min(i, maxStep)));
  useEffect(() => {
    if (step > maxStep) setStep(maxStep);
  }, [step, maxStep]);
  const gateHint =
    maxStep === 0
      ? "Paste the job description first (at least 20 characters) \u2014 then the resume step unlocks."
      : maxStep === 1
        ? "Add your resume and tap \u201cAnalyse the match\u201d \u2014 the match report unlocks once the analysis has run."
        : undefined;
  const stepNames = ["Job description", "Your resume", "Match report"];
  const titles = [
    `Job description \u2014 1 of 3`,
    `Your resume \u2014 2 of 3`,
    `Match report \u2014 3 of 3`,
  ];

  return (
    <div className="fade-in">
      <nav aria-label="Breadcrumb" className="no-print">
        <ol className="breadcrumb mb-2">
          <li className="breadcrumb-item">
            <a href="/">Home</a>
          </li>
          <li className="breadcrumb-item">
            <button
              type="button"
              className="btn btn-link p-0 align-baseline"
              onClick={onBack}
            >
              Interview Prep
            </button>
          </li>
          <li className="breadcrumb-item">
            <button
              type="button"
              className="btn btn-link p-0 align-baseline"
              onClick={() => goToStep(0)}
            >
              JD check
            </button>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            {stepNames[step]} (step {step + 1} of 3)
          </li>
        </ol>
      </nav>
      <MiniCarousel label="JD check" total={3} index={step} onChange={goToStep} title={titles[step]} maxIndex={maxStep} gateHint={gateHint}>
        {step === 0 && (
          <div className="card p-4 fade-in">
            <div className="flow-hero mb-3" aria-hidden="true">
              <span className="flow-hero-mic" aria-hidden="true">📄</span>
            </div>
            <h3 className="section-title h5">Paste the job description</h3>
            <p className="text-muted mb-2">
              Copy the JD from the posting and paste it here — or upload a
              .txt / .md file. PDFs and Word files can&apos;t be read in the
              browser, so paste those instead.
            </p>
            <label htmlFor="jd-text" className="form-label fw-semibold">
              Job description
            </label>
            <textarea
              id="jd-text"
              className="form-control"
              rows={8}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job description here…"
            />
            <div className="d-flex gap-2 flex-wrap mt-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => jdInputRef.current?.click()}
              >
                Upload .txt / .md
              </button>
              <input
                ref={jdInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="d-none"
                aria-label="Upload job description file"
                onChange={(e) => void handleFile(e.target.files?.[0], setJdText)}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setJdText(SAMPLE_JD)}
              >
                Try a sample JD
              </button>
            </div>
            {fileNote && (
              <div className="alert alert-warning py-2 mt-2 mb-0" role="alert">
                {fileNote}
              </div>
            )}
            <button
              type="button"
              className="btn btn-primary w-100 mt-3"
              onClick={() => goToStep(1)}
              disabled={!jdValid}
            >
              Next: your resume →
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="card p-4 fade-in">
            <div className="flow-hero mb-3" aria-hidden="true">
              <span className="flow-hero-mic" aria-hidden="true">📋</span>
            </div>
            <h3 className="section-title h5">Paste your resume</h3>
            <p className="text-muted mb-2">
              Your resume text — the same paste-or-upload as the JD. Nothing
              leaves this browser: the match runs entirely on your device.
            </p>
            <label htmlFor="resume-text" className="form-label fw-semibold">
              Your resume
            </label>
            <textarea
              id="resume-text"
              className="form-control"
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste your resume text here…"
            />
            <div className="d-flex gap-2 flex-wrap mt-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => resumeInputRef.current?.click()}
              >
                Upload .txt / .md
              </button>
              <input
                ref={resumeInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="d-none"
                aria-label="Upload resume file"
                onChange={(e) => void handleFile(e.target.files?.[0], setResumeText)}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setResumeText(SAMPLE_RESUME)}
              >
                Try a sample resume
              </button>
            </div>
            {fileNote && (
              <div className="alert alert-warning py-2 mt-2 mb-0" role="alert">
                {fileNote}
              </div>
            )}
            {error && (
              <div className="alert alert-warning py-2 mt-2 mb-0" role="alert">
                {error}
              </div>
            )}
            <button
              type="button"
              className="btn btn-primary btn-lg w-100 mt-3"
              onClick={runAnalysis}
              disabled={resumeText.trim().length < 20}
              data-testid="jd-analyse"
            >
              Analyse the match
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            {shown ? (
              <div className="card p-4">
                <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                  <div>
                    <h3 className="section-title h5 mb-1">
                      {shown.matchPct}% match
                    </h3>
                    <p className="text-muted small mb-0">{shown.jdTitle}</p>
                  </div>
                  <span className="badge badge-soft">
                    {shown.jdWordCount} JD words · {shown.resumeWordCount} resume words
                  </span>
                </div>
                <div
                  className="progress my-3"
                  role="progressbar"
                  aria-valuenow={shown.matchPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Resume to job description match"
                >
                  <div
                    className="progress-bar"
                    style={{
                      width: `${shown.matchPct}%`,
                      backgroundColor:
                        shown.matchPct >= 70
                          ? "var(--ipc-accent)"
                          : shown.matchPct >= 50
                            ? "var(--ipc-warn)"
                            : "var(--ipc-danger)",
                    }}
                  />
                </div>
                <p className="text-muted small">
                  {shown.matched.length + shown.missing.length === 0 ? (
                    <>
                      No recognised skills were found in the JD, so there is
                      no skill count behind the percentage above.
                    </>
                  ) : (
                    <>
                      {shown.matched.length} of{" "}
                      {shown.matched.length + shown.missing.length} recognised
                      skills the JD names appear in your resume. The{" "}
                      {shown.matchPct}% above is weighted by mentions:{" "}
                      {shown.matched.reduce((s, k) => s + k.jdCount, 0)} of{" "}
                      {[...shown.matched, ...shown.missing].reduce(
                        (s, k) => s + k.jdCount,
                        0,
                      )}{" "}
                      JD skill mentions are covered by your resume.
                    </>
                  )}
                  {shown.requiredYears !== null && (
                    <>
                      {" "}
                      The JD asks for {shown.requiredYears}+ years
                      {shown.resumeYears !== null
                        ? `; your resume's “N years” phrases top out at ${shown.resumeYears}.`
                        : "; your resume states no “N years” figure."}
                    </>
                  )}
                </p>

                {shown.matched.length > 0 && (
                  <>
                    <h4 className="section-title h6">You show these</h4>
                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {shown.matched.map((s) => (
                        <span key={s.term} className="badge text-bg-success" title={`Mentioned ${s.jdCount}× in the JD`}>
                          {s.term} · {s.jdCount}×
                        </span>
                      ))}
                    </div>
                  </>
                )}

                {shown.missing.length > 0 && (
                  <>
                    <h4 className="section-title h6">Missing from your resume</h4>
                    <div className="d-flex flex-wrap gap-1 mb-3">
                      {shown.missing.map((s) => (
                        <span key={s.term} className="badge text-bg-danger" title={`Mentioned ${s.jdCount}× in the JD`}>
                          {s.term} · {s.jdCount}×
                        </span>
                      ))}
                    </div>
                  </>
                )}

                <h4 className="section-title h6">Gaps to fix</h4>
                <ul className="mb-3">
                  {shown.gaps.map((g, i) => (
                    <li key={i} className="mb-1">{g}</li>
                  ))}
                </ul>

                <h4 className="section-title h6">
                  Interview questions this JD suggests
                </h4>
                <ul className="mb-3">
                  {shown.questions.map((q, i) => (
                    <li key={i} className="mb-2">
                      <strong>{q.text}</strong>
                      <br />
                      <span className="text-muted small">{q.why}</span>
                    </li>
                  ))}
                </ul>

                <div className="d-flex gap-2 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => {
                      setResult(null);
                      setStep(0);
                    }}
                  >
                    Check another JD
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={onBack}
                  >
                    Back
                  </button>
                </div>
              </div>
            ) : (
              <div className="card p-4">
                <p className="mb-3">
                  No match report yet — paste a job description and your resume
                  first.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStep(0)}
                >
                  Start with the job description →
                </button>
              </div>
            )}

            {history.length > 1 && (
              <div className="card p-4 mt-3">
                <h4 className="section-title h6">Earlier checks</h4>
                <ul className="list-unstyled mb-0">
                  {history.slice(1).map((h) => (
                    <li key={h.id} className="d-flex justify-content-between gap-2 mb-1">
                      <span>
                        {h.jdTitle} — <strong>{h.matchPct}% weighted match</strong>
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => onDelete(h.id)}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </MiniCarousel>
    </div>
  );
}
