"use client";

import hljs from "highlight.js/lib/core";
import css from "highlight.js/lib/languages/css";
import javascript from "highlight.js/lib/languages/javascript";
import jsonLang from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import xml from "highlight.js/lib/languages/xml";
import { useMemo, useState } from "react";
import { CopyIcon } from "./Icons";

hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("css", css);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("json", jsonLang);
hljs.registerLanguage("markdown", markdown);
hljs.registerLanguage("python", python);

const LANG: Record<string, string> = {
  js: "javascript", mjs: "javascript", ts: "javascript", jsx: "javascript", tsx: "javascript",
  css: "css", html: "xml", htm: "xml", svg: "xml", json: "json", md: "markdown", py: "python",
};

export function langOf(path: string) {
  return LANG[path.split(".").pop()?.toLowerCase() ?? ""];
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      <CopyIcon size={14} /> {done ? "Copied" : label}
    </button>
  );
}

export default function CodeView({ path, code }: { path: string; code: string }) {
  const html = useMemo(() => {
    const lang = langOf(path);
    try {
      return lang ? hljs.highlight(code, { language: lang }).value : hljs.highlightAuto(code).value;
    } catch {
      return code.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    }
  }, [path, code]);
  const lines = code.split("\n").length;

  return (
    <div className="codeview">
      <div className="codeview-head">
        <span className="mono">{path}</span>
        <span className="muted small">{lines} lines</span>
        <CopyButton text={code} />
      </div>
      <div className="codeview-body">
        <pre className="gutter" aria-hidden>{Array.from({ length: lines }, (_, i) => i + 1).join("\n")}</pre>
        {/* highlight.js escapes the source text, so this HTML is safe */}
        <pre className="hljs"><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
      </div>
    </div>
  );
}
