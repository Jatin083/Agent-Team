"use client";

import { useParams } from "next/navigation";
import TaskView from "@/components/TaskView";

export default function TaskPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  if (!Number.isInteger(id)) return <p className="center-note error">Invalid task id.</p>;
  return <TaskView taskId={id} />;
}
