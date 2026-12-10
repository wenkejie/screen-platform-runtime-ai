import {
  parseScreenConfig,
  type ProtocolDiagnostic,
  type ScreenConfig
} from "@screen-platform/protocol";
import {
  createBuiltinDataSourceRegistry,
  createBuiltinWidgetRegistry,
  type DataSourceRegistry,
  type WidgetRegistry
} from "./registry";

export interface LoadScreenRegistries {
  readonly widgets?: WidgetRegistry;
  readonly dataSources?: DataSourceRegistry;
}

export type LoadScreenResult =
  | { readonly ok: true; readonly config: ScreenConfig }
  | { readonly ok: false; readonly diagnostics: readonly ProtocolDiagnostic[] };

export function loadScreenConfig(
  input: unknown,
  registries: LoadScreenRegistries = {}
): LoadScreenResult {
  const parsed = parseScreenConfig(input);
  if (!parsed.ok) {
    return parsed;
  }

  const widgets = registries.widgets ?? createBuiltinWidgetRegistry();
  const dataSources = registries.dataSources ?? createBuiltinDataSourceRegistry();
  const diagnostics = [
    ...duplicateIdDiagnostics(parsed.config.dataSources, "dataSources"),
    ...duplicateIdDiagnostics(parsed.config.widgets, "widgets"),
    ...dataSourceTypeDiagnostics(parsed.config, dataSources),
    ...widgetDiagnostics(parsed.config, widgets)
  ];

  if (diagnostics.length > 0) {
    return { ok: false, diagnostics };
  }

  return { ok: true, config: parsed.config };
}

function duplicateIdDiagnostics(
  items: readonly { readonly id: string }[],
  collection: "dataSources" | "widgets"
): ProtocolDiagnostic[] {
  const seen = new Map<string, number>();
  const diagnostics: ProtocolDiagnostic[] = [];

  items.forEach((item, index) => {
    const firstIndex = seen.get(item.id);
    if (firstIndex === undefined) {
      seen.set(item.id, index);
      return;
    }

    diagnostics.push({
      code: "DUPLICATE_ID",
      path: `${collection}[${String(index)}].id`,
      message: `标识 "${item.id}" 与 ${collection}[${String(firstIndex)}].id 重复`
    });
  });

  return diagnostics;
}

function dataSourceTypeDiagnostics(
  config: ScreenConfig,
  registry: DataSourceRegistry
): ProtocolDiagnostic[] {
  const diagnostics: ProtocolDiagnostic[] = [];

  config.dataSources.forEach((source, index) => {
    if (registry.resolve(source.type) !== undefined) {
      return;
    }

    diagnostics.push({
      code: "DATASOURCE_TYPE_UNKNOWN",
      path: `dataSources[${String(index)}].type`,
      message: `数据源类型 "${source.type}" 未注册`
    });
  });

  return diagnostics;
}

function widgetDiagnostics(config: ScreenConfig, registry: WidgetRegistry): ProtocolDiagnostic[] {
  const sourceIds = new Set(config.dataSources.map((source) => source.id));
  const diagnostics: ProtocolDiagnostic[] = [];

  config.widgets.forEach((widget, index) => {
    if (registry.resolve(widget.type) === undefined) {
      diagnostics.push({
        code: "WIDGET_TYPE_UNKNOWN",
        path: `widgets[${String(index)}].type`,
        message: `组件类型 "${widget.type}" 未注册`
      });
    }

    if (widget.type === "builtin.text") {
      return;
    }

    if (!sourceIds.has(widget.dataSourceRef)) {
      diagnostics.push({
        code: "DATASOURCE_REF_MISSING",
        path: `widgets[${String(index)}].dataSourceRef`,
        message: `数据源 "${widget.dataSourceRef}" 不存在`
      });
    }
  });

  return diagnostics;
}
