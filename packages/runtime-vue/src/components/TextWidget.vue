<script setup lang="ts">
import { computed } from "vue";
import type { TextWidgetConfig } from "@screen-platform/protocol";

const props = defineProps<{
  widget: TextWidgetConfig;
}>();

const rootClass = computed(() => {
  const size = props.widget.props.size ?? "lg";
  const tone = props.widget.props.tone ?? "default";
  const chrome = props.widget.props.backgroundImage !== undefined;
  return [`size-${size}`, `tone-${tone}`, { chrome }];
});

const rootStyle = computed(() => {
  // flex 容器要用 justify-content 才能水平对齐；仅 text-align 无效
  const align = props.widget.props.align ?? "left";
  const style: Record<string, string> = {
    textAlign: align,
    justifyContent: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start"
  };
  const image = props.widget.props.backgroundImage;
  if (image !== undefined && image !== "") {
    // 仅空装饰底；有切图时隐藏文字，避免重影（runtime 基准）
    style.backgroundImage = `url(${image})`;
    style.backgroundSize = "100% 100%";
    style.backgroundRepeat = "no-repeat";
  }
  return style;
});

const visibleText = computed(() => {
  if (props.widget.props.backgroundImage !== undefined) {
    return "";
  }
  return props.widget.props.content;
});
</script>

<template>
  <div class="text-widget" :class="rootClass" :style="rootStyle">
    <span v-if="visibleText !== ''" class="text-label">{{ visibleText }}</span>
  </div>
</template>

<style scoped>
.text-widget {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  letter-spacing: 0.04em;
}

.text-label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.text-widget.chrome {
  color: transparent;
}

.size-sm {
  font-size: clamp(12px, 0.85vw, 16px);
  font-weight: 600;
}

.size-md {
  font-size: clamp(14px, 1.05vw, 20px);
  font-weight: 650;
}

.size-lg {
  font-size: clamp(22px, 1.7vw, 32px);
  font-weight: 800;
}

.size-xl {
  font-size: clamp(28px, 2.2vw, 42px);
  font-weight: 800;
}

.tone-default {
  color: #eaf6ff;
}

.tone-title {
  color: #ecfbff;
  letter-spacing: 0.08em;
  text-shadow:
    0 0 8px rgba(0, 225, 255, 0.68),
    0 0 14px rgba(0, 119, 255, 0.45);
}

.tone-section {
  color: #19d9ff;
  font-weight: 700;
  text-shadow: 0 0 9px rgba(0, 195, 255, 0.34);
}

.tone-muted {
  color: #94a3b8;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.chrome.tone-muted,
.chrome.tone-section,
.chrome.tone-title,
.chrome.tone-default {
  color: transparent;
  text-shadow: none;
}
</style>
