import type { Metadata } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import DataEnvBanner from "../components/DataEnvBanner";
import { storageKey } from "../lib/data-env.mjs";

export const metadata: Metadata = {
  title: "Interview Prep Coach (Beta) — Get ready for any role in a day",
  description:
    "(Beta) Key in a role and get a complete curated one-day prep plan: hour-blocked sprint, work pillars, coached interview questions with scoring, hands-on drills, cheat sheet and first-30-days plan. Client-side only — your plans stay in your browser.",
};

// Isolation (Dec 26, 2026): theme key is namespaced per data
// environment; ambiguous env reads nothing (system preference only).
const THEME_KEY = storageKey("ipc-theme");
const THEME_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_KEY)};var t=k?localStorage.getItem(k):null;var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-bs-theme',d?'dark':'light');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {/* A11y (Dec 28, 2026): first focusable element on every route,
            so keyboard/screen-reader users can bypass the banner + nav.
            Visually hidden until focused (.skip-link in globals.css). */}
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <DataEnvBanner demoLabel="Beta demo data only — plans and answers saved here stay in this browser" />
        {children}
      </body>
    </html>
  );
}
