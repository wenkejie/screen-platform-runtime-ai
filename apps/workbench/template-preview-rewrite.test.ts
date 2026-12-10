import { describe, expect, it } from "vitest";
import { rewriteTemplateHtml, rewriteTemplateScript } from "./template-preview-rewrite";

describe("template-preview-rewrite", () => {
  it("strips meta refresh and replaces baidu map script", () => {
    const html = `<!doctype html><html><head>
<meta http-equiv="refresh" content="60;url='https://gitee.com/iGaoWei/big-data-view'">
<script src="http://api.map.baidu.com/api?v=2.0&ak=dead"></script>
</head><body><div id="map"></div><script>var map=new BMap.Map('map');</script></body></html>`;
    const out = rewriteTemplateHtml(html);
    expect(out).not.toMatch(/http-equiv=["']refresh["']/i);
    expect(out).not.toContain("api.map.baidu.com/api");
    expect(out).toContain("/template-shims/bmap-stub.js");
  });

  it("injects panel selector in edit mode", () => {
    const html = `<!doctype html><html><head><title>t</title></head><body><div class="panel">A</div></body></html>`;
    const out = rewriteTemplateHtml(html, { editMode: true });
    expect(out).toContain("/template-shims/panel-select.js");
  });

  it("rewrites expired jquery and echarts cdn urls in scripts", () => {
    const source = `
      var a='http://libs.baidu.com/jquery/1.9.1/jquery.min.js';
      var b='http://echarts.baidu.com/build/dist/echarts.js';
      var c='http://api.map.baidu.com/api?v=2.0&ak=x';
    `;
    const out = rewriteTemplateScript(source);
    expect(out).toContain("cdn.jsdelivr.net/npm/jquery@1.9.1");
    expect(out).toContain("cdn.jsdelivr.net/npm/echarts@4.9.0");
    expect(out).toContain("/template-shims/bmap-stub.js");
    expect(out).not.toContain("api.map.baidu.com/api");
  });
});
