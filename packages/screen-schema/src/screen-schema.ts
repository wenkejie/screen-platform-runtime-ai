import { z } from "zod";

const RectSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive()
});

const ConfidenceSchema = z.object({
  type: z.number().min(0).max(1).optional(),
  position: z.number().min(0).max(1).optional(),
  style: z.number().min(0).max(1).optional()
}).passthrough();

export const SourceModeSchema = z.enum([
  "screenshot",
  "text",
  "screenshot_and_text"
]);

export const ScreenSchemaModel = z
  .object({
    schema_version: z.string().min(1),
    project: z.object({
      name: z.string().min(1),
      description: z.string().optional(),
      source_mode: SourceModeSchema
    }),
    canvas: z.object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      scale_mode: z.enum(["contain", "cover", "fill"]),
      background: z.string().optional()
    }),
    design: z.object({
      theme: z.string().min(1),
      colors: z.record(z.string()).refine((c) => Object.keys(c).length > 0, {
        message: "colors must not be empty"
      }),
      font_family: z.array(z.string()).optional(),
      grid_gap: z.number().optional()
    }),
    layout: z.object({
      type: z.string().min(1),
      header_height: z.number().optional(),
      regions: z.array(
        z.object({
          id: z.string().min(1),
          name: z.string().optional(),
          type: z.string().min(1),
          rect: RectSchema,
          style: z.record(z.unknown()).optional(),
          children: z.array(z.string()).optional()
        })
      )
    }),
    components: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().optional(),
        type: z.string().min(1),
        region_id: z.string().optional(),
        rect: RectSchema,
        props: z.record(z.unknown()).optional(),
        data: z
          .object({
            source_id: z.string().min(1),
            mapping: z.record(z.string()).optional()
          })
          .optional(),
        style: z.record(z.unknown()).optional(),
        recognition: z
          .object({
            confidence: ConfidenceSchema.optional(),
            uncertainties: z.array(z.string()).optional()
          })
          .optional(),
        generation: z.record(z.unknown()).optional()
      })
    ),
    assets: z
      .array(
        z.object({
          id: z.string().min(1),
          type: z.string().min(1),
          uri: z.string().min(1)
        })
      )
      .optional()
      .default([]),
    data_sources: z
      .array(
        z.object({
          id: z.string().min(1),
          type: z.string().min(1),
          description: z.string().optional(),
          fields: z.array(
            z.object({
              name: z.string().min(1),
              type: z.string().min(1)
            })
          )
        })
      )
      .optional()
      .default([]),
    generation: z.object({
      framework: z.string().min(1),
      build_tool: z.string().min(1),
      language: z.string().min(1),
      chart_library: z.string().optional(),
      priority: z.string().optional()
    }),
    constraints: z.record(z.unknown()).optional(),
    uncertainties: z.array(z.union([z.string(), z.record(z.unknown())])).default([]),
    confirmation: z
      .object({
        status: z.enum(["draft", "confirmed"]),
        at: z.string().optional()
      })
      .optional()
  })
  .superRefine((value, ctx) => {
    const regionIds = new Set(value.layout.regions.map((r) => r.id));
    if (regionIds.size !== value.layout.regions.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "layout.regions id must be unique",
        path: ["layout", "regions"]
      });
    }

    const componentIds = new Set(value.components.map((c) => c.id));
    if (componentIds.size !== value.components.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "components id must be unique",
        path: ["components"]
      });
    }

    const sourceIds = new Set((value.data_sources ?? []).map((d) => d.id));
    const { width, height } = value.canvas;

    for (const [index, component] of value.components.entries()) {
      if (component.region_id && !regionIds.has(component.region_id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `region_id '${component.region_id}' not found`,
          path: ["components", index, "region_id"]
        });
      }
      if (component.data && !sourceIds.has(component.data.source_id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `data.source_id '${component.data.source_id}' not found`,
          path: ["components", index, "data", "source_id"]
        });
      }
      const { x, y, width: w, height: h } = component.rect;
      if (x < 0 || y < 0 || x + w > width || y + h > height) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "component rect must be inside canvas",
          path: ["components", index, "rect"]
        });
      }
    }
  });

export type ScreenSchema = z.infer<typeof ScreenSchemaModel>;

export type ValidationIssue = {
  path: string;
  message: string;
};

export type ValidateResult =
  | { ok: true; data: ScreenSchema }
  | { ok: false; errors: ValidationIssue[] };

function issuePath(path: (string | number)[]): string {
  if (path.length === 0) {
    return "(root)";
  }
  return path.map(String).join(".");
}

export function parseScreenSchema(input: unknown): ValidateResult {
  const parsed = ScreenSchemaModel.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  return {
    ok: false,
    errors: parsed.error.issues.map((issue) => ({
      path: issuePath(issue.path),
      message: issue.message
    }))
  };
}
