"use client";

import Link from "next/link";
import { useSidebar } from "./Shell";
import { PanelIcon, PencilIcon } from "./Icons";

/** Slim bar above the conversation: sidebar toggle (when closed), the title, and actions on the right. */
export default function TopBar({ title, children }: { title?: React.ReactNode; children?: React.ReactNode }) {
  const { collapsed, toggle } = useSidebar();
  return (
    <header className="topline">
      <div className="topline-left">
        {collapsed && (
          <>
            <button className="icon-btn ghost" onClick={toggle} aria-label="Open sidebar" title="Open sidebar">
              <PanelIcon size={18} />
            </button>
            <Link href="/app" className="icon-btn ghost" aria-label="New task" title="New task">
              <PencilIcon size={17} />
            </Link>
          </>
        )}
        {title && <div className="topline-title">{title}</div>}
      </div>
      <div className="topline-right">{children}</div>
    </header>
  );
}
