import type { Metadata } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Interview Prep Coach (Beta) — Get ready for any role in a day",
  description:
    "(Beta) Key in a role and get a complete curated one-day prep plan: hour-blocked sprint, work pillars, coached interview questions with scoring, hands-on drills, cheat sheet and first-30-days plan. Client-side only — your plans stay in your browser.",
};

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('ipc-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-bs-theme',d?'dark':'light');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
