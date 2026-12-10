import { SCREEN_SCHEMA_VERSION, type ScreenConfig } from "@screen-platform/protocol";
import { detectDesignRegions, type DesignRaster, type DesignRegion } from "./design-layout";

export interface DesignTemplateResult {
  readonly config: ScreenConfig;
  readonly detected: boolean;
  readonly regionCount: number;
}

export function createTemplateFromDesign(raster: DesignRaster, assetId: string): DesignTemplateResult {
  if (raster.width < 1 || raster.height < 1 || raster.rgba.length < raster.width * raster.height * 4) {
    throw new Error("设计图无法读取");
  }

  const viewport = viewportFor(raster.width, raster.height);
  const regions = detectDesignRegions(raster);
  const placed = placeRegions(regions, raster.width, raster.height, viewport.width, viewport.height);
  const detected = placed.length >= 2;
  const blocks = detected ? placed : fallbackBlocks(viewport.width, viewport.height);
  const safeId = normalizeId(assetId);

  return {
    detected,
    regionCount: regions.length,
    config: {
      schemaVersion: SCREEN_SCHEMA_VERSION,
      id: safeId,
      name: assetId.trim().length > 0 ? assetId.trim() : "设计图模板",
      viewport: {
        width: viewport.width,
        height: viewport.height,
        scaleMode: "fit"
      },
      theme: {
        id: "default-dark",
        tokens: {
          "color.background": "#07111f",
          "color.text": "#e8f4ff",
          "color.accent": "#38bdf8",
          "color.panel": "#0d1b2e"
        }
      },
      dataSources: [
        {
          id: "kpi-metrics",
          type: "static",
          name: "核心指标",
          options: { data: kpiRows(metricCount(blocks)) }
        },
        {
          id: "region-bars",
          type: "static",
          name: "分类对比",
          options: {
            data: [
              { category: "分类一", value: 320 },
              { category: "分类二", value: 280 },
              { category: "分类三", value: 210 },
              { category: "分类四", value: 160 }
            ]
          }
        },
        {
          id: "detail-table",
          type: "static",
          name: "明细",
          options: {
            data: [
              { name: "项目一", value: 320, amount: 86000 },
              { name: "项目二", value: 280, amount: 74000 },
              { name: "项目三", value: 210, amount: 61000 },
              { name: "项目四", value: 160, amount: 39000 }
            ]
          }
        }
      ],
      widgets: widgetsFor(blocks),
      interactions: [],
      metadata: {
        createdBy: "screen-agent",
        description: detected ? "由设计图版面生成的模板" : "设计图区块不足，已使用默认版面模板",
        design: {
          assetId: assetId.trim().length > 0 ? assetId.trim() : safeId,
          width: raster.width,
          height: raster.height
        }
      }
    }
  };
}

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

interface PlacedBlock {
  readonly role: "title" | "kpi" | "chart" | "table";
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly segments: number;
}

function viewportFor(imageWidth: number, imageHeight: number): ViewportSize {
  const longSide = Math.max(imageWidth, imageHeight);
  const scale = 1920 / longSide;
  return {
    width: Math.max(1, Math.round(imageWidth * scale)),
    height: Math.max(1, Math.round(imageHeight * scale))
  };
}

function placeRegions(
  regions: readonly DesignRegion[],
  imageWidth: number,
  imageHeight: number,
  viewportWidth: number,
  viewportHeight: number
): PlacedBlock[] {
  const mapped = regions.map((region) => ({
    ...scaleRegion(region, imageWidth, imageHeight, viewportWidth, viewportHeight),
    segments: region.segments
  }));
  const title = mapped.find((region) =>
    region.y < viewportHeight * 0.22 &&
    region.height < viewportHeight * 0.18 &&
    region.width > viewportWidth * 0.4
  );
  const kpi = mapped.find((region) =>
    region !== title &&
    region.y < viewportHeight * 0.5 &&
    region.height < viewportHeight * 0.3 &&
    (region.segments >= 3 || region.width > viewportWidth * 0.55)
  );
  const content = mapped
    .filter((region) => region !== title && region !== kpi)
    .sort((left, right) => right.width * right.height - left.width * left.height);
  const chartSource = content.find((region) => region.width >= region.height) ?? content[0];
  const tableSource = content.find((region) => region !== chartSource);

  const blocks: PlacedBlock[] = [];
  if (title !== undefined) {
    blocks.push({ role: "title", ...title });
  }
  if (kpi !== undefined) {
    blocks.push({ role: "kpi", ...kpi });
  }
  if (chartSource !== undefined) {
    blocks.push({ role: "chart", ...chartSource });
  }
  if (tableSource !== undefined) {
    blocks.push({ role: "table", ...tableSource });
  }
  return blocks;
}

