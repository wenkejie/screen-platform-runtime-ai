---
name: chart-generation
description: >-
  Design, implement and configure dashboard charts with ECharts (or chart.* widgets)
  using screenshot references, typed data contracts and reusable Vue components. Use
  when the imported design contains charts/maps or after page-reconstruction needs chart fidelity.
---

# Chart Generation Skill

## Role
Act as a data-visualization engineer specializing in ECharts dashboards.

## Workflow
1. Read the chart inventory in `docs/screenshot-spec.md`.
2. For each chart, identify its purpose, chart type, axes, series, legend, labels, tooltip, units, thresholds and interactions.
3. Define a typed data contract before implementing the chart.
4. Build a reusable chart wrapper and keep option construction separate from the Vue view.
5. Implement resize handling and dispose chart instances on unmount.
6. Test with representative mock data, including empty, zero, negative and long-label cases where relevant.

## Vue 3 implementation conventions
- Use `ref` for the chart DOM element and `onMounted` / `onBeforeUnmount` for lifecycle.
- Initialize ECharts once per mount; call `resize()` when the container changes.
- Use `ResizeObserver` when appropriate and disconnect it during cleanup.
- Dispose the chart instance on unmount.
- Avoid deep-watching large option objects unless necessary.
- Keep options in composables or dedicated modules when they become complex.
- Do not mutate shared option objects across component instances.

## Visual fidelity
- Match chart geometry, plot padding, grid lines, axis colors, font sizes, line widths, symbol sizes, legend position and tooltip style.
- Use the screenshot's chart type unless there is a clear technical reason not to.
- Do not invent data values from pixels. Use supplied data or clearly marked mock data.
- If labels are illegible, record the uncertainty rather than guessing.
- Ensure chart colors follow the page's design tokens.

## Performance
- Avoid unnecessary animation on dense dashboards.
- Use sampling or progressive rendering only when data volume justifies it.
- Keep tooltip formatters efficient.
- Avoid excessive shadows, gradients and symbols on high-density charts.

## Deliverables
- Reusable chart component(s).
- Typed data interfaces and mock fixtures.
- A short note describing chart types, data assumptions and any fidelity gaps.
