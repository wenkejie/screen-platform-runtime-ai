# Implementation Notes — 030 全国图书零售监测数据

## Assumptions

- Reference PNG 1024×497 is a downscaled capture; canvas uses **1920×1080** `fit`.
- All business numbers are **mock** unless copied from readable labels (KPI 3749 等).
- Expanded bestseller cover / ISBN card is **not** reconstructed (table rows only).
- Map yellow scatter points approximated by province heat values.
- Decorative background only: `/screen-assets/030/bg.png`（无标题数字）.

## Files

- `docs/screenshot-spec.md` — analysis
- `docs/references/030-book-retail-monitor.png` — import reference
- `mock/templates/030-book-retail-monitor.json` — ScreenConfig template
- `mock/screens/030-book-retail-monitor.json` — screen snapshot
- `apps/workbench/public/screen-assets/030/bg.png` — empty decorative bg

## Widget map

| Region | Widget |
| --- | --- |
| Brand / titles | `builtin.text` |
| KPI strip | `metric.kpi` |
| China map | `chart.map` / `china` |
| Rankings | `table.basic` ×2 |
| Category pies | `chart.pie` ×2 |
| Region sales | `chart.bar` + horizontal axis override |
| Market trend | `chart.bar` + `seriesField` + line series |

## Run

```bash
pnpm --filter @screen-platform/workbench exec vite --host 127.0.0.1 --port 5174
```

Workbench → 选择模版「全国图书零售监测数据」。

## Engine fix (this import)

- `packages/chart-engine`: nested axis `data` in `advancedOptions` is kept; `preserveChartData` skips restoring category `xAxis.data` when axis type is `value` (horizontal bars).

## Remaining gaps

- HUD cut-corner panel frames / scanner ornaments
- Map circular tooltip card (Gansu) as custom overlay
- Book cover expansion UI
- Province hotspot scatter layer
