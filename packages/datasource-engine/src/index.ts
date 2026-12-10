import type { ScreenConfig } from "@screen-platform/protocol";

export interface StaticDataSourceDriver {
  readonly type: "static";
  resolve(options: { readonly data: unknown }): unknown;
}

export const staticDataSourceDriver: StaticDataSourceDriver = {
  type: "static",
  resolve(options) {
    return options.data;
  }
};

export function resolveStaticScreenData(
  config: ScreenConfig
): Readonly<Record<string, unknown>> {
  const resolved: Record<string, unknown> = {};

  for (const source of config.dataSources) {
    resolved[source.id] = staticDataSourceDriver.resolve(source.options);
  }

  return resolved;
}
