import { describe, expect, it } from "vitest";
import { buildMapChartOption } from "./index";

describe("buildMapChartOption", () => {
  it("builds a map series bound to datasource rows", () => {
    const result = buildMapChartOption(
      {
        chartType: "map",
        map: "fengqiao",
        dataset: { xField: "village", yField: "count" },
        roam: true
      },
      [
        { village: "乐山村", count: 4 },
        { village: "魏廉村", count: 1 }
      ],
      { "color.accent": "#43ceff" }
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.option.series[0]).toMatchObject({
      type: "map",
      map: "fengqiao",
      roam: true,
      data: [
        { name: "乐山村", value: 4 },
        { name: "魏廉村", value: 1 }
      ]
    });
    expect(result.option.visualMap.show).toBe(false);
    expect(result.option.visualMap.min).toBe(1);
    expect(result.option.visualMap.max).toBe(4);
  });
});
