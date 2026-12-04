"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useAuth } from "../AuthProvider";
import { SendIcon } from "../Icons";
import { useCurtain } from "./Curtain";

const CODE_IDEAS = [
  "A todo app with due dates",
  "A pomodoro timer with a sound at the end",
  "A budget tracker with a monthly chart",
  "A habit tracker with streaks",
  "A markdown notes app",
];

const IDEAS = [
  "Heat pumps vs gas boilers on cost",
  "What does research say about intermittent fasting?",
  "State of small nuclear reactors in 2026",
  "Pros and cons of a four-day work week",
  "How do solid-state batteries work?",
];

/** Type types its own ideas until you start typing yours. Enter carries it into the app. */
function useTypedPlaceholder(active: boolean, ideas: string[]) {
  const reduce = useReducedMotion();
  const [text, setText] = useState(ideas[0]);
  useEffect(() => {
    if (!active || reduce) return;
    let idea = 0, len = 0, dir = 1;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const full = ideas[idea];
      len += dir;
      setText(full.slice(0, len));
      let wait = dir > 0 ? 42 : 18;
      if (dir > 0 && len >= full.length) { dir = -1; wait = 1700; }
      else if (dir < 0 && len <= 0) { dir = 1; idea = (idea + 1) % ideas.length; wait = 300; }
      timer = setTimeout(step, wait);
    };
    setText("");
    timer = setTimeout(step, 900);
    return () => clearTimeout(timer);
  }, [active, reduce, ideas]);
  return text;
}

export default function HeroPrompt({ id = "hero-task", onValue, mode = "research" }: { id?: string; onValue?: (v: string) => void; mode?: "research" | "code" } = {}) {
  const go = useCurtain();
  const { user } = useAuth();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const ideas = mode === "code" ? CODE_IDEAS : IDEAS;
  const placeholder = useTypedPlaceholder(!focused && !value, ideas);

  function submit() {
    const task = (value.trim() || ideas[0]).slice(0, 400);
    const target = `/app?task=${encodeURIComponent(task)}&mode=${mode}`;
    go(user ? target : `/register?next=${encodeURIComponent(target)}`);
  }

  return (
    <form
      className="hprompt"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor={id} className="sr-only">{mode === "code" ? "Describe an app" : "Ask a research question"}</label>
      <input
        id={id}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          onValue?.(e.target.value);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder || " "}
        autoComplete="off"
        maxLength={400}
      />
      {!value && !focused && <span className="hprompt-caret" aria-hidden />}
      <button className="cbtn cbtn-primary" aria-label={mode === "code" ? "Give this brief to the code crew" : "Give this question to the research crew"}>
        <span className="hprompt-btn-label">{mode === "code" ? "Build it" : "Research it"}</span>
        <SendIcon size={16} />
      </button>
    </form>
  );
}
