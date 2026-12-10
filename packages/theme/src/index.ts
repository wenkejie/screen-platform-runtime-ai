export const DEFAULT_CHART_COLORS = ["#38bdf8", "#10b981", "#8b5cf6", "#f59e0b"] as const;

export function resolveChartColors(
  palette:
    | {
        readonly token?: string | undefined;
        readonly colors?: readonly string[] | undefined;
      }
    | undefined,
  tokens: Readonly<Record<string, string>>
): readonly string[] {
  if (palette?.colors !== undefined && palette.colors.length > 0) {
    return palette.colors;
  }

  if (palette?.token !== undefined) {
    const tokenColor = tokens[palette.token];
    if (tokenColor !== undefined && tokenColor.length > 0) {
      return [tokenColor];
    }
  }

  return DEFAULT_CHART_COLORS;
}
