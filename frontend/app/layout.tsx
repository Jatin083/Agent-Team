import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import AuthProvider from "@/components/AuthProvider";
import Shell from "@/components/Shell";
import CurtainProvider from "@/components/landing/Curtain";
import "./globals.css";
import "./chat.css";
import "./typography.css";

const sans = Geist({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Agent Team",
  description: "Planner, Coder and Reviewer agents that plan, write and review code.",
};

// Applies the saved theme before the first paint, so the page does not flash.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="blueprint"||t==="night"||t==="black")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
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
