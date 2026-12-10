/**
 * 表头展示文案：超过 10 字换行；超过 20 字截断并追加省略号。
 */
export function wrapTableHeaderLabel(
  label: string,
  wrapAt = 10,
  maxLength = 20
): string {
  const text = label.trim();
  const truncated =
    text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;

  if (truncated.length <= wrapAt) {
    return truncated;
  }

  const lines: string[] = [];

  for (let index = 0; index < truncated.length; index += wrapAt) {
    lines.push(truncated.slice(index, index + wrapAt));
  }

  return lines.join("\n");
}
