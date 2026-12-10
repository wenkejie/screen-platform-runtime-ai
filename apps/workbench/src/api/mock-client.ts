import type {
  AgentTask,
  CreateProjectInput,
  Project,
  WorkspaceSnapshot
} from "./types";

const delay = (ms = 120): Promise<void> =>
  new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });

function nowIso(): string {
  return new Date().toISOString();
}

function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const seedProjects: Project[] = [
  {
    id: "proj_demo_city",
    name: "智慧城市运行监测",
    description: "城市综合运行数据大屏（截图还原示例）",
    sourceMode: "screenshot_and_text",
    canvas: { width: 1920, height: 1080 },
    status: "ready",
    createdAt: "2026-12-01T08:00:00.000Z",
    updatedAt: "2026-12-08T10:00:00.000Z"
  },
  {
    id: "proj_demo_ops",
    name: "动植检业务运行总览",
    description: "对齐 apps/runtime 视觉基准的示例项目",
    sourceMode: "text",
    canvas: { width: 1920, height: 1080 },
    status: "running",
    createdAt: "2026-12-05T09:30:00.000Z",
    updatedAt: "2026-12-10T02:00:00.000Z"
  },
  {
    id: "proj_demo_draft",
    name: "口岸查验看板草稿",
    description: "仅文字需求，尚未生成",
    sourceMode: "text",
    canvas: { width: 1920, height: 1080 },
    status: "draft",
    createdAt: "2026-12-09T14:00:00.000Z",
    updatedAt: "2026-12-09T14:00:00.000Z"
  }
];

const seedTasks: AgentTask[] = [
  {
    id: "task_city_1",
    projectId: "proj_demo_city",
    title: "截图分析 → Schema → 预览",
    status: "succeeded",
    updatedAt: "2026-12-08T10:00:00.000Z",
    steps: [
      { id: "s1", title: "Vision 分析", status: "done" },
      { id: "s2", title: "生成 Screen Schema", status: "done" },
      { id: "s3", title: "布局规划", status: "done" },
      { id: "s4", title: "代码生成（占位）", status: "done" },
      { id: "s5", title: "视觉验收", status: "done" }
    ]
  },
  {
    id: "task_ops_1",
    projectId: "proj_demo_ops",
    title: "文字生成运行中",
    status: "running",
    updatedAt: "2026-12-10T02:00:00.000Z",
    steps: [
      { id: "s1", title: "需求解析", status: "done" },
      { id: "s2", title: "生成 Screen Schema", status: "done" },
      { id: "s3", title: "布局规划", status: "running" },
      { id: "s4", title: "代码生成", status: "pending" },
      { id: "s5", title: "视觉验收", status: "pending" }
    ]
  }
];

let projects = [...seedProjects];
let tasks = [...seedTasks];

export function resetMockData(): void {
  projects = seedProjects.map((item) => ({ ...item, canvas: { ...item.canvas } }));
  tasks = seedTasks.map((task) => ({
    ...task,
    steps: task.steps.map((step) => ({ ...step }))
  }));
}

export async function listProjects(): Promise<Project[]> {
  await delay();
  return projects
    .map((item) => ({ ...item, canvas: { ...item.canvas } }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(id: string): Promise<Project | null> {
  await delay();
  const found = projects.find((item) => item.id === id);
  return found ? { ...found, canvas: { ...found.canvas } } : null;
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  await delay(180);
  const stamp = nowIso();
  const project: Project = {
    id: createId("proj"),
    name: input.name.trim(),
    description: input.description.trim(),
    sourceMode: input.sourceMode,
    canvas: { ...input.canvas },
    status: "draft",
    createdAt: stamp,
    updatedAt: stamp
  };
  projects = [project, ...projects];

  const task: AgentTask = {
    id: createId("task"),
    projectId: project.id,
    title: "等待启动生成流水线（Mock）",
    status: "pending",
    updatedAt: stamp,
    steps: [
      { id: "s1", title: "输入预处理", status: "pending" },
      { id: "s2", title: "生成 Screen Schema", status: "pending" },
      { id: "s3", title: "布局规划", status: "pending" },
      { id: "s4", title: "代码生成", status: "pending" },
      { id: "s5", title: "视觉验收", status: "pending" }
    ]
  };
  tasks = [task, ...tasks];
  return { ...project, canvas: { ...project.canvas } };
}

export async function listTasks(projectId?: string): Promise<AgentTask[]> {
  await delay();
  const filtered = projectId
    ? tasks.filter((task) => task.projectId === projectId)
    : tasks;
  return filtered
    .map((task) => ({
      ...task,
      steps: task.steps.map((step) => ({ ...step }))
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getWorkspaceSnapshot(projectId: string): Promise<WorkspaceSnapshot | null> {
  await delay();
  const project = projects.find((item) => item.id === projectId);
  if (!project) {
    return null;
  }
  const task =
    tasks
      .filter((item) => item.projectId === projectId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;

  return {
    project: { ...project, canvas: { ...project.canvas } },
    task: task
      ? {
          ...task,
          steps: task.steps.map((step) => ({ ...step }))
        }
      : null,
    structure: ["Header", "LeftPanel", "CenterMap", "RightPanel", "FooterStats"],
    components: ["KpiCard", "EChartPanel", "ModuleCard", "DataTable"],
    logs: [
      {
        id: "log1",
        level: "info",
        message: "Mock：工作区已加载，未连接真实 Agent。",
        at: nowIso()
      },
      {
        id: "log2",
        level: "info",
        message: `画布 ${project.canvas.width}×${project.canvas.height}`,
        at: nowIso()
      }
    ],
    qaIssues: [
      {
        id: "qa1",
        severity: "info",
        message: "Phase 2 使用静态 QA 列表；真实对比在后续阶段接入。"
      }
    ],
    chatHints: [
      "请根据截图还原左侧 KPI 模块。",
      "中央地图保持 roam=false。",
      "标题与图标用代码实现，勿整图当背景。"
    ]
  };
}
