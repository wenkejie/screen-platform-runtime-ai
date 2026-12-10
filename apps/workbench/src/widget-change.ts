export type EditFeedbackStatus = "success" | "failure" | "info";

export interface WidgetEditFeedback {
  readonly content: string;
  readonly changePreview: string;
  readonly status: EditFeedbackStatus;
  readonly modelReply?: string;
}

export function describeWidgetChange(beforeWidget: unknown, afterWidget: unknown): string {
  if (beforeWidget === undefined || afterWidget === undefined) {
    return "未找到对应模块的变更。";
  }

  const beforeText = JSON.stringify(beforeWidget, null, 2);
  const afterText = JSON.stringify(afterWidget, null, 2);
  if (beforeText === afterText) {
    return "模块配置没有变化。";
  }

  const beforeType = readType(beforeWidget);
  const afterType = readType(afterWidget);
  const lines: string[] = [];
  if (beforeType !== undefined && afterType !== undefined && beforeType !== afterType) {
    lines.push(`类型：${beforeType} → ${afterType}`);
  }
  lines.push("改前：");
  lines.push(beforeText);
  lines.push("改后：");
  lines.push(afterText);
  return lines.join("\n");
}

/**
 * 组装 DeepSeek/本地编辑的完整反馈（成功与失败都带状态、说明、变更监视、原始回调）。
 */
export function formatWidgetEditFeedback(options: {
  readonly ok: boolean;
  readonly changed: boolean;
  readonly note: string;
  readonly sourceLabel: string;
  readonly beforeWidget: unknown;
  readonly afterWidget?: unknown;
  readonly modelReply?: string;
  readonly detail?: string;
  readonly editRoleLabel?: string;
}): WidgetEditFeedback {
  const status: EditFeedbackStatus = options.changed ? "success" : options.ok ? "info" : "failure";
  const resultLabel = options.changed ? "成功" : "失败";

  const lines = [
    `结果：${resultLabel}`,
    `来源：${options.sourceLabel}`,
    ...(options.editRoleLabel !== undefined && options.editRoleLabel !== ""
      ? [`编辑角色：${options.editRoleLabel}`]
      : []),
    `说明：${options.note}`
  ];
  if (options.detail !== undefined && options.detail.trim() !== "") {
    lines.push(`详情：${options.detail.trim()}`);
  }
  if (options.modelReply === undefined || options.modelReply.trim() === "") {
    lines.push("原始回调：无（未拿到 DeepSeek 返回，或本次未走模型）。");
  } else {
    lines.push("原始回调：已附带，可展开查看。");
  }

  let changePreview: string;
  if (options.changed) {
    changePreview = describeWidgetChange(options.beforeWidget, options.afterWidget);
  } else if (options.beforeWidget !== undefined) {
    const current = JSON.stringify(options.beforeWidget, null, 2);
    changePreview = [
      "未应用变更，当前模块配置如下：",
      current,
      ...(options.detail !== undefined && options.detail.trim() !== ""
        ? ["", "附加详情：", options.detail.trim()]
        : [])
    ].join("\n");
  } else {
    changePreview = options.detail?.trim() || "未应用变更，且未找到目标模块。";
  }

  return {
    content: lines.join("\n"),
    changePreview,
    status,
    ...(options.modelReply === undefined || options.modelReply.trim() === ""
      ? {}
      : { modelReply: options.modelReply })
  };
}

export function formatHtmlEditFeedback(options: {
  readonly changed: boolean;
  readonly note: string;
  readonly sourceLabel: string;
  readonly changePreview?: string;
  readonly modelReply?: string;
  readonly detail?: string;
}): WidgetEditFeedback {
  const status: EditFeedbackStatus = options.changed ? "success" : "failure";
  const lines = [
    `结果：${options.changed ? "成功" : "失败"}`,
    `来源：${options.sourceLabel}`,
    `说明：${options.note}`
  ];
  if (options.detail !== undefined && options.detail.trim() !== "") {
    lines.push(`详情：${options.detail.trim()}`);
  }
  if (options.modelReply === undefined || options.modelReply.trim() === "") {
    lines.push("原始回调：无（未拿到 DeepSeek 返回，或本次未走模型）。");
  } else {
    lines.push("原始回调：已附带，可展开查看。");
  }

  return {
    content: lines.join("\n"),
    changePreview: options.changePreview?.trim() || (options.changed ? "板块源码已更新。" : "板块源码未更新。"),
    status,
    ...(options.modelReply === undefined || options.modelReply.trim() === ""
      ? {}
      : { modelReply: options.modelReply })
  };
}

function readType(widget: unknown): string | undefined {
  if (typeof widget !== "object" || widget === null || !("type" in widget)) {
    return undefined;
  }
  const type = (widget as { type: unknown }).type;
  return typeof type === "string" ? type : undefined;
}
