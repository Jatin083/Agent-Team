"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { api, isFinished, TaskRow } from "@/lib/api";
import { FADE, project, SPRING, SPRING_FLICK } from "@/lib/motion";
import { isHidden } from "@/lib/pendingDelete";
import { useAuth } from "./AuthProvider";
import { useSidebar } from "./Shell";
import ThemePicker from "./ThemePicker";
import { HistoryIcon, Logo, LogoutIcon, PanelIcon, PencilIcon, PlusIcon, SearchIcon } from "./Icons";

function groupByDay(tasks: TaskRow[]) {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 864e5).toDateString();
  const groups: { label: string; items: TaskRow[] }[] = [];
  for (const t of tasks) {
    const d = new Date(t.created_at).toDateString();
    const label = d === today ? "Today" : d === yesterday ? "Yesterday" : "Earlier";
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(t);
    else groups.push({ label, items: [t] });
  }
  return groups;
}

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { toggle } = useSidebar();
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [provider, setProvider] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const load = async () => {
      clearTimeout(timer);
      try {
        const rows = await api.listTasks();
        if (stop) return;
        setTasks(rows);
        setOffline(false);
        timer = setTimeout(load, rows.some((t) => !isFinished(t.status)) ? 1500 : 8000);
      } catch {
        if (stop) return;
        setOffline(true);
        timer = setTimeout(load, 4000);
      }
    };
    load();
    api.health().then((h) => setProvider(h.provider)).catch(() => {});
    window.addEventListener("tasks:changed", load);
    return () => {
      stop = true;
      clearTimeout(timer);
      window.removeEventListener("tasks:changed", load);
    };
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const visible = tasks.filter((t) => !isHidden(t.id));
  const shown = query ? visible.filter((t) => t.user_input.toLowerCase().includes(query.toLowerCase())) : visible;

  // Phone drawer: follows the finger, and a flick decides open or closed by where it would land.
  const DRAWER = 284;
  const isPhone = useIsPhone();
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!isPhone) {
      placed.current = false;
      return void x.set(0);
    }
    const target = open ? 0 : -DRAWER - 40;
    // First placement on a phone is instant, so the drawer doesn't slide shut on page load.
    if (!placed.current) {
      placed.current = true;
      return void x.set(target);
    }
    animate(x, target, reduce ? FADE : SPRING);
  }, [open, isPhone, reduce, x]);
  const endDrag = (_: unknown, info: { velocity: { x: number } }) => {
    const landing = x.get() + project(info.velocity.x);
    const stayOpen = landing > -DRAWER / 2;
    if (stayOpen) animate(x, 0, { ...(reduce ? FADE : SPRING_FLICK), velocity: info.velocity.x });
    else setOpen(false);
  };

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label="Open task list" aria-expanded={open}>
          <HistoryIcon size={18} />
        </button>
        <Link href="/app" className="brand"><Logo size={24} /> Baton</Link>
        <Link href="/app" className="icon-btn" aria-label="New task"><PlusIcon size={18} /></Link>
      </div>

      <motion.aside
        className={`sidebar ${open ? "open" : ""}`}
        style={isPhone ? { x } : undefined}
        drag={isPhone && open ? "x" : false}
        dragConstraints={{ left: -DRAWER, right: 0 }}
        dragElastic={{ left: 0, right: 0.08 }}
        dragMomentum={false}
        onDragEnd={endDrag}
        aria-hidden={isPhone && !open ? true : undefined}
      >
        <div className="sb-head">
          <Link href="/app" className="brand"><Logo size={24} /> <span>Baton</span></Link>
          <button className="icon-btn ghost sb-collapse" onClick={toggle} aria-label="Close sidebar" title="Close sidebar">
            <PanelIcon size={18} />
          </button>
        </div>

        <Link href="/app" className={`sb-row ${pathname === "/app" ? "active" : ""}`}>
          <PencilIcon size={17} /> New task
        </Link>
        <label className="sb-row sb-search">
          <SearchIcon size={17} />
          <input
            type="search"
            placeholder="Search tasks"
            aria-label="Search tasks"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Link href="/history" className={`sb-row ${pathname === "/history" ? "active" : ""}`}>
          <HistoryIcon size={17} /> All tasks
        </Link>

        <nav className="task-list" aria-label="Your tasks">
          {offline && <p className="side-empty">Can&apos;t reach the server</p>}
          {!offline && tasks.length === 0 && <p className="side-empty">Your tasks show up here.</p>}
          {!offline && tasks.length > 0 && shown.length === 0 && <p className="side-empty">No match</p>}
          {groupByDay(shown).map((g) => (
            <div key={g.label}>
              <p className="side-label">{g.label}</p>
              {g.items.map((t) => (
                <Link
                  key={t.id}
                  href={`/tasks/${t.id}`}
                  className={pathname === `/tasks/${t.id}` ? "task-link active" : "task-link"}
                  title={t.user_input}
                >
                  <span className={`dot dot-${t.status}`} aria-hidden />
                  <span className="task-link-text">{t.user_input}</span>
                  <span className={`mode-tag mode-${t.mode ?? "code"}`}>{t.mode === "research" ? "R" : "C"}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-foot">
          <div className="avatar-circle" aria-hidden>{user?.name.slice(0, 1).toUpperCase()}</div>
          <div className="who">
            <b>{user?.name}</b>
            <span className="muted">{offline ? "Offline" : provider ? `Model: ${provider}` : user?.email}</span>
          </div>
          <ThemePicker direction="up" />
          <button className="icon-btn ghost" onClick={logout} aria-label="Sign out" title="Sign out">
            <LogoutIcon size={16} />
          </button>
        </div>
      </motion.aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
    </>
  );
}

function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone;
}
