/** Placeholder mock series — not real business data. */
export function getMockSeries(_sourceId: string): Array<{ x: string; y: number }> {
  return [
    { x: "01", y: 12 },
    { x: "02", y: 18 },
    { x: "03", y: 15 },
    { x: "04", y: 22 },
    { x: "05", y: 19 },
    { x: "06", y: 24 }
  ];
}

export function getMockKpi(_sourceId: string): string {
  return "—";
}
