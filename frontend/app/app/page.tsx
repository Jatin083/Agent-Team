"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, Mode, tasksChanged } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import Composer from "@/components/Composer";
import TopBar from "@/components/TopBar";
import MascotStage from "@/components/MascotStage";
import Segmented from "@/components/Segmented";
import { Crew } from "@/components/Mascot";

const IDEAS: Record<Mode, string[]> = {
  research: [
    "How do heat pumps compare with gas boilers on cost?",
    "What does current research say about intermittent fasting?",
    "State of small modular nuclear reactors in 2026",
    "Pros and cons of a four-day work week",
  ],
  code: [
    "Build a todo app with filters",
    "Make a calculator with keyboard support",
    "Create a library book manager",
    "Build a pomodoro timer with a sound",
  ],
};

const COPY: Record<Mode, { title: string; sub: string; placeholder: string; submit: string; ready: string }> = {
  research: {
    title: "What should we research",
    sub: "Ask a question. Search finds sources, Summarize keeps the strong ones, the Writer drafts a cited report and the Critic sends it back until it holds up.",
    placeholder: "What are the real trade-offs of solar panels for a small home…",
    submit: "Start research",
    ready: "Search, Summarize, Writer and Critic are ready",
  },
  code: {
    title: "What are we building",
    sub: "Write it like a short brief. The Planner turns it into steps, the Coder builds it and the Reviewer tests it.",
    placeholder: "A habit tracker that remembers my streak…",
    submit: "Start build",
    ready: "Planner, Coder and Reviewer are ready",
  },
};

export default function Home() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("research");
  const router = useRouter();
  const { user } = useAuth();

  // A question typed on the landing page arrives as ?task=...&mode=...; put it in the box, then tidy the URL.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const task = q.get("task");
    const m = q.get("mode");
    if (m === "code" || m === "research") setMode(m);
    if (task) setText(task.slice(0, 4000));
    if (task || m) window.history.replaceState(null, "", "/app");
  }, []);

  async function start(task: string, maxIter: number) {
    const { id } = await api.createTask(task, maxIter, mode);
    tasksChanged();
    router.push(`/tasks/${id}`);
  }

  const c = COPY[mode];
  return (
    <div className="chat-page has-glow">
      <TopBar />
      <div className="brief has-stage">
        <div className="mode-switch">
          <Segmented
            id="mode"
            label="Mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "research", label: "Research" },
              { value: "code", label: "Code" },
            ]}
          />
        </div>
        <h1 className="brief-title">{c.title}, {user?.name.split(" ")[0]}?</h1>
        <p className="brief-sub">{c.sub}</p>

        <MascotStage text={text} mode={mode} />

        <Composer
          value={text}
          onChange={setText}
          onSubmit={start}
          autoFocus
          placeholder={c.placeholder}
          submitLabel={c.submit}
          header={
            <span className="cmp-crew"><Crew mode={mode} size={20} /> {c.ready}</span>
          }
        />

        <div className="ideas" aria-label="Ideas to start from">
          {IDEAS[mode].map((idea) => (
            <button key={idea} className="idea" onClick={() => setText(idea)}>{idea}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
