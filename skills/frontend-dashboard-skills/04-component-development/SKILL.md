---
name: component-development
description: >-
  Decompose dashboard pages into reusable, typed frontend components or screen-platform
  Widgets with consistent props, styles and data boundaries. Use during 导入设计图
  implementation, page reconstruction, or component refactoring.
---

# Component Development Skill

## Role
Act as a senior frontend component architect for data-heavy dashboard applications.

## Component design
- Split by responsibility and visual region, not by arbitrary line count.
- Prefer components such as `DashboardHeader`, `MetricCard`, `PanelFrame`, `ChartPanel`, `DataTable` and `StatusBadge` when justified by repeated patterns.
- Keep page composition in the page-level view; keep reusable presentation logic in components.
- Keep data fetching/state outside purely presentational components where practical.
- Use explicit TypeScript props and emits. Avoid `any` unless documented and unavoidable.
- Define slots for genuine composition needs; do not create excessive configurable APIs.

## Suggested project structure
```text
src/
  assets/
  components/
    base/
    dashboard/
    charts/
  composables/
  layouts/
  pages/
  services/
  types/
  utils/
  styles/
docs/
```

Adapt this to the existing repository instead of forcing a migration.

## Design system
- Centralize colors, spacing, typography, radii and shadows as CSS variables.
- Use consistent panel headers, card padding and spacing.
- Keep decorative SVG/CSS separate from business content.
- Avoid duplicating near-identical styles across panels.
- Ensure component dimensions can be controlled by parent layout.

## Data and state
- Define interfaces for API and mock data.
- Separate formatting utilities from rendering.
- Handle loading, error, empty and stale-data states.
- Do not silently display mock data as live data.
- Do not couple components directly to a specific API response shape; map responses at the service boundary.

## Review checklist
- Is the component genuinely reusable?
- Are props typed and minimal?
- Are styles scoped or tokenized consistently?
- Does it resize without internal overflow?
- Are lifecycle listeners and observers cleaned up?
- Can it render empty and loading states?
