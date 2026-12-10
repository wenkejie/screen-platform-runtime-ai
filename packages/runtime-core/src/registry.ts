export interface WidgetDefinition {
  readonly type: string;
  readonly name: string;
  readonly requiresDataSource: boolean;
}

export class WidgetRegistry {
  private readonly widgets = new Map<string, WidgetDefinition>();

  register(definition: WidgetDefinition): void {
    this.widgets.set(definition.type, definition);
  }

  resolve(type: string): WidgetDefinition | undefined {
    return this.widgets.get(type);
  }

  list(): readonly WidgetDefinition[] {
    return [...this.widgets.values()];
  }
}

export function createBuiltinWidgetRegistry(): WidgetRegistry {
  const registry = new WidgetRegistry();
  registry.register({ type: "builtin.text", name: "文本", requiresDataSource: false });
  registry.register({ type: "metric.kpi", name: "指标", requiresDataSource: true });
  registry.register({ type: "chart.bar", name: "柱状图", requiresDataSource: true });
  registry.register({ type: "chart.line", name: "折线图", requiresDataSource: true });
  registry.register({ type: "chart.pie", name: "饼图", requiresDataSource: true });
  registry.register({ type: "chart.map", name: "地图", requiresDataSource: true });
  registry.register({ type: "table.basic", name: "表格", requiresDataSource: true });
  return registry;
}

export interface DataSourceDefinition {
  readonly type: string;
  readonly name: string;
}

export class DataSourceRegistry {
  private readonly sources = new Map<string, DataSourceDefinition>();

  register(definition: DataSourceDefinition): void {
    this.sources.set(definition.type, definition);
  }

  resolve(type: string): DataSourceDefinition | undefined {
    return this.sources.get(type);
  }

  list(): readonly DataSourceDefinition[] {
    return [...this.sources.values()];
  }
}

export function createBuiltinDataSourceRegistry(): DataSourceRegistry {
  const registry = new DataSourceRegistry();
  registry.register({ type: "static", name: "静态数据" });
  return registry;
}
