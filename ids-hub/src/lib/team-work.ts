import type { Planning } from "./planning";
export const taskStatusLabels = {
  todo: "À faire",
  in_progress: "En cours",
  done: "Terminée",
} as const;

export type TaskStatus = keyof typeof taskStatusLabels;

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === "string" && Object.hasOwn(taskStatusLabels, value);
}

export type TeamMembership = {
  team_id: string;
  user_id: string;
  display_name: string;
  membership_role: "lead" | "member";
  is_active: boolean;
};

export type TeamTask = Planning & {
  id: string;
  team_id: string;
  assignee_id: string;
  shared_with_id: string | null;
  title: string;
  description: string;
  due_on: string | null;
  status: TaskStatus;
};

export type TeamWorkspaceData = {
  userId: string;
  teams: Array<{ id: string; name: string }>;
  memberships: TeamMembership[];
  tasks: TeamTask[];
};
