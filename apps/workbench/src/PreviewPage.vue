<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import type { ScreenConfig } from "@screen-platform/protocol";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { ScreenView } from "@screen-platform/runtime-vue";
import { createSampleOperationsScreen } from "@screen-platform/screen-agent";
import {
  readHtmlPreview,
  readPreviewConfig,
  readPreviewTransfer,
  subscribePreviewChanges,
  type HtmlPreviewState
} from "./preview-store";

const route = useRoute();
const config = ref<ScreenConfig | null>(null);
const htmlPreview = ref<HtmlPreviewState | null>(null);
const previewRevision = ref(0);
const htmlPreviewRevision = ref(0);
const message = ref("");
let unsubscribe: (() => void) | null = null;
/** 首次用 URL transfer 引导正确大屏；之后跟共享 store 同步工作台变更 */
let bootstrappedFromTransfer = false;

function showConfig(input: unknown): void {
  const result = loadScreenConfig(input);
  if (result.ok) {
    htmlPreview.value = null;
    config.value = null;
    previewRevision.value += 1;
    config.value = result.config;
    message.value = "";
    return;
  }

  config.value = null;
  message.value = result.diagnostics
    .map((item) => `${item.code} ${item.path} ${item.message}`)
    .join("\n");
}

function showHtml(state: HtmlPreviewState): void {
  config.value = null;
  htmlPreviewRevision.value += 1;
  htmlPreview.value = {
    ...state,
    previewUrl: toViewPreviewUrl(state.previewUrl)
  };
  message.value = "";
}

function toViewPreviewUrl(url: string): string {
  const [pathPart = "", query = ""] = url.split("?");
  const params = new URLSearchParams(query);
  params.delete("edit");
  const q = params.toString();
  return q === "" ? pathPart : `${pathPart}?${q}`;
}

function loadFromTransfer(transferId: string): boolean {
  const transfer = readPreviewTransfer(transferId);
  if (transfer === undefined) {
    return false;
  }
  if (transfer.type === "html") {
    showHtml(transfer.state);
    return true;
  }
  showConfig(transfer.config);
  return true;
}

function loadPreview(): void {
  if (!bootstrappedFromTransfer) {
    const transferId = typeof route.query.transfer === "string" ? route.query.transfer : "";
    if (transferId !== "" && loadFromTransfer(transferId)) {
      bootstrappedFromTransfer = true;
      return;
    }
  }

  const htmlStored = readHtmlPreview();
  if (htmlStored !== undefined) {
    showHtml(htmlStored);
    return;
  }
  const stored = readPreviewConfig();
  if (stored === undefined) {
    showConfig(createSampleOperationsScreen());
    return;
  }
  showConfig(stored);
}

watch(
  () => route.query.transfer,
  () => {
    bootstrappedFromTransfer = false;
    loadPreview();
  }
);

watch([config, htmlPreview], ([screen, html]) => {
  if (html !== null) {
    document.title = html.name;
    return;
  }
  document.title = screen === null ? "大屏预览" : screen.name;
}, { immediate: true });

onMounted(() => {
  loadPreview();
  unsubscribe = subscribePreviewChanges(loadPreview);
});

onBeforeUnmount(() => {
  unsubscribe?.();
  unsubscribe = null;
  document.title = "大屏 Agent 工作台";
});
</script>

<template>
  <div class="preview-page">
    <iframe
      v-if="htmlPreview"
      :key="`html-${htmlPreviewRevision}-${htmlPreview.id}-${htmlPreview.previewUrl}`"
      class="html-frame"
      :src="htmlPreview.previewUrl"
      :title="htmlPreview.name"
    />
    <ScreenView
      v-else-if="config"
      :key="`preview-${previewRevision}-${config.id}`"
      :config="config"
    />
    <p v-else class="blocked">{{ message }}</p>
  </div>
</template>

<style scoped>
.preview-page {
  width: 100%;
  height: 100%;
  background: #050b16;
}

.html-frame {
  width: 100%;
  height: 100%;
  border: 0;
}

.blocked {
  margin: 0;
  padding: 32px;
  color: #fca5a5;
  white-space: pre-wrap;
}
</style>
