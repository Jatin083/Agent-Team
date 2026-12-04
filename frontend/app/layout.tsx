import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import AuthProvider from "@/components/AuthProvider";
import Shell from "@/components/Shell";
import CurtainProvider from "@/components/landing/Curtain";
import "./globals.css";
import "./chat.css";
import "./typography.css";

const sans = Geist({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono", display: "swap" });
// only for the big footer wordmark
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "Baton",
  description: "Baton, a multi-agent LLM system on LangGraph: Search, Summarize, Writer and Critic agents turn a question into a cited report. Code mode adds Planner, Coder and Reviewer.",
};

// Applies the saved theme before the first paint, so the page does not flash.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="blueprint"||t==="night"||t==="black"||t==="aurora")document.documentElement.dataset.theme=t}catch(e){}`;
// The landing intro plays once per session: mark it running before the first paint so the page doesn't flash.
const introScript = `try{var p=location.pathname,r=matchMedia("(prefers-reduced-motion: reduce)").matches;if(["/","/how-it-works","/features","/built-with"].indexOf(p)>-1&&!r&&!sessionStorage.getItem("intro-seen"))document.documentElement.dataset.intro="running"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript + introScript }} />
      </head>
      <body>
        <AuthProvider>
          <CurtainProvider>
            <Shell>{children}</Shell>
          </CurtainProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
