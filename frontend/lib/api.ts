export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

const TOKEN_KEY = "agent-team-token";

export type TaskStatus =
  | "queued"
  | "planning"
  | "coding"
  | "reviewing"
  | "searching"
  | "summarizing"
  | "writing"
  | "critiquing"
  | "completed"
  | "max_iterations"
  | "failed"
  | "cancelled";

export type Mode = "research" | "code";

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface TaskRow {
  id: number;
  user_input: string;
  mode: Mode;
  status: TaskStatus;
  provider: string | null;
  created_at: string;
  updated_at: string | null;
  iteration_count: number;
  last_passed: number | null;
}

export interface Review {
  feedback: string;
  passed: boolean;
  tests_passed: number;
  tests_total: number;
}

export interface SourceRef {
  ref: number;
  n: number;
  title: string;
  url: string;
}

export interface Report {
  markdown: string;
  sources: SourceRef[];
}

export interface Critique {
  verdict: "accept" | "search" | "summarize";
  feedback: string;
  passed: boolean;
  coverage: number;
  citation_score: number;
  cited: number;
  total: number;
}

export interface Source {
  id: number;
  n: number;
  round_no: number;
  query: string | null;
  title: string | null;
  url: string;
  snippet: string | null;
  kept: boolean | null;
  reason: string | null;
  summary: string | null;
  key_points: string[];
}

export interface Iteration {
  iteration_no: number;
  files: Record<string, string>;
  review: Review | null;
  notes: string | null;
  report?: Report | null;
  critique?: Critique | null;
}

export interface AgentEvent {
  id: number;
  agent: "planner" | "coder" | "reviewer" | "search" | "summarizer" | "writer" | "critic" | "system" | "user";
  message: string;
  created_at: string;
}

export interface TaskDetail {
  task: {
    id: number;
    share_id: string;
    user_input: string;
    mode: Mode;
    status: TaskStatus;
    provider: string | null;
    created_at: string;
    updated_at: string | null;
  };
  plan: string | null;
  sources?: Source[];
  final_report?: Report | null;
  final_critique?: Critique | null;
  iterations: Iteration[];
  final_files: Record<string, string>;
  final_review: Review | null;
  events: AgentEvent[];
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked: the session lasts until reload */
  }
}

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init, headers });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is the backend running?");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail =
        typeof body.detail === "string"
          ? body.detail
          : Array.isArray(body.detail)
            ? body.detail.map((d: { msg: string }) => d.msg.replace(/^Value error, /, "")).join(". ")
            : detail;
    } catch {
      /* not JSON */
    }
    if (res.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new Event("auth:logout"));
    }
    throw new ApiError(res.status, detail);
  }
  return res;
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await raw(path, init);
  return res.status === 204 ? (undefined as T) : (res.json() as Promise<T>);
}

export const api = {
  health: () => json<{ status: string; provider: string; search: string; max_iter: number }>("/api/health"),
  register: (name: string, email: string, password: string) =>
    json<{ token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  login: (email: string, password: string) =>
    json<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => json<User>("/api/auth/me"),
  listTasks: () => json<TaskRow[]>("/api/tasks"),
  getTask: (id: number) => json<TaskDetail>(`/api/tasks/${id}`),
  createTask: (user_input: string, max_iter: number, mode: Mode = "research") =>
    json<{ id: number }>("/api/tasks", { method: "POST", body: JSON.stringify({ user_input, max_iter, mode }) }),
  refine: (id: number, request: string, max_iter: number) =>
    json<{ id: number }>(`/api/tasks/${id}/refine`, { method: "POST", body: JSON.stringify({ request, max_iter }) }),
  cancel: (id: number) => json<{ id: number }>(`/api/tasks/${id}/cancel`, { method: "POST" }),
  remove: (id: number) => json<void>(`/api/tasks/${id}`, { method: "DELETE" }),
  async downloadZip(id: number) {
    const res = await raw(`/api/tasks/${id}/zip`);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `task-${id}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
  previewUrl: (shareId: string, round: number | "latest" = "latest") => `${API_URL}/preview/${shareId}/${round}/index.html`,
};

export const isFinished = (s: TaskStatus) =>
  s === "completed" || s === "max_iterations" || s === "failed" || s === "cancelled";

export const STATUS_LABEL: Record<TaskStatus, string> = {
  queued: "Queued",
  planning: "Planning",
  coding: "Coding",
  reviewing: "Reviewing",
  searching: "Searching",
  summarizing: "Summarizing",
  writing: "Writing",
  critiquing: "Critiquing",
  completed: "Done",
  max_iterations: "Not approved",
  failed: "Failed",
  cancelled: "Stopped",
};

export function tasksChanged() {
  window.dispatchEvent(new Event("tasks:changed"));
}

/** The report as one Markdown file: the body plus a numbered sources list. */
export function reportMarkdown(r: Report) {
  const list = r.sources.map((s) => `${s.ref}. [${s.title || s.url}](${s.url})`).join("\n");
  return `${r.markdown.trim()}

## Sources

${list}
`;
}

export function downloadText(name: string, text: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "report";
}
