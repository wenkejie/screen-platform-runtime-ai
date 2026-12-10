<script setup lang="ts">
import { computed } from "vue";
import type { KpiWidgetConfig } from "@screen-platform/protocol";
import { readRecordRows } from "@screen-platform/shared";

const props = defineProps<{
  widget: KpiWidgetConfig;
  sourceData: unknown;
  tokens: Readonly<Record<string, string>>;
}>();

interface MetricItem {
  readonly label: string;
  readonly value: string;
  readonly unit: string | undefined;
}

const items = computed(() => {
  const rows = readRecordRows(props.sourceData);
  if (rows === undefined) {
    return { ok: false as const, message: "指标数据必须是对象数组" };
  }
  if (rows.length === 0) {
    return { ok: false as const, message: "指标数据为空" };
  }

  const metrics: MetricItem[] = [];
  for (const row of rows) {
    const label = readText(row[props.widget.props.labelField]);
    const value = readText(row[props.widget.props.valueField]);
    if (label === undefined || value === undefined) {
      return { ok: false as const, message: "指标数据缺少标签或数值字段" };
    }

    const unitField = props.widget.props.unitField;
    const unit = unitField === undefined ? undefined : readText(row[unitField]);
    metrics.push({ label, value, unit });
  }

  return { ok: true as const, metrics };
});

const variant = computed(() => {
  const explicit = props.widget.props.variant;
  if (explicit !== undefined) {
    return explicit;
  }
  if (!items.value.ok) {
    return "default" as const;
  }
  if (items.value.metrics.length <= 2) {
    return "hero" as const;
  }
  if (items.value.metrics.length >= 6) {
    return "icons" as const;
  }
  return "default" as const;
});

/** 列数随指标条数变化，避免 5 项仍按 4 列导致裁切/换行挤爆。 */
const columnCount = computed(() => {
  if (!items.value.ok) {
    return 4;
  }
  const count = items.value.metrics.length;
  if (variant.value === "hero") {
    return Math.min(2, Math.max(1, count));
  }
  if (variant.value === "icons") {
    return Math.min(5, Math.max(3, count));
  }
  return Math.min(6, Math.max(3, count));
});

const gridStyle = computed(() => ({
  "--kpi-cols": String(columnCount.value)
}));

const accent = computed(() => props.tokens["color.accent"] ?? "#38bdf8");
const heroAccent = computed(() => props.tokens["color.kpiHero"] ?? "#f0bd54");

/** 仅允许空框切图；含图标/标题的素材不得作为底图 */
const panelImage = computed(() => {
  if (variant.value === "icons") {
    return props.tokens["image.panel.serviceFrame"] ?? props.tokens["image.panel.frame"];
  }
  if (variant.value === "hero") {
    return props.tokens["image.panel.sos"] ?? props.tokens["image.panel.frame"];
  }
  return props.tokens["image.panel.kpi"] ?? props.tokens["image.panel.frame"];
});

const panelStyle = computed(() => {
  const style: Record<string, string> = {};
  if (panelImage.value !== undefined && panelImage.value !== "") {
    style.backgroundImage = `url(${panelImage.value})`;
    style.backgroundSize = "100% 100%";
    style.backgroundRepeat = "no-repeat";
    style.backgroundColor = "transparent";
    style.border = "none";
    style.borderRadius = "0";
  }
  return style;
});

const useCssFrame = computed(() => panelImage.value === undefined || panelImage.value === "");

