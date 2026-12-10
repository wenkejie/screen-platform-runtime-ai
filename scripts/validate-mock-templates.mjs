#!/usr/bin/env node
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { z } = await import("zod");

const SCREEN_SCHEMA_VERSION = "1.0.0";
const idSchema = z.string().min(1);
const positiveSize = z.number().positive();
const coordinate = z.number().finite();
const layoutSchema = z.object({
  x: coordinate,
  y: coordinate,
  width: positiveSize,
  height: positiveSize,
  zIndex: z.number().int()
}).strict();

const chartDatasetSchema = z.object({
  xField: z.string().min(1),
  yField: z.string().min(1),
  seriesField: z.string().min(1).optional()
}).strict();

function chartSchema(type, chartType) {
  return z.object({
    id: idSchema,
    type: z.literal(type),
    name: z.string().min(1).optional(),
    layout: layoutSchema,
    props: z.object({
      title: z.string().min(1).optional(),
      chartType: z.literal(chartType),
      dataset: chartDatasetSchema,
      palette: z.object({
        token: z.string().min(1).optional(),
        colors: z.array(z.string().min(1)).min(1).optional()
      }).strict().optional(),
      advancedOptions: z.record(z.unknown()).optional()
    }).strict(),
    dataSourceRef: idSchema
  }).strict();
}

const screenSchema = z.object({
  schemaVersion: z.literal(SCREEN_SCHEMA_VERSION),
  id: idSchema,
  name: z.string().min(1),
  viewport: z.object({
    width: positiveSize,
    height: positiveSize,
    scaleMode: z.enum(["fit", "fill", "stretch", "none"]),
    background: z.object({
      color: z.string().min(1).optional(),
      image: z.string().min(1).optional()
    }).strict().optional()
  }).strict(),
  theme: z.object({
    id: idSchema,
    tokens: z.record(z.string()).optional()
  }).strict(),
  dataSources: z.array(z.object({
    id: idSchema,
    type: z.literal("static"),
    name: z.string().min(1).optional(),
    options: z.object({ data: z.union([z.array(z.any()), z.record(z.any())]) }).strict()
  }).strict()),
  widgets: z.array(z.discriminatedUnion("type", [
    z.object({
      id: idSchema,
      type: z.literal("builtin.text"),
      name: z.string().min(1).optional(),
      layout: layoutSchema,
      props: z.object({
        content: z.string().min(1),
        align: z.enum(["left", "center", "right"]).optional(),
        size: z.enum(["sm", "md", "lg", "xl"]).optional(),
        tone: z.enum(["default", "title", "section", "muted"]).optional(),
        backgroundImage: z.string().min(1).optional()
      }).strict()
    }).strict(),
    z.object({
      id: idSchema,
      type: z.literal("metric.kpi"),
      name: z.string().min(1).optional(),
      layout: layoutSchema,
      props: z.object({
        labelField: z.string().min(1),
        valueField: z.string().min(1),
        unitField: z.string().min(1).optional(),
        variant: z.enum(["default", "hero", "icons"]).optional()
      }).strict(),
      dataSourceRef: idSchema
    }).strict(),
    chartSchema("chart.bar", "bar"),
    chartSchema("chart.line", "line"),
    chartSchema("chart.pie", "pie"),
    z.object({
      id: idSchema,
      type: z.literal("chart.map"),
      name: z.string().min(1).optional(),
      layout: layoutSchema,
      props: z.object({
        title: z.string().min(1).optional(),
        chartType: z.literal("map"),
        map: z.string().min(1),
        dataset: chartDatasetSchema,
        roam: z.boolean().optional(),
        palette: z.object({
          token: z.string().min(1).optional(),
          colors: z.array(z.string().min(1)).min(1).optional()
        }).strict().optional(),
        advancedOptions: z.record(z.unknown()).optional()
      }).strict(),
      dataSourceRef: idSchema
    }).strict(),
    z.object({
      id: idSchema,
      type: z.literal("table.basic"),
      name: z.string().min(1).optional(),
      layout: layoutSchema,
      props: z.object({
        columns: z.array(z.object({
          field: z.string().min(1),
          title: z.string().min(1)
        }).strict()).min(1)
      }).strict(),
      dataSourceRef: idSchema
    }).strict()
  ])).min(1),
  interactions: z.array(z.never()),
  metadata: z.object({
    createdAt: z.string().min(1).optional(),
    updatedAt: z.string().min(1).optional(),
    createdBy: z.string().min(1).optional(),
    description: z.string().optional(),
    tags: z.array(z.string().min(1)).optional(),
    design: z.object({
      assetId: z.string().min(1),
      width: positiveSize,
      height: positiveSize
    }).strict().optional()
  }).strict().optional().default({})
}).strict();

const dir = path.join(root, "mock/templates");
const index = JSON.parse(readFileSync(path.join(dir, "index.json"), "utf8"));
let failed = 0;
let htmlCount = 0;
let screenCount = 0;

for (const item of index.items ?? []) {
  if (item.format === "html") {
    htmlCount += 1;
    const htmlRoot = path.join(dir, "html", item.id);
    if (!existsSync(htmlRoot)) {
      failed += 1;
      console.error(item.id, "missing html package");
      continue;
    }
    const entry = item.entry ?? "index.html";
    const entryPath = path.join(realpathSync(htmlRoot), entry);
    if (!existsSync(entryPath) || !lstatSync(entryPath).isFile()) {
      failed += 1;
      console.error(item.id, "missing entry", entry);
    }
    continue;
  }

  screenCount += 1;
  const file = path.join(dir, item.path ?? `${item.id}.json`);
  if (!existsSync(file)) {
    failed += 1;
    console.error(item.id, "missing screen json");
    continue;
  }
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const result = screenSchema.safeParse(raw);
  if (!result.success) {
    failed += 1;
    console.error(item.id, result.error.issues.slice(0, 3));
  }
}

console.log(`validated index=${String((index.items ?? []).length)} html=${String(htmlCount)} screen=${String(screenCount)} failed=${String(failed)}`);
process.exit(failed === 0 ? 0 : 1);
