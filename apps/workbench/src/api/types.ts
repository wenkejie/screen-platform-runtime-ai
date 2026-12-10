export type ProjectStatus = "draft" | "running" | "ready" | "failed";

export type SourceMode = "screenshot" | "text" | "screenshot_and_text";

export type TaskStatus = "pending" | "running" | "succeeded" | "failed";

export type StepStatus = "pending" | "running" | "done" | "error";

export interface CanvasSpec {
  width: number;
  height: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  sourceMode: SourceMode;
  canvas: CanvasSpec;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  sourceMode: SourceMode;
  canvas: CanvasSpec;
}

export interface TaskStep {
  id: string;
  title: string;
  status: StepStatus;
}

export interface AgentTask {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  steps: TaskStep[];
  updatedAt: string;
}

export interface QaIssue {
  id: string;
  severity: "info" | "warn" | "error";
  message: string;
}

export interface LogEntry {
  id: string;
  level: "info" | "warn" | "error";
  message: string;
  at: string;
}

export interface WorkspaceSnapshot {
  project: Project;
  task: AgentTask | null;
  structure: string[];
  components: string[];
  logs: LogEntry[];
  qaIssues: QaIssue[];
  chatHints: string[];
}
