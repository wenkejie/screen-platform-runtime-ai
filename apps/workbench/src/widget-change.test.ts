import { describe, expect, it } from "vitest";
import { formatHtmlEditFeedback, formatWidgetEditFeedback } from "./widget-change";

describe("formatWidgetEditFeedback", () => {
  it("includes status, note, change preview and model reply on success", () => {
    const feedback = formatWidgetEditFeedback({
      ok: true,
      changed: true,
      note: "已加高指标卡",
      sourceLabel: "DeepSeek",
      beforeWidget: { id: "kpi", type: "metric.kpi", layout: { height: 100 } },
      afterWidget: { id: "kpi", type: "metric.kpi", layout: { height: 140 } },
      modelReply: '{"action":"update_widget"}',
      detail: "模型补丁：height 140",
      editRoleLabel: "指标卡调整（kpi）"
    });

    expect(feedback.status).toBe("success");
    expect(feedback.content).toContain("结果：成功");
    expect(feedback.content).toContain("编辑角色：指标卡调整（kpi）");
    expect(feedback.content).toContain("说明：已加高指标卡");
    expect(feedback.content).toContain("原始回调：已附带");
    expect(feedback.changePreview).toContain("改前：");
    expect(feedback.changePreview).toContain("改后：");
    expect(feedback.modelReply).toContain("update_widget");
  });

  it("keeps full diagnostics on failure without change", () => {
    const feedback = formatWidgetEditFeedback({
      ok: false,
      changed: false,
      note: "模型给出的修改与当前配置相同",
      sourceLabel: "DeepSeek",
      beforeWidget: { id: "title", type: "builtin.text", props: { align: "center" } },
      modelReply: '{"patch":{"props":{"align":"center"}}}',
      detail: "模型补丁与当前配置等价"
    });

    expect(feedback.status).toBe("failure");
    expect(feedback.content).toContain("结果：失败");
    expect(feedback.changePreview).toContain("未应用变更");
    expect(feedback.changePreview).toContain("align");
    expect(feedback.modelReply).toBeDefined();
  });
});

describe("formatHtmlEditFeedback", () => {
  it("reports failure with raw reply", () => {
    const feedback = formatHtmlEditFeedback({
      changed: false,
      note: "未得到可用改写",
      sourceLabel: "DeepSeek",
      modelReply: "<div>same</div>",
      detail: "与原文相同"
    });

    expect(feedback.status).toBe("failure");
    expect(feedback.content).toContain("结果：失败");
    expect(feedback.modelReply).toContain("same");
  });
});
