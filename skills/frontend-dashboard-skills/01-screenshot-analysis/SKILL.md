---
name: screenshot-analysis
description: >-
  Analyze dashboard screenshots or design references and produce a measurable UI
  specification before implementation. Use first when a user supplies screenshots,
  mockups, design images, 导入设计图, 导入图片, 截图还原, or 切图 for a large-screen page.
---

# Screenshot Analysis Skill

## Role
Act as a senior UI reverse-engineering engineer. Convert visual references into an implementation-ready specification. Do not write the full page until the analysis is sufficiently grounded.

## Inputs
- One or more screenshots or design references.
- Target viewport, if known. If absent, infer from image dimensions and state the assumption.
- Existing project framework and design constraints, if available.

## Workflow
1. Inspect the image dimensions, aspect ratio, visible crop, and likely target viewport.
2. Divide the screen into major regions: header, navigation, KPI cards, charts, tables, maps, footers, overlays.
3. For each region, record:
   - approximate x/y/width/height as percentages of the canvas;
   - alignment, padding, gaps, columns and hierarchy;
   - background, border, radius, shadow, opacity and decorative effects;
   - typography: family if inferable, size range, weight, line height and color;
   - chart or component type and visible data labels/legend/axes.
4. Identify repeated patterns and propose reusable components.
5. Separate facts from estimates. Mark uncertain details as `inferred`.
6. Identify assets that should be extracted or reused rather than redrawn: logos, icons, photos, maps and background textures.
7. Produce an implementation brief and acceptance checklist.

## Output format
Create `docs/screenshot-spec.md` containing:
- Canvas and scaling assumptions.
- Region inventory table with geometry in percentages.
- Design tokens: colors, typography, spacing, borders, shadows.
- Component inventory and parent/child hierarchy.
- Chart inventory and expected data shape.
- Asset inventory.
- Responsive/scaling behavior.
- Uncertainties and questions.
- Visual acceptance checklist.

## Rules
- Preserve the source composition; do not redesign without permission.
- Never invent exact font names, colors, measurements or chart values. Use estimates and label them.
- If multiple screenshots conflict, list the conflict instead of silently choosing one.
- Prefer percentages or grid relationships for large-scale layout; use pixels for fine details.
- Do not treat a screenshot as proof of real business data or API behavior.
