import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Interview Prep Coach (Beta) — Walk in ready",
  description:
    "(Beta) Key in a role and get a complete one-day prep plan: an hour-blocked sprint, coached interview questions with instant scoring, hands-on drills, and a print-ready cheat sheet. Free — no sign-up, no cost.",
};

const STEPS = [
  {
    n: "1",
    title: "Tell us the role",
    text: "Role, level, when it is. One screen.",
    icon: "◎",
  },
  {
    n: "2",
    title: "Practice & score",
    text: "Answer coached questions. Instant 0–100 score, strengths, gaps, rewrite.",
    icon: "◐",
  },
  {
    n: "3",
    title: "Walk in ready",
    text: "Hour-blocked sprint, drills, cheat sheet + first-30-days plan.",
    icon: "✓",
  },
];

const FEATURES = [
  {
    icon: "◷",
    title: "One-day sprint",
    text: "Hour-blocked plan for today.",
  },
  {
    icon: "✎",
    title: "Coached questions",
    text: "9–10 per role. Scored 0–100.",
  },
  {
    icon: "♪",
    title: "Voice mock interviews",
    text: "Coach asks aloud. You answer aloud.",
  },
  {
    icon: "▤",
    title: "JD + resume check",
    text: "Match score, gaps, questions the JD suggests.",
  },
  {
    icon: "☀",
    title: "Daily Drill",
    text: "A fresh question every morning.",
  },
  {
    icon: "▣",
    title: "Saved plans",
    text: "Plans stay in your browser. Search them anytime.",
  },
];

export default function HeroPage() {
  return (
    <div className="hero-page">
      {/* Sticky nav — W6 pattern: logo, links, one CTA */}
      <header className="hero-nav sticky-top">
        <div className="container d-flex align-items-center justify-content-between py-2">
          <Link href="/" className="hero-logo text-decoration-none">
            <span className="hero-logo-mark" aria-hidden="true">
              ✓
            </span>{" "}
            Interview Prep Coach
          </Link>
          <nav className="d-none d-sm-flex gap-4" aria-label="Page">
            <a href="#how" className="hero-nav-link">
              How it works
            </a>
            <a href="#features" className="hero-nav-link">
              Features
            </a>
          </nav>
          <Link href="/app" className="btn btn-primary btn-sm hero-cta">
            Open app
          </Link>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        {/* Hero — headline + one-line value + dual CTA, above the fold */}
        <section className="hero-main">
          <div className="container py-5">
            <div className="row align-items-center g-4">
              <div className="col-lg-6 hero-enter">
                <p className="hero-eyebrow">Free · No sign-up · Your data stays in your browser</p>
                <h1 className="hero-headline">Walk into your interview ready.</h1>
                <p className="hero-value">
                  Key in a role, get a complete one-day prep plan — sprint,
                  coached questions with scoring, drills, and a cheat sheet.
                </p>
                <div className="d-flex flex-wrap gap-2">
                  <Link href="/app" className="btn btn-primary btn-lg hero-cta">
                    Launch app →
                  </Link>
                  <a href="#how" className="btn btn-outline-secondary btn-lg">
                    See how it works
                  </a>
                </div>
                <p className="hero-free mt-3 mb-0">
                  <span className="badge text-bg-warning">Beta</span>{" "}
                  <span className="badge text-bg-success">Free forever</span>{" "}
                  No paywall. No billing. No account.
                </p>
              </div>
              <div className="col-lg-6 hero-enter hero-enter-late">
                {/* Sample preview card — labelled as a sample, visuals over paragraphs */}
                <div className="hero-preview card shadow-sm" aria-label="Sample plan preview">
                  <div className="card-body">
                    <p className="text-muted small mb-1">Sample plan preview</p>
                    <h2 className="h5 mb-3">Senior Program Manager · Today</h2>
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <div className="hero-gauge" aria-label="Sample readiness score 83 out of 100">
                        <span className="hero-gauge-value">83</span>
                        <span className="hero-gauge-max">/100</span>
                      </div>
                      <div>
                        <p className="mb-0 fw-semibold">Readiness: Strong</p>
                        <p className="mb-0 text-muted small">
                          8 of 9 base questions scored
                        </p>
                      </div>
                    </div>
                    <div className="hero-sprint">
                      <div className="hero-sprint-row"><span>09:00</span><span>Warm-up + STAR stories</span><span>✓</span></div>
                      <div className="hero-sprint-row"><span>10:00</span><span>Practice round 1</span><span>✓</span></div>
                      <div className="hero-sprint-row"><span>11:00</span><span>Drills: metrics &amp; trade-offs</span><span>○</span></div>
                      <div className="hero-sprint-row"><span>13:00</span><span>Cheat sheet + first 30 days</span><span>○</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Proof strip — figures from the app's own library, not showcase numbers */}
        <section className="hero-proof border-top border-bottom">
          <div className="container py-3 d-flex flex-wrap justify-content-between gap-3">
            <div><strong className="hero-proof-num">12</strong><span className="text-muted"> role archetypes</span></div>
            <div><strong className="hero-proof-num">9–10</strong><span className="text-muted"> coached questions per plan</span></div>
            <div><strong className="hero-proof-num">0–100</strong><span className="text-muted"> instant answer scoring</span></div>
            <div><strong className="hero-proof-num">$0</strong><span className="text-muted"> free, client-side only</span></div>
          </div>
        </section>

        {/* How it works — 3 steps */}
        <section id="how" className="py-5">
          <div className="container">
            <h2 className="text-center mb-1">How it works</h2>
            <p className="text-center text-muted mb-4">Three steps. One day. Ready.</p>
            <div className="row g-3">
              {STEPS.map((s) => (
                <div key={s.n} className="col-12 col-md-4">
                  <div className="card h-100 text-center hero-step-card">
                    <div className="card-body">
                      <div className="hero-step-icon" aria-hidden="true">{s.icon}</div>
                      <p className="hero-step-num mb-1">Step {s.n}</p>
                      <h3 className="h5">{s.title}</h3>
                      <p className="text-muted mb-0">{s.text}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features — short cards, visuals over paragraphs */}
        <section id="features" className="py-5 bg-body-tertiary">
          <div className="container">
            <h2 className="text-center mb-4">Everything in the plan</h2>
            <div className="row g-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="col-6 col-lg-4">
                  <div className="card h-100 hero-feature-card">
                    <div className="card-body">
                      <div className="hero-feature-icon" aria-hidden="true">{f.icon}</div>
                      <h3 className="h6 mb-1">{f.title}</h3>
                      <p className="text-muted small mb-0">{f.text}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Free note */}
        <section className="py-5">
          <div className="container text-center">
            <h2 className="h4">Free — really free</h2>
            <p className="text-muted mx-auto" style={{ maxWidth: "34rem" }}>
              No account, no card, no trial that ends. Everything runs in your
              browser; your plans, answers, and scores never leave your device.
            </p>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="hero-closing py-5 text-center">
          <div className="container">
            <h2 className="mb-2">Your interview is one day away from ready.</h2>
            <p className="text-muted mb-4">Start your plan now — it takes a minute.</p>
            <Link href="/app" className="btn btn-primary btn-lg hero-cta">
              Launch app →
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-top py-3">
        <div className="container d-flex flex-wrap justify-content-between gap-2 small text-muted">
          <span>Interview Prep Coach — free, client-side only.</span>
          <Link href="/app" className="hero-nav-link">Open the app →</Link>
        </div>
      </footer>
    </div>
  );
}