function scaleRegion(
  region: DesignRegion,
  imageWidth: number,
  imageHeight: number,
  viewportWidth: number,
  viewportHeight: number
): Pick<PlacedBlock, "x" | "y" | "width" | "height"> {
  const x = clamp(Math.round(region.x / imageWidth * viewportWidth), 0, viewportWidth - 1);
  const y = clamp(Math.round(region.y / imageHeight * viewportHeight), 0, viewportHeight - 1);
  const width = clamp(Math.round(region.width / imageWidth * viewportWidth), 1, viewportWidth - x);
  const height = clamp(Math.round(region.height / imageHeight * viewportHeight), 1, viewportHeight - y);
  return { x, y, width, height };
}

function fallbackBlocks(width: number, height: number): PlacedBlock[] {
  return [
    band("title", width, height, 0.02, 0.03, 0.96, 0.08, 1),
    band("kpi", width, height, 0.02, 0.13, 0.96, 0.16, 4),
    band("chart", width, height, 0.02, 0.32, 0.58, 0.64, 1),
    band("table", width, height, 0.62, 0.32, 0.36, 0.64, 1)
  ];
}

function band(
  role: PlacedBlock["role"],
  viewportWidth: number,
  viewportHeight: number,
  xRatio: number,
  yRatio: number,
  widthRatio: number,
  heightRatio: number,
  segments: number
): PlacedBlock {
  const x = clamp(Math.round(viewportWidth * xRatio), 0, viewportWidth - 1);
  const y = clamp(Math.round(viewportHeight * yRatio), 0, viewportHeight - 1);
  return {
    role,
    x,
    y,
    width: clamp(Math.round(viewportWidth * widthRatio), 1, viewportWidth - x),
    height: clamp(Math.round(viewportHeight * heightRatio), 1, viewportHeight - y),
    segments
  };
}

function widgetsFor(blocks: readonly PlacedBlock[]): ScreenConfig["widgets"] {
  const widgets: ScreenConfig["widgets"] = [];
  for (const block of blocks) {
    const layout = {
      x: block.x,
      y: block.y,
      width: block.width,
      height: block.height,
      zIndex: 1
    };
    if (block.role === "title") {
      widgets.push({
        id: "title",
        type: "builtin.text",
        name: "标题",
        layout,
        props: { content: "设计图模板", align: "left" }
      });
    } else if (block.role === "kpi") {
      widgets.push({
        id: "kpi-board",
        type: "metric.kpi",
        name: "核心指标",
        layout,
        props: { labelField: "label", valueField: "value", unitField: "unit" },
        dataSourceRef: "kpi-metrics"
      });
    } else if (block.role === "chart") {
      widgets.push({
        id: "region-chart",
        type: "chart.bar",
        name: "分类对比",
        layout,
        props: {
          title: "分类对比",
          chartType: "bar",
          dataset: { xField: "category", yField: "value" }
        },
        dataSourceRef: "region-bars"
      });
    } else {
      widgets.push({
        id: "detail-table",
        type: "table.basic",
        name: "明细",
        layout,
        props: {
          columns: [
            { field: "name", title: "名称" },
            { field: "value", title: "数值" },
            { field: "amount", title: "金额" }
          ]
        },
        dataSourceRef: "detail-table"
      });
    }
  }
  return widgets;
}

function metricCount(blocks: readonly PlacedBlock[]): number {
  const kpi = blocks.find((block) => block.role === "kpi");
  if (kpi === undefined) {
    return 4;
  }
  return clamp(kpi.segments >= 3 ? kpi.segments : 4, 3, 6);
}

function kpiRows(count: number): Array<{ label: string; value: number; unit: string }> {
  const labels = ["指标一", "指标二", "指标三", "指标四", "指标五", "指标六"];
  const values = [1280, 860, 640, 420, 260, 180];
  return labels.slice(0, count).map((label, index) => ({
    label,
    value: values[index] ?? 0,
    unit: "项"
  }));
}

function normalizeId(assetId: string): string {
  const normalized = assetId.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "");
  const sliced = normalized.slice(0, 48);
  return sliced.length > 0 ? sliced : "design-import";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
