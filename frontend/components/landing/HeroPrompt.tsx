"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useAuth } from "../AuthProvider";
import { SendIcon } from "../Icons";
import { useCurtain } from "./Curtain";

const IDEAS = [
  "Build a pomodoro timer with a sound",
  "Make a quiz on world capitals",
  "Split a dinner bill between friends",
  "Track my daily habits",
  "Convert units for a cooking recipe",
];

/** Type types its own ideas until you start typing yours. Enter carries it into the app. */
function useTypedPlaceholder(active: boolean) {
  const reduce = useReducedMotion();
  const [text, setText] = useState(IDEAS[0]);
  useEffect(() => {
    if (!active || reduce) return;
    let idea = 0, len = 0, dir = 1;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const full = IDEAS[idea];
      len += dir;
      setText(full.slice(0, len));
      let wait = dir > 0 ? 42 : 18;
      if (dir > 0 && len >= full.length) { dir = -1; wait = 1700; }
      else if (dir < 0 && len <= 0) { dir = 1; idea = (idea + 1) % IDEAS.length; wait = 300; }
      timer = setTimeout(step, wait);
    };
    setText("");
    timer = setTimeout(step, 900);
    return () => clearTimeout(timer);
  }, [active, reduce]);
  return text;
}

export default function HeroPrompt({ id = "hero-task", onValue }: { id?: string; onValue?: (v: string) => void } = {}) {
  const go = useCurtain();
  const { user } = useAuth();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const placeholder = useTypedPlaceholder(!focused && !value);

  function submit() {
    const task = (value.trim() || IDEAS[0]).slice(0, 400);
    const target = `/app?task=${encodeURIComponent(task)}`;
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
      <label htmlFor={id} className="sr-only">Describe the app you want</label>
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
      <button className="cbtn cbtn-primary" aria-label="Give this task to the team">
        <span className="hprompt-btn-label">Give it to the team</span>
        <SendIcon size={16} />
      </button>
    </form>
  );
}
