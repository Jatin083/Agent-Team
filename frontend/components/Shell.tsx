"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import Sidebar from "./Sidebar";
import ToastProvider from "./Toast";
import LiveGradient from "@/components/landing/LiveGradient";

/** Desktop sidebar can collapse to give the conversation the whole width (remembered). */
const SidebarContext = createContext<{ collapsed: boolean; toggle: () => void }>({ collapsed: false, toggle: () => {} });
export const useSidebar = () => useContext(SidebarContext);

export default function Shell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("sidebar") === "collapsed");
    } catch {
      /* ignore */
    }
  }, []);
  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem("sidebar", c ? "open" : "collapsed");
      } catch {
        /* ignore */
      }
      return !c;
    });

  // The landing page and its info pages have their own layout (nav + footer), never the app sidebar.
  if (["/", "/how-it-works", "/features", "/built-with"].includes(pathname)) return <>{children}</>;
  // every app page shares one background: a soft single-colour gradient that drifts and follows the pointer
  const bg = <LiveGradient className="lg-prompt lg-app" intensity={1.3} />;
  if (!user)
    return (
      <>
        {bg}
        <main className="public">{children}</main>
      </>
    );
  return (
    <ToastProvider>
      {bg}
      <SidebarContext.Provider value={{ collapsed, toggle }}>
        <div className={`shell ${collapsed ? "is-collapsed" : ""}`}>
          <Sidebar />
          <main className="main">{children}</main>
        </div>
      </SidebarContext.Provider>
    </ToastProvider>
  );
}
