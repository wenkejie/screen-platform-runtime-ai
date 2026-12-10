import { beforeEach, describe, expect, it } from "vitest";
import {
  createProject,
  getProject,
  getWorkspaceSnapshot,
  listProjects,
  listTasks,
  resetMockData
} from "./mock-client";

describe("mock-client", () => {
  beforeEach(() => {
    resetMockData();
  });

  it("lists seeded projects", async () => {
    const projects = await listProjects();
    expect(projects.length).toBeGreaterThanOrEqual(3);
    expect(projects[0]?.name).toBeTruthy();
  });

  it("creates a project and workspace snapshot", async () => {
    const created = await createProject({
      name: "测试项目",
      description: "phase2",
      sourceMode: "text",
      canvas: { width: 1920, height: 1080 }
    });

    expect(created.id).toMatch(/^proj_/);
    expect(created.status).toBe("draft");

    const fetched = await getProject(created.id);
    expect(fetched?.name).toBe("测试项目");

    const tasks = await listTasks(created.id);
    expect(tasks.length).toBe(1);

    const snap = await getWorkspaceSnapshot(created.id);
    expect(snap?.project.id).toBe(created.id);
    expect(snap?.task?.projectId).toBe(created.id);
    expect(snap?.structure.length).toBeGreaterThan(0);
  });
});
