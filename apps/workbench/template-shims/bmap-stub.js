/**
 * BigDataView 预览用百度地图降级垫片。
 * 原模版 AK 普遍失效，api.map.baidu.com 瓦片返回 ERR_EMPTY_RESPONSE。
 * 这里拦截地图脚本/瓦片请求，并提供最小 BMap API，避免白屏与控制台刷屏。
 */
(function () {
  "use strict";

  var TRANSPARENT_GIF =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  var BAIDU_HOST = /(?:api|api0|api1|api2|api3|api4)?\.?map\.baidu\.com|baidu\.com\/(?:api|customimage)/i;

  function isBaiduUrl(value) {
    return BAIDU_HOST.test(String(value || ""));
  }

  function noop() {
    return undefined;
  }

  function createStub(label) {
    function Stub() {
      return createProxy(this);
    }
    Stub.prototype = {};
    return createProxy(new Stub(), label);
  }

  function createProxy(target, label) {
    return new Proxy(target || {}, {
      get: function (obj, prop) {
        if (prop in obj) {
          return obj[prop];
        }
        if (prop === "then") {
          return undefined;
        }
        if (typeof prop === "symbol") {
          return undefined;
        }
        var value = function () {
          return createProxy({}, String(prop));
        };
        obj[prop] = value;
        return value;
      }
    });
  }

  function MapStub(containerId) {
    this.container =
      typeof containerId === "string" ? document.getElementById(containerId) : containerId;
    if (this.container && !this.container.__bdvMapStubbed) {
      this.container.__bdvMapStubbed = true;
      this.container.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;' +
        "min-height:120px;color:#7dd3fc;background:linear-gradient(180deg,#0b1b2e,#07111f);" +
        'border:1px dashed rgba(56,189,248,.35);font:14px/1.5 sans-serif;text-align:center;padding:12px;">' +
        "地图服务不可用（百度地图 AK/CDN 已失效），已降级为占位预览" +
        "</div>";
    }
  }

  MapStub.prototype.centerAndZoom = noop;
  MapStub.prototype.enableScrollWheelZoom = noop;
  MapStub.prototype.disableScrollWheelZoom = noop;
  MapStub.prototype.enableDragging = noop;
  MapStub.prototype.disableDragging = noop;
  MapStub.prototype.addControl = noop;
  MapStub.prototype.removeControl = noop;
  MapStub.prototype.addOverlay = noop;
  MapStub.prototype.removeOverlay = noop;
  MapStub.prototype.clearOverlays = noop;
  MapStub.prototype.setMapStyle = noop;
  MapStub.prototype.setMapStyleV2 = noop;
  MapStub.prototype.setMapType = noop;
  MapStub.prototype.addEventListener = noop;
  MapStub.prototype.removeEventListener = noop;
  MapStub.prototype.panTo = noop;
  MapStub.prototype.setZoom = noop;
  MapStub.prototype.getBounds = function () {
    return createStub("Bounds");
  };
  MapStub.prototype.getContainer = function () {
    return this.container;
  };

  function Point(lng, lat) {
    this.lng = lng;
    this.lat = lat;
  }
  function Size(width, height) {
    this.width = width;
    this.height = height;
  }
  function Icon() {}
  function Marker() {
    this.addEventListener = noop;
    this.setAnimation = noop;
    this.setLabel = noop;
  }
  function Label(content) {
    this.content = content;
    this.setStyle = noop;
  }
  function InfoWindow(content) {
    this.content = content;
    this.open = noop;
    this.close = noop;
  }
  function Control() {
    this.defaultAnchor = 0;
    this.defaultOffset = new Size(0, 0);
  }
  function ScaleControl() {}
  function NavigationControl() {}
  function MapTypeControl() {}
  function OverviewMapControl() {}
  function Polyline() {}
  function Polygon() {}
  function Circle() {}

  var BMap = {
    Map: MapStub,
    Point: Point,
    Size: Size,
    Icon: Icon,
    Marker: Marker,
    Label: Label,
    InfoWindow: InfoWindow,
    Control: Control,
    ScaleControl: ScaleControl,
    NavigationControl: NavigationControl,
    MapTypeControl: MapTypeControl,
    OverviewMapControl: OverviewMapControl,
    Polyline: Polyline,
    Polygon: Polygon,
    Circle: Circle,
    MapType: { NORMAL: "normal", SATELLITE: "satellite", HYBRID: "hybrid" },
    Animation: { BMAP_ANIMATION_BOUNCE: 1, BMAP_ANIMATION_DROP: 2 }
  };

  window.BMap = BMap;
  window.BMapLib = window.BMapLib || createStub("BMapLib");
  window.BMAP_STATUS_SUCCESS = 0;
  window.BMAP_ANCHOR_TOP_LEFT = 0;
  window.BMAP_ANCHOR_TOP_RIGHT = 1;
  window.BMAP_ANCHOR_BOTTOM_LEFT = 2;
  window.BMAP_ANCHOR_BOTTOM_RIGHT = 3;
  window.BMAP_NAVIGATION_CONTROL_LARGE = 0;
  window.BMAP_NAVIGATION_CONTROL_SMALL = 1;

  // 拦截后续动态插入的百度地图脚本
  var nativeCreateElement = document.createElement.bind(document);
  document.createElement = function (tagName) {
    var el = nativeCreateElement(tagName);
    if (String(tagName).toLowerCase() === "script") {
      var descriptor = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, "src");
      if (descriptor && descriptor.set) {
        Object.defineProperty(el, "src", {
          configurable: true,
          enumerable: true,
          get: function () {
            return descriptor.get.call(this);
          },
          set: function (value) {
            if (isBaiduUrl(value)) {
              descriptor.set.call(this, "/template-shims/bmap-stub.js");
              return;
            }
            descriptor.set.call(this, value);
          }
        });
      }
    }
    return el;
  };

  // 拦截图片瓦片，避免 api.map.baidu.com ERR_EMPTY_RESPONSE 刷屏
  var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  if (imgDesc && imgDesc.set) {
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      configurable: true,
      enumerable: true,
      get: function () {
        return imgDesc.get.call(this);
      },
      set: function (value) {
        imgDesc.set.call(this, isBaiduUrl(value) ? TRANSPARENT_GIF : value);
      }
    });
  }
  var setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (String(name).toLowerCase() === "src" && isBaiduUrl(value) && this instanceof HTMLImageElement) {
      return setAttribute.call(this, name, TRANSPARENT_GIF);
    }
    if (String(name).toLowerCase() === "src" && isBaiduUrl(value) && this instanceof HTMLScriptElement) {
      return setAttribute.call(this, name, "/template-shims/bmap-stub.js");
    }
    return setAttribute.call(this, name, value);
  };

  if (typeof window.fetch === "function") {
    var nativeFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : input && input.url;
      if (isBaiduUrl(url)) {
        return Promise.resolve(new Response("", { status: 204, statusText: "No Content" }));
      }
      return nativeFetch(input, init);
    };
  }

  var xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__bdvBlockBaidu = isBaiduUrl(url);
    return xhrOpen.apply(this, arguments);
  };
  var xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    if (this.__bdvBlockBaidu) {
      var self = this;
      setTimeout(function () {
        Object.defineProperty(self, "status", { value: 204 });
        Object.defineProperty(self, "readyState", { value: 4 });
        if (typeof self.onreadystatechange === "function") {
          self.onreadystatechange();
        }
      }, 0);
      return;
    }
    return xhrSend.apply(this, arguments);
  };
})();
