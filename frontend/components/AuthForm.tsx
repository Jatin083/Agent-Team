"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { Logo } from "./Icons";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { login, register } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLogin = mode === "login";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isLogin && password.length < 8) return setError("Use at least 8 characters for the password.");
    setBusy(true);
    try {
      if (isLogin) await login(email, password);
      else await register(name, email, password);
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/app");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth-side">
        <Link href="/" aria-label="Agent Team home"><Logo size={36} /></Link>
        <h1>Plan. Code. Review.</h1>
        <p>Describe an app. Three AI agents plan it, write it and test it, then you open it in a new tab.</p>
        <ol className="auth-steps">
          <li><b>Planner</b> splits the task into steps</li>
          <li><b>Coder</b> writes the files</li>
          <li><b>Reviewer</b> runs the tests and sends it back until it passes</li>
        </ol>
      </div>

      <form className="auth-card" onSubmit={submit} noValidate>
        <h2>{isLogin ? "Sign in" : "Create your account"}</h2>
        <p className="muted">
          {isLogin ? "New here? " : "Already have an account? "}
          <Link href={isLogin ? "/register" : "/login"}>{isLogin ? "Create an account" : "Sign in"}</Link>
        </p>

        {!isLogin && (
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} />
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label className="field">
          <span>Password</span>
          <div className="pw">
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isLogin ? "current-password" : "new-password"}
              required
              minLength={isLogin ? undefined : 8}
            />
            <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-pressed={show}>
              {show ? "Hide" : "Show"}
            </button>
          </div>
          {!isLogin && <small className="muted">At least 8 characters.</small>}
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-solid btn-block" disabled={busy}>
          {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
