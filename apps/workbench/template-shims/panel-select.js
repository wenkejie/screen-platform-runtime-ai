/**
 * HTML 模版预览：按「模块」点选（如 .box > .tit + .boxnav），向父页面回传。
 * 仅在 ?edit=1 时由托管层注入。
 */
(function () {
  "use strict";

  if (window.__bdvPanelSelectInstalled) {
    return;
  }
  window.__bdvPanelSelectInstalled = true;

  var STYLE_ID = "bdv-panel-select-style";
  var HOVER_ATTR = "data-bdv-hover";
  var SELECTED_ATTR = "data-bdv-selected";
  var PANEL_ATTR = "data-bdv-panel";

  /** BigDataView 等模版的标准模块根：.box 内含标题/内容区 */
  var MODULE_ROOT_RE = /\b(box|panel|card|module|widget|block)\b/i;
  var MODULE_TITLE_RE = /\b(tit|title|hd|header|caption)\b/i;
  var MODULE_BODY_RE = /\b(boxnav|body|content|con|chart|main|wrap)\b/i;
  var INNER_ONLY_RE = /\b(boxnav|tit|title|chart|echart|canvas|map)\b/i;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent =
      "[" +
      HOVER_ATTR +
      "]{outline:2px dashed rgba(56,189,248,.95)!important;outline-offset:2px;cursor:pointer!important;}" +
      "[" +
      SELECTED_ATTR +
      "]{outline:3px solid #38bdf8!important;outline-offset:2px;box-shadow:0 0 0 2px rgba(56,189,248,.25) inset;}";
    document.documentElement.appendChild(style);
  }

  function classText(el) {
    if (!el) {
      return "";
    }
    return typeof el.className === "string" ? el.className : String(el.className || "");
  }

  function isIgnored(el) {
    if (!el || el.nodeType !== 1) {
      return true;
    }
    var tag = el.tagName.toLowerCase();
    if (tag === "html" || tag === "body" || tag === "script" || tag === "style" || tag === "link" || tag === "meta") {
      return true;
    }
    if (el.id === STYLE_ID) {
      return true;
    }
    return false;
  }

  function area(el) {
    var rect = el.getBoundingClientRect();
    return Math.max(0, rect.width) * Math.max(0, rect.height);
  }

  function hasChildMatching(el, re) {
    if (!el || !el.children) {
      return false;
    }
    for (var i = 0; i < el.children.length; i += 1) {
      if (re.test(classText(el.children[i]))) {
        return true;
      }
    }
    return false;
  }

  /**
   * 标准模块：.box（或同类根）+ 子级 .tit/.boxnav（允许只有其一）。
   */
  function isCanonicalModule(el) {
    if (!el || el.nodeType !== 1 || isIgnored(el)) {
      return false;
    }
    var cls = classText(el);
    if (!MODULE_ROOT_RE.test(cls)) {
      return false;
    }
    // 内容区本身不是模块根
    if (INNER_ONLY_RE.test(cls) && !/\bbox\b/i.test(cls)) {
      return false;
    }
    var hasTitle = hasChildMatching(el, MODULE_TITLE_RE);
    var hasBody = hasChildMatching(el, MODULE_BODY_RE);
    if (hasTitle || hasBody) {
      return true;
    }
    // 少数 .box 只有文本/列表，仍当作模块根
    return /\bbox\b/i.test(cls) && el.children && el.children.length >= 1;
  }

  function findCanonicalModule(start) {
    var current = start;
    var depth = 0;
    while (current && depth < 14) {
      if (isCanonicalModule(current)) {
        return current;
      }
      current = current.parentElement;
      depth += 1;
    }
    return null;
  }

  function scoreFallback(el) {
    var rect = el.getBoundingClientRect();
    if (rect.width < 80 || rect.height < 48) {
      return -1;
    }
    var a = area(el);
    var viewport = Math.max(1, window.innerWidth * window.innerHeight);
    if (a < 4000 || a > viewport * 0.92) {
      return -1;
    }
    var cls = classText(el);
    // 不要把图表容器当独立板块
    if (INNER_ONLY_RE.test(cls) && !MODULE_ROOT_RE.test(cls)) {
      return -1;
    }
    var bonus = 0;
    if (MODULE_ROOT_RE.test(cls)) {
      bonus += 20000;
    }
    if (hasChildMatching(el, MODULE_TITLE_RE)) {
      bonus += 15000;
    }
    if (hasChildMatching(el, MODULE_BODY_RE)) {
      bonus += 12000;
    }
    if (el.id) {
      bonus += 4000;
    }
    if (el.children && el.children.length >= 1) {
      bonus += 2000;
    }
    return a + bonus;
  }

  function findRegisteredModule(start) {
    var current = start;
    var depth = 0;
    while (current && depth < 16) {
      if (current.getAttribute && current.getAttribute("data-bdv-module-id")) {
        return current;
      }
      current = current.parentElement;
      depth += 1;
    }
    return null;
  }

  function pickPanel(start) {
    var registered = findRegisteredModule(start);
    if (registered) {
      return registered;
    }
    var canonical = findCanonicalModule(start);
    if (canonical) {
      return canonical;
    }
    var current = start;
    var best = null;
    var bestScore = -1;
    var depth = 0;
    while (current && depth < 12) {
      if (!isIgnored(current)) {
        var score = scoreFallback(current);
        if (score > bestScore) {
          best = current;
          bestScore = score;
        }
      }
      current = current.parentElement;
      depth += 1;
    }
    return best;
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(value);
    }
    return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function cssPath(el) {
    if (!el || el.nodeType !== 1) {
      return "";
    }
    if (el.id) {
      return "#" + cssEscape(el.id);
    }
    var parts = [];
    var node = el;
    var guard = 0;
    while (node && node.nodeType === 1 && guard < 6 && node !== document.body) {
      var tag = node.tagName.toLowerCase();
      var part = tag;
      var className = classText(node)
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2);
      if (className.length > 0) {
        part +=
          "." +
          className
            .map(function (item) {
              return cssEscape(item);
            })
            .join(".");
      }
      var parent = node.parentElement;
      if (parent) {
        var same = Array.prototype.filter.call(parent.children, function (child) {
          return child.tagName === node.tagName;
        });
        if (same.length > 1) {
          part += ":nth-of-type(" + (Array.prototype.indexOf.call(same, node) + 1) + ")";
        }
      }
      parts.unshift(part);
      node = parent;
      guard += 1;
    }
    return parts.join(" > ");
  }

  function markPanels() {
    var registered = document.body ? document.body.querySelectorAll("[data-bdv-module-id]") : [];
    if (registered.length > 0) {
      Array.prototype.forEach.call(registered, function (el, index) {
        if (!el.getAttribute(PANEL_ATTR)) {
          el.setAttribute(PANEL_ATTR, el.getAttribute("data-bdv-module-id") || "p" + String(index));
        }
      });
      return;
    }
    var nodes = document.body ? document.body.querySelectorAll("div,section,article,aside") : [];
    var index = 0;
    Array.prototype.forEach.call(nodes, function (el) {
      if (!isCanonicalModule(el) && scoreFallback(el) < 18000) {
        return;
      }
      if (findCanonicalModule(el.parentElement) && !isCanonicalModule(el)) {
        return;
      }
      if (!el.getAttribute(PANEL_ATTR)) {
        el.setAttribute(PANEL_ATTR, "p" + String(index));
        index += 1;
      }
    });
  }

  function stripRuntimeAttrs(html) {
    return html
      .replace(/\s+data-bdv-(?:hover|selected|panel)="[^"]*"/g, "")
      .replace(/\s+_echarts_instance_="[^"]*"/g, "");
  }

  function moduleTitleText(el) {
    var children = el.children || [];
    for (var i = 0; i < children.length; i += 1) {
      if (MODULE_TITLE_RE.test(classText(children[i]))) {
        return (children[i].innerText || "").replace(/\s+/g, " ").trim().slice(0, 40);
      }
    }
    return "";
  }

  var hovered = null;
  var selected = null;

  function clearHover() {
    if (hovered) {
      hovered.removeAttribute(HOVER_ATTR);
      hovered = null;
    }
  }

  function setSelected(el) {
    if (selected) {
      selected.removeAttribute(SELECTED_ATTR);
    }
    selected = el;
    if (selected) {
      selected.setAttribute(SELECTED_ATTR, "1");
    }
  }

  function postSelect(el) {
    var className = classText(el);
    var title = moduleTitleText(el);
    var text = title || (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80);
    var moduleId = el.getAttribute("data-bdv-module-id") || "";
    var payload = {
      type: "bdv-panel-select",
      panel: {
        panelId: el.getAttribute(PANEL_ATTR) || moduleId || "",
        moduleId: moduleId,
        tagName: el.tagName.toLowerCase(),
        id: el.id || "",
        className: className,
        selector: moduleId ? '[data-bdv-module-id="' + moduleId + '"]' : cssPath(el),
        textPreview: text,
        outerHTML: stripRuntimeAttrs(el.outerHTML).slice(0, 200000)
      }
    };
    try {
      window.parent.postMessage(payload, "*");
    } catch (_error) {
      // ignore
    }
  }

  function onMove(event) {
    var panel = pickPanel(event.target);
    if (!panel || panel === hovered) {
      return;
    }
    clearHover();
    hovered = panel;
    hovered.setAttribute(HOVER_ATTR, "1");
  }

  function onClick(event) {
    var panel = pickPanel(event.target);
    if (!panel) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    clearHover();
    setSelected(panel);
    postSelect(panel);
  }

  function boot() {
    ensureStyle();
    markPanels();
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    window.parent.postMessage({ type: "bdv-panel-ready" }, "*");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
