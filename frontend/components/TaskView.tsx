"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, isFinished, STATUS_LABEL, TaskDetail, TaskStatus, tasksChanged } from "@/lib/api";
import { FADE, SPRING } from "@/lib/motion";
import { hide, unhide } from "@/lib/pendingDelete";
import Composer from "./Composer";
import ReportView from "./ReportView";
import ResearchThread from "./ResearchThread";
import { DownloadIcon, ExternalIcon, PanelIcon, TrashIcon, XIcon } from "./Icons";
import RunStrip from "./RunStrip";
import Thread from "./Thread";
import { useToast } from "./Toast";
import TopBar from "./TopBar";
import Workspace from "./Workspace";

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`badge badge-${status}`}>
      {!isFinished(status) && <span className="pulse" aria-hidden />}
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

export default function TaskView({ taskId }: { taskId: number }) {
  const router = useRouter();
  const toast = useToast();
  const reduce = useReducedMotion();
  const wide = useWide();
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [round, setRound] = useState<number | null>(null);
  const [focusFile, setFocusFile] = useState<{ name: string; at: number } | null>(null);
  const [panel, setPanel] = useState(false);
  const [followUp, setFollowUp] = useState("");
  const [poke, setPoke] = useState(0);
  const [live, setLive] = useState(false); // after first load, only new messages animate in
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastStatus = useRef<TaskStatus | null>(null);
  const autoOpened = useRef(false);

  useEffect(() => {
    setDetail(null);
    setLive(false);
    setRound(null);
    setNotFound(false);
    setPanel(false);
    lastStatus.current = null;
    autoOpened.current = false;
  }, [taskId]);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const d = await api.getTask(taskId);
        if (stop) return;
        setDetail(d);
        setError(null);
        const prev = lastStatus.current;
        if (prev && !isFinished(prev) && isFinished(d.task.status)) {
          toast({
            message:
              d.task.status === "completed" ? (d.task.mode === "research" ? "Accepted. Your report is ready." : "Approved. Your app is ready.") :
              d.task.status === "cancelled" ? "Stopped." :
              d.task.status === "failed" ? "The run failed." : "Not approved within the round limit.",
          });
          tasksChanged();
        }
        lastStatus.current = d.task.status;
        setTimeout(() => !stop && setLive(true), 0);
        if (!isFinished(d.task.status)) timer = setTimeout(load, 1000);
      } catch (e) {
        if (stop) return;
        if (e instanceof ApiError && e.status === 404) return setNotFound(true);
        setError((e as Error).message);
        timer = setTimeout(load, 2500);
      }
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [taskId, poke, toast]);

  const running = detail ? !isFinished(detail.task.status) : false;
  const count = detail?.iterations.length ?? 0;
  const events = detail?.events.length ?? 0;

  // Open the result panel by itself once there is something to show, on wide screens.
  useEffect(() => {
    if (!detail || autoOpened.current || !wide) return;
    if (count > 0 && (!running || count >= 1)) {
      autoOpened.current = true;
      setPanel(true);
    }
  }, [detail, count, running, wide]);

  // Follow the newest message while the team works.
  useEffect(() => {
    if (running) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    if (running) setRound(null);
  }, [count, events, running, reduce]);

  if (notFound) return <p className="center-note muted">This task doesn&apos;t exist or isn&apos;t yours.</p>;
  if (!detail) return <p className="center-note muted">{error ?? "Loading…"}</p>;

  const { task, iterations } = detail;
  const last = iterations[iterations.length - 1];
  const research = task.mode === "research";

  async function stopTask() {
    try {
      await api.cancel(taskId);
      setPoke((p) => p + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // No confirm dialog: hide now, delete for real only if Undo isn't pressed.
  function deleteTask() {
    hide(taskId);
    if (running) api.cancel(taskId).catch(() => {});
    router.replace("/app");
    toast({
      message: "Task deleted",
      action: { label: "Undo", run: () => { unhide(taskId); router.push(`/tasks/${taskId}`); } },
      onExpire: () => {
        api.remove(taskId).catch(() => {}).finally(() => {
          unhide(taskId);
          tasksChanged();
        });
      },
    });
  }
  async function refine(text: string, maxIter: number) {
    await api.refine(taskId, text, maxIter);
    setPoke((p) => p + 1);
    tasksChanged();
  }
  const openPanel = (r: number | null) => {
    setRound(r);
    setPanel(true);
  };

  return (
    <div className={`task-chat ${panel ? "has-panel" : ""}`}>
      <section className="chat-col" aria-label="Conversation">
        <TopBar
          title={
            <>
              <span className="topline-name" title={task.user_input}>{task.user_input}</span>
              <StatusBadge status={task.status} />
            </>
          }
        >
          {last && !research && (
            <a className="btn btn-outline btn-sm" href={api.previewUrl(task.share_id)} target="_blank" rel="noopener noreferrer">
              <ExternalIcon size={14} /> <span className="hide-sm">Open app</span>
            </a>
          )}
          {last && !panel && (
            <button className="icon-btn ghost" onClick={() => openPanel(null)} aria-label="Show the result panel" title="Show result">
              <PanelIcon size={17} />
            </button>
          )}
          {last && !running && !research && (
            <button className="icon-btn ghost" onClick={() => api.downloadZip(taskId).catch((e) => setError(e.message))} aria-label="Download zip" title="Download .zip">
              <DownloadIcon size={16} />
            </button>
          )}
          <button className="icon-btn ghost" onClick={deleteTask} aria-label="Delete task" title="Delete task">
            <TrashIcon size={16} />
          </button>
        </TopBar>

        <div className="chat-scroll" ref={scrollRef}>
          <div className="runstrip-wrap">
            <RunStrip detail={detail} />
          </div>
          <div className="chat-inner">
            {error && <p className="error">{error}</p>}
            {research ? (
              <ResearchThread detail={detail} animateNew={live} onOpenReport={(r) => openPanel(r)} />
            ) : (
              <Thread
                detail={detail}
                animateNew={live}
                onOpenArtifact={(r) => openPanel(r)}
                onOpenFile={(r, f) => {
                  setFocusFile({ name: f, at: Date.now() });
                  openPanel(r);
                }}
              />
            )}
          </div>
        </div>

        <div className="chat-dock">
          <Composer
            value={followUp}
            onChange={setFollowUp}
            onSubmit={refine}
            onStop={stopTask}
            running={running}
            placeholder={research ? "Ask for a change, like “add a section on costs”" : "Ask for a change, like “add a dark mode”"}
            disabled={!running && !last}
            hint={running ? "The crew is working… press stop to end the run" : research ? "Waiting for the first draft…" : "Waiting for the first version…"}
          />
          <p className="dock-note">
            {research ? "Agents can make mistakes. Check the cited sources before you rely on a claim." : "Agents can make mistakes. The Reviewer’s tests are the check."}
          </p>
        </div>
      </section>

      <AnimatePresence>
        {panel && last && (
          <motion.aside
            key="panel"
            className="art-panel"
            aria-label="Result"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
            transition={reduce ? FADE : SPRING}
          >
            <div className="art-head">
              <div className="art-title">
                <b title={task.user_input}>{task.user_input}</b>
                <small>{research ? "Research report" : "Web app"}</small>
              </div>
              <button className="icon-btn ghost" onClick={() => setPanel(false)} aria-label="Close the result panel" title="Close">
                <XIcon size={16} />
              </button>
            </div>
            {research ? (
              <ReportView detail={detail} round={round} setRound={setRound} />
            ) : (
              <Workspace detail={detail} round={round} setRound={setRound} focusFile={focusFile} />
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
