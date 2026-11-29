"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, isFinished, TaskRow } from "@/lib/api";
import { StatusBadge } from "@/components/TaskView";

export default function HistoryPage() {
  const [rows, setRows] = useState<TaskRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const load = () =>
      api
        .listTasks()
        .then((r) => {
          if (stop) return;
          setRows(r);
          setError(null);
          if (r.some((t) => !isFinished(t.status))) timer = setTimeout(load, 2000);
        })
        .catch((e) => !stop && setError((e as Error).message));
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="history">
      <h1>Task history</h1>
      {error && <p className="error">Can't load tasks: {error}</p>}
      {rows && rows.length === 0 && (
        <p className="muted">No tasks yet. <Link href="/app">Start one</Link>.</p>
      )}
      {rows && rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Rounds</th>
                <th>Model</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link href={`/tasks/${t.id}`}>{t.user_input}</Link>
                  </td>
                  <td><StatusBadge status={t.status} /></td>
                  <td>{t.iteration_count}</td>
                  <td>{t.provider}</td>
                  <td className="muted">{new Date(t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!rows && !error && <p className="muted">Loading…</p>}
    </div>
  );
}
