import { describe, expect, it } from "vitest";
import { buildBarChartOption, buildChartOption } from "./index";

describe("buildBarChartOption", () => {
  it("builds one bar series from category and value fields", () => {
    const result = buildBarChartOption(
      {
        chartType: "bar",
        dataset: { xField: "category", yField: "value" }
      },
      [
        { category: "华东", value: 320 },
        { category: "华南", value: 280 }
      ],
      {}
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.option.xAxis.data).toEqual(["华东", "华南"]);
    expect(result.option.series[0]?.data).toEqual([320, 280]);
  });

  it("rejects a row that is missing the mapped field", () => {
    const result = buildBarChartOption(
      {
        chartType: "bar",
        dataset: { xField: "category", yField: "value" }
      },
      [{ category: "华东" }],
      {}
    );

    expect(result).toEqual({ ok: false, message: "第 1 行缺少 category 或 value" });
  });

  it("allows nested axis category data for horizontal bars", () => {
    const result = buildBarChartOption(
      {
        chartType: "bar",
        dataset: { xField: "region", yField: "amount" },
        advancedOptions: {
          xAxis: { type: "value", data: [] },
          yAxis: {
            type: "category",
            inverse: true,
            data: ["浙江", "云南"]
          }
        }
      },
      [
        { region: "浙江", amount: 420 },
        { region: "云南", amount: 380 }
      ],
      {}
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const option = result.option as unknown as {
      xAxis: { type?: string; data?: unknown };
      yAxis: { type?: string; data?: unknown };
      series: Array<{ data: number[] }>;
    };
    expect(option.xAxis.type).toBe("value");
    expect(option.yAxis.type).toBe("category");
    expect(option.yAxis.data).toEqual(["浙江", "云南"]);
    expect(option.series[0]?.data).toEqual([420, 380]);
  });
});

describe("buildChartOption horizontal bars", () => {
  it("keeps yAxis category data through preserveChartData path", () => {
    const result = buildChartOption(
      {
        chartType: "bar",
        dataset: { xField: "region", yField: "amount" },
        advancedOptions: {
          xAxis: { type: "value", data: [] },
          yAxis: {
            type: "category",
            inverse: true,
            data: ["浙江", "云南"]
          }
        }
      },
      [
        { region: "浙江", amount: 420 },
        { region: "云南", amount: 380 }
      ],
      {}
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const option = result.option as {
      xAxis?: { type?: string; data?: unknown };
      yAxis?: { type?: string; data?: unknown };
    };
    expect(option.yAxis?.type).toBe("category");
    expect(option.yAxis?.data).toEqual(["浙江", "云南"]);
    expect(option.xAxis?.type).toBe("value");
  });
});

describe("buildChartOption", () => {
  const rows = [
    { category: "华东", value: 320 },
    { category: "华南", value: 280 }
  ];

  it("builds a smooth line series", () => {
    const result = buildChartOption(
      { chartType: "line", dataset: { xField: "category", yField: "value" } },
      rows,
      {}
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.option.series[0]?.type).toBe("line");
    expect("xAxis" in result.option).toBe(true);
  });

  it("builds a pie series without cartesian axes", () => {
    const result = buildChartOption(
      { chartType: "pie", dataset: { xField: "category", yField: "value" } },
      rows,
      {}
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.option.series[0]?.type).toBe("pie");
    expect("xAxis" in result.option).toBe(false);
  });

  it("merges advancedOptions while keeping datasource series data", () => {
    const result = buildChartOption(
      {
        chartType: "bar",
        dataset: { xField: "category", yField: "value" },
        advancedOptions: {
          legend: { show: true },
          series: [{ itemStyle: { borderRadius: [12, 12, 0, 0] }, data: [1, 2] }],
          dataset: { source: [["hack"]] }
        }
      },
      rows,
      {}
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.option).toMatchObject({
      legend: { show: true },
      series: [{ data: [320, 280], itemStyle: { borderRadius: [12, 12, 0, 0] } }]
    });
    expect("dataset" in result.option).toBe(false);
  });
});
