import { z } from "zod";
export {
  annotateHtmlWithModules,
  discoverHtmlModules,
  MODULES_SCHEMA_VERSION,
  normalizeModulesDocument
} from "./html-modules-discover";
export type { DiscoveredModule, ModulesDocument, ModuleRole, ModuleStatus } from "./html-modules-discover";

import { MODULES_SCHEMA_VERSION } from "./html-modules-discover";

const moduleRoleSchema = z.enum(["panel", "chart", "map", "table", "kpi", "text"]);
const moduleStatusSchema = z.enum(["draft", "confirmed"]);

export const templateModuleSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    selector: z.string().min(1),
    role: moduleRoleSchema.default("panel"),
    status: moduleStatusSchema.default("draft"),
    fingerprint: z.string().min(1).optional()
  })
  .strict();

export const templateModulesDocumentSchema = z
  .object({
    schemaVersion: z.literal(MODULES_SCHEMA_VERSION),
    templateId: z.string(),
    status: z.enum(["draft", "confirmed", "empty"]),
    generatedAt: z.string().min(1),
    updatedAt: z.string().min(1).optional(),
    modules: z.array(templateModuleSchema)
  })
  .strict();

export type TemplateModule = z.infer<typeof templateModuleSchema>;
export type TemplateModulesDocument = z.infer<typeof templateModulesDocumentSchema>;

export function parseTemplateModulesDocument(input: unknown):
  | { readonly ok: true; readonly value: TemplateModulesDocument }
  | { readonly ok: false; readonly error: string } {
  const parsed = templateModulesDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "modules.json 校验失败" };
  }
  return { ok: true, value: parsed.data };
}

export function emptyModulesDocument(templateId: string): TemplateModulesDocument {
  return {
    schemaVersion: MODULES_SCHEMA_VERSION,
    templateId,
    status: "empty",
    generatedAt: new Date().toISOString(),
    modules: []
  };
}

export function upsertModule(
  doc: TemplateModulesDocument,
  module: TemplateModule
): TemplateModulesDocument {
  const modules = [...doc.modules];
  const index = modules.findIndex((item) => item.id === module.id || item.selector === module.selector);
  if (index >= 0) {
    modules[index] = module;
  } else {
    modules.push(module);
  }
  const status =
    modules.length === 0
      ? "empty"
      : modules.every((item) => item.status === "confirmed")
        ? "confirmed"
        : "draft";
  return {
    ...doc,
    status,
    updatedAt: new Date().toISOString(),
    modules
  };
}

export function confirmAllModules(doc: TemplateModulesDocument): TemplateModulesDocument {
  const modules = doc.modules.map((item) => ({ ...item, status: "confirmed" as const }));
  return {
    ...doc,
    status: modules.length === 0 ? "empty" : "confirmed",
    updatedAt: new Date().toISOString(),
    modules
  };
}
