export type SourceMode = "screenshot" | "text" | "screenshot_and_text";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScreenComponent {
  id: string;
  name?: string;
  type: string;
  region_id?: string;
  rect: Rect;
  props?: Record<string, unknown>;
  data?: { source_id: string; mapping?: Record<string, string> };
}

export interface ScreenRegion {
  id: string;
  name?: string;
  type: string;
  rect: Rect;
  children?: string[];
}
