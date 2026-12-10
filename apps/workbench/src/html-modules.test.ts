import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { annotateHtmlWithModules, discoverHtmlModules } from "./html-modules-discover";
import { confirmAllModules, parseTemplateModulesDocument, upsertModule } from "./html-modules";

describe("html-modules discover", () => {
  it("discovers .box modules from sample html", () => {
    const html = `
      <div class="main">
        <div class="box"><div class="tit">水质监测</div><div class="boxnav" id="echart5"></div></div>
        <div class="box"><div class="tit">空气质量</div><div class="boxnav" id="echart6"></div></div>
      </div>`;
    const doc = discoverHtmlModules(html, { templateId: "demo" });
    expect(doc.modules.length).toBeGreaterThanOrEqual(2);
    expect(doc.modules.some((item: { label: string }) => item.label.includes("水质"))).toBe(true);
    expect(doc.modules.every((item: { fingerprint: string }) => item.fingerprint.startsWith("h"))).toBe(true);
  });

  it("annotates matched modules with data-bdv-module-id", () => {
    const html = `<div class="box"><div class="tit">A</div><div class="boxnav" id="echart1"></div></div>`;
    const doc = discoverHtmlModules(html, { templateId: "demo" });
    const out = annotateHtmlWithModules(html, doc);
    expect(out).toContain("data-bdv-module-id=");
  });

  it("parses and confirms modules document", () => {
    const draft = discoverHtmlModules(
      `<div class="box"><div class="tit">标题</div><div class="boxnav"></div></div>`,
      { templateId: "t1" }
    );
    const parsed = parseTemplateModulesDocument(draft);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    const confirmed = confirmAllModules(parsed.value);
    expect(confirmed.status).toBe("confirmed");
    const next = upsertModule(confirmed, {
      id: "custom",
      label: "自定义",
      selector: "div.box",
      role: "panel",
      status: "confirmed"
    });
    expect(next.modules.some((item) => item.id === "custom")).toBe(true);
  });
});

describe("html-modules against real template if present", () => {
  it("discovers modules from bdv-012 when available", () => {
    const file = path.resolve(__dirname, "../../../mock/templates/html/bdv-012/index.html");
    let html = "";
    try {
      html = readFileSync(file, "utf8");
    } catch {
      return;
    }
    const doc = discoverHtmlModules(html, { templateId: "bdv-012" });
    expect(doc.modules.length).toBeGreaterThan(0);
  });
});
