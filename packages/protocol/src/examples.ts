import type { ScreenConfig } from "./screen-config";
import { SCREEN_SCHEMA_VERSION } from "./screen-config";

export function createMinimalTextScreen(): ScreenConfig {
  return {
    schemaVersion: SCREEN_SCHEMA_VERSION,
    id: "minimal-text",
    name: "最小文本屏",
    viewport: {
      width: 1920,
      height: 1080,
      scaleMode: "fit"
    },
    theme: {
      id: "default-dark"
    },
    dataSources: [
      {
        id: "placeholder",
        type: "static",
        options: {
          data: []
        }
      }
    ],
    widgets: [
      {
        id: "title",
        type: "builtin.text",
        layout: {
          x: 0,
          y: 0,
          width: 1920,
          height: 80,
          zIndex: 1
        },
        props: {
          content: "最小可运行配置",
          align: "center"
        }
      }
    ],
    interactions: [],
    metadata: {}
  };
}