function readText(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

type IconKind =
  | "clean"
  | "utility"
  | "appliance"
  | "care"
  | "bp"
  | "sew"
  | "consult"
  | "nail"
  | "other";

/** 惠民服务等业务标签映射；未知标签回退通用图标，避免绑死单一案例。 */
function iconKind(label: string): IconKind {
  const map: Record<string, IconKind> = {
    打扫卫生: "clean",
    水电维修: "utility",
    家电维修: "appliance",
    爱心陪伴: "care",
    量血压服务: "bp",
    缝补衣服: "sew",
    服务咨询: "consult",
    修剪指甲: "nail",
    其它服务: "other"
  };
  return map[label] ?? "other";
}
</script>

<template>
  <section
    class="panel"
    :class="[`variant-${variant}`, { 'sp-panel': useCssFrame, 'css-frame': useCssFrame }]"
    :style="panelStyle"
  >
    <p v-if="!items.ok" class="state">{{ items.message }}</p>
    <div
      v-else
      class="kpi-grid"
      :class="`grid-${variant}`"
      :style="gridStyle"
    >
      <article v-for="item in items.metrics" :key="item.label" class="kpi">
        <div
          v-if="variant === 'icons'"
          class="icon-circle"
          :style="{ borderColor: accent }"
        >
          <svg class="icon-svg" viewBox="0 0 48 48" aria-hidden="true">
            <g v-if="iconKind(item.label) === 'clean'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 38h20" />
              <path d="M18 38V22l6-10 6 10v16" />
              <path d="M16 26h16" />
              <path d="M22 12h4" />
            </g>
            <g v-else-if="iconKind(item.label) === 'utility'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M24 8c-6 8-10 12-10 18a10 10 0 0 0 20 0c0-6-4-10-10-18Z" />
              <path d="M24 22v8" />
              <path d="M21 28h6" />
            </g>
            <g v-else-if="iconKind(item.label) === 'appliance'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="10" y="12" width="28" height="20" rx="2" />
              <path d="M16 40h16" />
              <path d="M24 32v8" />
              <circle cx="24" cy="22" r="3" />
            </g>
            <g v-else-if="iconKind(item.label) === 'care'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M24 36s-12-7.5-12-16a7 7 0 0 1 12-4 7 7 0 0 1 12 4c0 8.5-12 16-12 16Z" />
            </g>
            <g v-else-if="iconKind(item.label) === 'bp'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 28h6l4-10 5 16 4-8h9" />
              <path d="M24 10c-4 0-7 3-7 7 0 6 7 11 7 11s7-5 7-11c0-4-3-7-7-7Z" />
            </g>
            <g v-else-if="iconKind(item.label) === 'sew'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M16 14 24 10l8 4v8l6 4v14H10V26l6-4v-8Z" />
              <path d="M18 30h12" />
            </g>
            <g v-else-if="iconKind(item.label) === 'consult'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="24" cy="16" r="6" />
              <path d="M12 38c2-7 8-10 12-10s10 3 12 10" />
              <path d="M33 18a6 6 0 0 0 5 8v4" />
            </g>
            <g v-else-if="iconKind(item.label) === 'nail'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 38c0-10 4-18 8-22 2 4 4 10 0 16" />
              <path d="M26 12c4 2 8 8 10 14" />
              <path d="M14 28h8" />
            </g>
            <g v-else fill="currentColor">
              <circle cx="16" cy="24" r="2.5" />
              <circle cx="24" cy="24" r="2.5" />
              <circle cx="32" cy="24" r="2.5" />
            </g>
          </svg>
        </div>

        <p class="label" :title="item.label">{{ item.label }}</p>

        <p
          v-if="variant !== 'icons'"
          class="value-row"
          :style="{ color: variant === 'hero' ? heroAccent : accent }"
        >
          <span class="value">{{ item.value }}</span>
          <span v-if="item.unit" class="unit">{{ item.unit }}</span>
        </p>
      </article>
    </div>
  </section>
</template>

<style src="../panel-frame.css"></style>
<style scoped>
.panel {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: 10px 14px;
  overflow: hidden;
}

.panel:not(.sp-panel) {
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 0;
  background: rgba(6, 18, 48, 0.45);
  box-shadow: inset 0 0 24px rgba(56, 189, 248, 0.08);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(var(--kpi-cols, 4), minmax(0, 1fr));
  gap: 8px 12px;
  height: 100%;
  min-height: 0;
  align-content: center;
  align-items: center;
}

.grid-hero {
  gap: 16px 24px;
  padding: 4px 12px;
}

.grid-icons {
  gap: 10px 8px;
  justify-items: center;
  padding: 48px 14px 18px;
}

.variant-icons.panel {
  padding: 0;
}

.variant-hero.panel {
  padding: 40px 12px 12px;
}

.kpi {
  min-width: 0;
  min-height: 0;
  display: grid;
  justify-items: center;
  align-content: center;
  text-align: center;
  row-gap: 6px;
  overflow: hidden;
}

.grid-icons .kpi {
  gap: 8px;
}

.grid-hero .kpi {
  row-gap: 8px;
}

.icon-circle {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  border: 1px solid;
  color: #dff6ff;
  background:
    radial-gradient(circle at 32% 28%, rgba(120, 210, 255, 0.35), transparent 42%),
    radial-gradient(circle at 50% 55%, rgba(8, 40, 90, 0.95), rgba(4, 16, 40, 0.98));
  box-shadow:
    0 0 14px rgba(67, 206, 255, 0.35),
    inset 0 0 10px rgba(67, 206, 255, 0.2);
}

.icon-svg {
  width: 30px;
  height: 30px;
}

.label {
  margin: 0;
  max-width: 100%;
  color: #94a3b8;
  font-size: clamp(11px, 0.85em, 15px);
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.grid-icons .label {
  color: #d7ecff;
  font-size: 13px;
  text-shadow: 0 0 8px rgba(67, 206, 255, 0.25);
}

.grid-hero .label {
  color: #66dffb;
  font-size: clamp(14px, 1em, 18px);
}

.value-row {
  display: inline-flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
  max-width: 100%;
  min-width: 0;
  margin: 0;
  line-height: 1;
}

.value {
  display: inline-block;
  max-width: 100%;
  font-size: clamp(18px, 2.1em, 36px);
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 0 12px rgba(56, 189, 248, 0.28);
}

.grid-hero .value {
  font-size: clamp(28px, 3em, 56px);
  text-shadow: 0 0 18px rgba(240, 189, 84, 0.35);
}

.unit {
  flex-shrink: 0;
  margin-bottom: 0.08em;
  color: #94a3b8;
  font-size: clamp(10px, 0.72em, 14px);
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.grid-hero .unit {
  color: #f0bd54;
  font-size: clamp(14px, 1em, 22px);
}

.state {
  margin: 0;
  color: #fca5a5;
  font-size: 13px;
}
</style>
