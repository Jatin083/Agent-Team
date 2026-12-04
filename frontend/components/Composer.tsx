"use client";

import { useEffect, useRef, useState } from "react";
import { SendIcon, StopIcon } from "./Icons";

/**
 * Chat-style prompt box. Enter sends, Shift+Enter adds a line, the box grows with the text.
 * While the team works, the send button becomes Stop.
 */
export default function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  running = false,
  placeholder = "Describe the app you want…",
  autoFocus,
  disabled,
  hint,
  header,
  submitLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (text: string, maxIter: number) => Promise<void>;
  onStop?: () => void;
  running?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  hint?: string;
  /** Optional row above the text box (the home page shows the team here). */
  header?: React.ReactNode;
  /** Text next to the send arrow; icon only when left out. */
  submitLabel?: string;
}) {
  const [maxIter, setMaxIter] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && !running && !busy && value.trim().length >= 3;

  // Grow with the text, up to about 8 lines.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
    el.style.overflowY = el.scrollHeight > 220 ? "auto" : "hidden"; // scrollbar only past the max height
  }, [value]);

  async function submit() {
    if (!canSend) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(value.trim(), maxIter);
      onChange("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className={`cmp ${disabled ? "is-disabled" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {header && <div className="cmp-head">{header}</div>}
      <label htmlFor="composer-input" className="sr-only">{placeholder}</label>
      <textarea
        ref={ref}
        id="composer-input"
        value={value}
        autoFocus={autoFocus}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={running && hint ? hint : disabled && hint ? hint : placeholder}
        rows={1}
        maxLength={4000}
      />
      <div className="cmp-bar">
        <div className="cmp-rounds" role="radiogroup" aria-label="Rounds the team may try">
          <span className="cmp-rounds-label">Rounds</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={maxIter === n}
              className={maxIter === n ? "on" : ""}
              onClick={() => setMaxIter(n)}
              disabled={disabled}
            >
              {n}
            </button>
          ))}
        </div>
        {running && onStop ? (
          <button type="button" className="cmp-send is-stop" onClick={onStop} aria-label="Stop the team" title="Stop">
            <StopIcon size={14} />
          </button>
        ) : (
          <button className={`cmp-send ${submitLabel ? "has-label" : ""}`} disabled={!canSend} aria-label={submitLabel ?? "Send"} title={submitLabel ?? "Send"}>
            {submitLabel && <span>{submitLabel}</span>}
            {busy ? <span className="spinner" /> : <SendIcon size={17} />}
          </button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
