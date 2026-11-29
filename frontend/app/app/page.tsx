"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, tasksChanged } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import Composer from "@/components/Composer";
import TopBar from "@/components/TopBar";
import MascotStage from "@/components/MascotStage";
import LiveGradient from "@/components/landing/LiveGradient";

const IDEAS = [
  "Build a todo app with filters",
  "Make a calculator with keyboard support",
  "Create a library book manager",
  "Build a pomodoro timer with a sound",
];

export default function Home() {
  const [text, setText] = useState("");
  const router = useRouter();
  const { user } = useAuth();

  // A task typed on the landing page arrives as ?task=...; put it in the box, then tidy the URL.
  useEffect(() => {
    const task = new URLSearchParams(window.location.search).get("task");
    if (task) {
      setText(task.slice(0, 4000));
      window.history.replaceState(null, "", "/app");
    }
  }, []);

  async function start(task: string, maxIter: number) {
    const { id } = await api.createTask(task, maxIter);
    tasksChanged();
    router.push(`/tasks/${id}`);
  }

  return (
    <div className="chat-page has-glow">
      <LiveGradient className="lg-prompt" intensity={1.3} />
      <TopBar />
      <div className="brief has-stage">
        <h1 className="brief-title">What are we building, {user?.name.split(" ")[0]}?</h1>
        <p className="brief-sub">Write it like a short brief. The Planner turns it into steps, the Coder builds it and the Reviewer tests it.</p>

        <MascotStage text={text} />

        <Composer
          value={text}
          onChange={setText}
          onSubmit={start}
          autoFocus
          placeholder="A habit tracker that remembers my streak…"
          submitLabel="Start build"
          header={
<span>Planner, Coder and Reviewer are ready</span>
          }
        />

        <div className="ideas" aria-label="Ideas to start from">
          {IDEAS.map((idea) => (
            <button key={idea} className="idea" onClick={() => setText(idea)}>{idea}</button>
          ))}
        </div>

      </div>
    </div>
  );
}
