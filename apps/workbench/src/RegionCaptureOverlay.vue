<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { normalizeDragRect, type CanvasRect } from "./region-capture";

const props = defineProps<{
  active: boolean;
}>();

const emit = defineEmits<{
  cancel: [];
  complete: [rect: CanvasRect];
}>();

const host = ref<HTMLElement | null>(null);
const dragging = ref(false);
const startX = ref(0);
const startY = ref(0);
const currentX = ref(0);
const currentY = ref(0);

const selection = computed(() => {
  if (!dragging.value) {
    return null;
  }
  return normalizeDragRect(startX.value, startY.value, currentX.value, currentY.value);
});

const selectionStyle = computed(() => {
  const rect = selection.value;
  if (rect === null) {
    return undefined;
  }
  return {
    left: `${String(rect.x)}px`,
    top: `${String(rect.y)}px`,
    width: `${String(rect.width)}px`,
    height: `${String(rect.height)}px`
  };
});

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
});

function localPoint(event: PointerEvent): { x: number; y: number } {
  const el = host.value;
  if (el === null) {
    return { x: event.clientX, y: event.clientY };
  }
  const box = el.getBoundingClientRect();
  return {
    x: clamp(event.clientX - box.left, 0, box.width),
    y: clamp(event.clientY - box.top, 0, box.height)
  };
}

function onPointerDown(event: PointerEvent): void {
  if (!props.active || event.button !== 0) {
    return;
  }
  event.preventDefault();
  const point = localPoint(event);
  dragging.value = true;
  startX.value = point.x;
  startY.value = point.y;
  currentX.value = point.x;
  currentY.value = point.y;
  host.value?.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (!dragging.value) {
    return;
  }
  const point = localPoint(event);
  currentX.value = point.x;
  currentY.value = point.y;
}

function onPointerUp(event: PointerEvent): void {
  if (!dragging.value) {
    return;
  }
  dragging.value = false;
  try {
    host.value?.releasePointerCapture(event.pointerId);
  } catch {
    // ignore
  }
  const point = localPoint(event);
  const rect = normalizeDragRect(startX.value, startY.value, point.x, point.y);
  if (rect.width < 8 || rect.height < 8) {
    return;
  }
  emit("complete", rect);
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.active) {
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    dragging.value = false;
    emit("cancel");
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
</script>

<template>
  <div
    v-if="active"
    ref="host"
    class="region-overlay"
    role="presentation"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="dragging = false"
  >
    <div class="banner">
      拖拽框选需要改动的区域 · Esc 取消
    </div>
    <div v-if="selectionStyle" class="selection" :style="selectionStyle" />
  </div>
</template>

<style scoped>
.region-overlay {
  position: absolute;
  inset: 0;
  z-index: 30;
  cursor: crosshair;
  background: rgba(2, 8, 18, 0.18);
  touch-action: none;
  user-select: none;
}

.banner {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(7, 17, 31, 0.92);
  color: #e0f2fe;
  font-size: 12px;
  pointer-events: none;
  white-space: nowrap;
}

.selection {
  position: absolute;
  z-index: 1;
  border: 2px solid #38bdf8;
  background: rgba(56, 189, 248, 0.14);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.35);
  pointer-events: none;
}
</style>
