# Migration 规范

Migration 用于保证 ScreenConfig、Widget、DataSource、Plugin 和 Theme 协议可以长期演进。任何破坏性配置变更都必须有迁移策略。

## 设计目标

- 配置升级可预测、可测试、可回放。
- Runtime 可以拒绝不兼容配置并输出诊断。
- AI 和人类开发者都能理解版本变化。
- 迁移逻辑集中管理，避免散落在业务代码中。

## 版本范围

需要迁移的对象：

- ScreenConfig `schemaVersion`。
- WidgetManifest `version`。
- DataSourceConfig `version`。
- PluginManifest `version`。
- ThemeConfig 版本。

## Migration 定义

建议结构：

```ts
export interface Migration<TInput = unknown, TOutput = unknown> {
  readonly id: string;
  readonly fromVersion: string;
  readonly toVersion: string;
  readonly description: string;
  readonly migrate: (input: TInput) => MigrationResult<TOutput>;
}
```

结果结构：

```ts
export interface MigrationResult<TOutput> {
  readonly success: boolean;
  readonly output?: TOutput;
  readonly diagnostics: readonly RuntimeDiagnostic[];
}
```

## 迁移流程

```text
parse config
  -> detect version
  -> find migration path
  -> run migrations in order
  -> validate migrated config
  -> return config or diagnostics
```

约束：

- 每一步迁移都必须可单独测试。
- 迁移不能吞掉未知字段，除非明确声明。
- 迁移失败不得进入 Runtime 渲染阶段。
- 迁移后必须再次 schema 校验。

## 兼容策略

变更类型：

- patch: 不需要迁移。
- minor: 新增可选字段，提供默认值。
- major: 破坏性变更，必须提供迁移。

破坏性变更包括：

- 字段删除。
- 字段语义变化。
- 字段类型变化。
- 枚举值删除或重命名。
- 默认行为变化。

## 默认值策略

新增字段必须说明默认值来源：

- schema default。
- migration 填充。
- Runtime fallback。

优先级建议：

1. migration 填充长期稳定默认值。
2. schema 提供静态默认值。
3. Runtime fallback 只用于降级，不能替代迁移。

## 诊断要求

迁移诊断必须包含：

- migration id。
- fromVersion。
- toVersion。
- 配置路径。
- 错误码。
- 可读消息。

常见错误码：

- `MIGRATION_PATH_NOT_FOUND`
- `MIGRATION_FAILED`
- `MIGRATION_OUTPUT_INVALID`
- `MIGRATION_VERSION_UNSUPPORTED`

## 测试要求

Migration 至少覆盖：

- 单步迁移成功。
- 多步迁移成功。
- 缺失迁移路径。
- 迁移输出校验失败。
- 默认值填充。
- 未知字段保留或删除策略。
