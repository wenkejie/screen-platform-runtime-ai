import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { parseScreenSchema } from "./screen-schema";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, "../fixtures");
const schemaPath = path.resolve(here, "../schema.json");

function loadJson(name: string): unknown {
  return JSON.parse(readFileSync(path.join(fixturesDir, name), "utf8")) as unknown;
}

describe("parseScreenSchema", () => {
  it("accepts valid-minimal fixture", () => {
    const result = parseScreenSchema(loadJson("valid-minimal.json"));
    expect(result.ok).toBe(true);
  });

  it("accepts valid-full fixture", () => {
    const result = parseScreenSchema(loadJson("valid-full.json"));
    expect(result.ok).toBe(true);
  });

  it("reports path for missing canvas", () => {
    const result = parseScreenSchema(loadJson("invalid-missing-canvas.json"));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.path.includes("canvas"))).toBe(true);
    }
  });

  it("rejects unknown region_id with path", () => {
    const base = loadJson("valid-minimal.json") as Record<string, unknown>;
    const components = (base.components as Array<Record<string, unknown>>).map((c) => ({
      ...c,
      region_id: "missing-region"
    }));
    const result = parseScreenSchema({ ...base, components });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.path.includes("region_id"))).toBe(true);
    }
  });
});

describe("JSON Schema 2020-12 fixture alignment", () => {
  it("valid fixtures pass ajv draft 2020-12", () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as object;
    const validate = ajv.compile(schema);
    expect(validate(loadJson("valid-minimal.json"))).toBe(true);
    expect(validate(loadJson("valid-full.json"))).toBe(true);
    expect(validate(loadJson("invalid-missing-canvas.json"))).toBe(false);
    expect(validate.errors?.some((e) => e.instancePath.includes("canvas") || e.params?.missingProperty === "canvas")).toBe(
      true
    );
  });
});
