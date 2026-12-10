import { registerMap } from "echarts/core";
import chinaGeoJson from "./china.json";
import { FENGQIAO_MAP_SVG } from "./fengqiao-svg";

export const BUILTIN_MAP_IDS = ["china", "fengqiao"] as const;
export type BuiltinMapId = (typeof BUILTIN_MAP_IDS)[number];

let registered = false;

/**
 * 注册内置地图资源。可重复调用，仅首次生效。
 * - china: 省级 GeoJSON
 * - fengqiao: 枫桥镇 SVG 行政区（path id = 村/社区名）
 */
export function ensureBuiltinMapsRegistered(): void {
  if (registered) {
    return;
  }
  registerMap("china", chinaGeoJson as Parameters<typeof registerMap>[1]);
  registerMap("fengqiao", { svg: FENGQIAO_MAP_SVG });
  registered = true;
}

export function isBuiltinMapId(mapId: string): mapId is BuiltinMapId {
  return (BUILTIN_MAP_IDS as readonly string[]).includes(mapId);
}
