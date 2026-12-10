/**
 * 大屏全局缩放（可独立挂到 index.html）。
 * 应用内已通过 src/screenflex.ts + main.ts 自动启用，一般无需再引入本文件。
 *
 * 设计稿：1920 × 1080
 */
(function (win) {
  var DESIGN_WIDTH = 1920;
  var DESIGN_HEIGHT = 1080;
  var bodyStyle = document.createElement("style");
  bodyStyle.setAttribute("data-screenflex", "true");
  bodyStyle.innerHTML =
    "html{width:100%;height:100%;margin:0;overflow:hidden;background:#02091f;}" +
    "body{width:" +
    DESIGN_WIDTH +
    "px!important;height:" +
    DESIGN_HEIGHT +
    "px!important;margin:0!important;overflow:hidden!important;transform-origin:left top;}" +
    "#app{width:" +
    DESIGN_WIDTH +
    "px;height:" +
    DESIGN_HEIGHT +
    "px;margin:0;overflow:hidden;}";
  document.documentElement.firstElementChild.appendChild(bodyStyle);

  function refreshScale() {
    var docWidth = document.documentElement.clientWidth;
    var docHeight = document.documentElement.clientHeight;
    var widthRatio = docWidth / DESIGN_WIDTH;
    var heightRatio = docHeight / DESIGN_HEIGHT;
    document.body.style.transform =
      "scale(" + widthRatio + "," + heightRatio + ")";
    document.body.style.transformOrigin = "left top";

    setTimeout(function () {
      var lateWidth = document.documentElement.clientWidth;
      var lateHeight = document.documentElement.clientHeight;
      if (lateWidth === docWidth && lateHeight === docHeight) {
        return;
      }
      document.body.style.transform =
        "scale(" +
        lateWidth / DESIGN_WIDTH +
        "," +
        lateHeight / DESIGN_HEIGHT +
        ")";
      document.body.style.transformOrigin = "left top";
    }, 0);
  }

  refreshScale();

  win.addEventListener(
    "pageshow",
    function (e) {
      if (e.persisted) {
        refreshScale();
      }
    },
    false
  );
  win.addEventListener("resize", refreshScale, false);
})(window);
