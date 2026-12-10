import { describe, expect, it } from "vitest";
import {
  buildCssDigest,
  detectTechStack,
  locatePanelSnippet,
  panelLabel,
  replaceOnce
} from "./html-panel-edit";

describe("html-panel-edit", () => {
  it("locates panel snippet by id and replaces once", () => {
    const source = `<div class="wrap"><div id="kpi" class="panel"><span>今日访问</span></div></div>`;
    const snippet = locatePanelSnippet(source, {
      id: "kpi",
      className: "panel",
      tagName: "div",
      textPreview: "今日访问",
      outerHTML: `<div id="kpi" class="panel"><span>今日访问</span></div>`
    });
    expect(snippet).toBe(`<div id="kpi" class="panel"><span>今日访问</span></div>`);
    const next = replaceOnce(source, snippet ?? "", `<div id="kpi" class="panel"><span>本周访问</span></div>`);
    expect(next).toContain("本周访问");
  });

  it("detects tech stack and builds css digest", () => {
    expect(detectTechStack(["<script src='jquery.min.js'></script>", "echarts.init"])).toEqual([
      "jQuery",
      "ECharts"
    ]);
    const digest = buildCssDigest(
      [
        { path: "css/other.css", content: ".a{color:red}" },
        { path: "css/index.css", content: ".title{color:#38bdf8}" }
      ],
      1000
    );
    expect(digest.startsWith("/* css/index.css */")).toBe(true);
  });

  it("builds panel label from text", () => {
    expect(panelLabel({
      textPreview: "政务服务大数据可视化监管平台",
      className: "title",
      id: "",
      tagName: "div",
      selector: "div.title"
    })).toBe("政务服务大数据可视化监管平台");
  });

  it("locates .box module among peers by child chart id", () => {
    const source = `
		<div class="box">
			<div class="tit">模块A</div>
			<div class="boxnav" id="echart4" style="height: 200px;"></div>
		</div>
		<div class="box">
			<div class="tit">模块B</div>
			<div class="boxnav" style="height: 250px;" id="echart5"></div>
		</div>`;
    const snippet = locatePanelSnippet(source, {
      id: "",
      className: "box",
      tagName: "div",
      textPreview: "模块B",
      outerHTML:
        `<div class="box"><div class="tit">模块B</div><div class="boxnav" style="height: 250px;" id="echart5"></div></div>`
    });
    expect(snippet).toContain('id="echart5"');
    expect(snippet).toContain("模块B");
    expect(snippet?.startsWith('<div class="box">')).toBe(true);
  });
});
