/**
 * HTML/JS 预览改写：修复 BigDataView 失效 CDN，并降级百度地图。
 */
const BAIDU_SCRIPT_RE =
  /<script\b[^>]*\bsrc=["'][^"']*api\.map\.baidu\.com[^"']*["'][^>]*>\s*<\/script>/gi;
const META_REFRESH_RE = /<meta\b[^>]*http-equiv=["']refresh["'][^>]*>/gi;
const BAIDU_API_URL_RE = /https?:\/\/api\.map\.baidu\.com\/[^"'()\s]*/gi;

const CDN_REWRITES: Array<{ pattern: RegExp; to: string }> = [
  {
    pattern: /https?:\/\/libs\.baidu\.com\/jquery\/1\.9\.1\/jquery\.min\.js/gi,
    to: "https://cdn.jsdelivr.net/npm/jquery@1.9.1/dist/jquery.min.js"
  },
  {
    pattern: /https?:\/\/libs\.baidu\.com\/jquery\/[^"'()\s]+/gi,
    to: "https://cdn.jsdelivr.net/npm/jquery@1.12.4/dist/jquery.min.js"
  },
  {
    pattern: /https?:\/\/cdn\.bootcdn\.net\/ajax\/libs\/jquery\/[^"'()\s]+/gi,
    to: "https://cdn.jsdelivr.net/npm/jquery@1.12.4/dist/jquery.min.js"
  },
  {
    pattern: /https?:\/\/cdn\.hcharts\.cn\/highcharts\/highcharts\.js/gi,
    to: "https://cdn.jsdelivr.net/npm/highcharts@9.3.3/highcharts.js"
  },
  {
    pattern: /https?:\/\/echarts\.baidu\.com\/build\/dist\/echarts\.js/gi,
    to: "https://cdn.jsdelivr.net/npm/echarts@4.9.0/dist/echarts.min.js"
  },
  {
    pattern: /https?:\/\/echarts\.baidu\.com\/[^"'()\s]*/gi,
    to: "https://cdn.jsdelivr.net/npm/echarts@4.9.0/dist/echarts.min.js"
  }
];

const SHIM_TAG = '<script src="/template-shims/bmap-stub.js"></script>';
const PANEL_SELECT_TAG = '<script src="/template-shims/panel-select.js"></script>';

export function rewriteTemplateHtml(
  html: string,
  options?: {
    readonly editMode?: boolean;
    /** 已注入 data-bdv-module-id 的 HTML；若提供则跳过外部 annotate */
    readonly annotatedHtml?: string;
  }
): string {
  let out = options?.annotatedHtml ?? html;
  out = out.replace(META_REFRESH_RE, "");
  out = out.replace(BAIDU_SCRIPT_RE, SHIM_TAG);
  for (const rule of CDN_REWRITES) {
    out = out.replace(rule.pattern, rule.to);
  }
  out = out.replace(BAIDU_API_URL_RE, "/template-shims/bmap-stub.js");

  const needsShim =
    /BMap\b|api\.map\.baidu\.com|bmap|baidu\.com\/api/i.test(out) &&
    !out.includes("/template-shims/bmap-stub.js");
  if (needsShim) {
    out = injectHeadScript(out, SHIM_TAG);
  }

  if (options?.editMode === true && !out.includes("/template-shims/panel-select.js")) {
    out = injectHeadScript(out, PANEL_SELECT_TAG);
  }

  return out;
}

function injectHeadScript(html: string, tag: string): string {
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (match) => `${match}\n    ${tag}`);
  }
  return `${tag}\n${html}`;
}

export function rewriteTemplateScript(source: string): string {
  let out = source;
  for (const rule of CDN_REWRITES) {
    out = out.replace(rule.pattern, rule.to);
  }
  out = out.replace(BAIDU_API_URL_RE, "/template-shims/bmap-stub.js");
  return out;
}
