# ScreenAgent 本地 Cursor 开发总方案

**版本：** V1.0\
**文档用途：** 作为 Cursor
本地开发的项目总规范、技术设计、实施路线和分阶段执行任务。\
**项目定位：**
通过截图和自然语言需求，自动生成可运行、可维护、可独立交付的 Vue 3
大屏项目。

------------------------------------------------------------------------

## 0. 项目决策摘要

### 0.1 已确定的产品决策

  项目             决策
  ---------------- ----------------------------------------------------
  产品名称         ScreenAgent
  产品形态         本地优先的 AI 大屏生成工作台
  输入方式         截图、文字、截图 + 文字
  首要能力         截图还原优先，同时支持文字生成
  输出方式         AI 直接生成完整项目源码
  生成项目技术栈   Vue 3 + Vite + TypeScript + ECharts
  工作台前端       Vue 3 + Vite + TypeScript
  后端             Python + FastAPI
  Agent 编排       LangGraph（可先用明确的服务/节点接口实现，再接入）
  数据库           PostgreSQL
  缓存/任务辅助    Redis
  浏览器自动化     Playwright
  视觉验收         截图对比 + 结构化检查 + 视觉模型辅助
  开发工具         本地 Cursor
  执行模式         分阶段开发、每阶段人工审核
  运行方式         本地开发优先；Runner 后续隔离运行

### 0.2 产品目标

用户上传一张大屏截图，或输入一段页面需求，ScreenAgent 能够：

1.  理解输入内容并识别页面结构。
2.  生成并校验统一的 Screen Schema。
3.  规划页面布局、组件、主题和数据模型。
4.  生成完整 Vue 3 项目源码，而不是只返回代码片段。
5.  安装依赖、构建并启动生成项目。
6.  使用 Playwright 在固定视口截图。
7.  将实际截图与参考图进行比较并形成缺陷报告。
8.  在受控范围内自动修改源码并重新验收。
9.  导出不依赖 ScreenAgent 服务、可以独立运行的项目。

### 0.3 第一版非目标

第一版不做以下内容，避免范围失控：

-   不做自动交易或其他无关业务。
-   不做通用低代码拖拽平台。
-   不要求所有 Agent 独立部署。
-   不要求第一版支持任意前端框架。
-   不允许模型直接在宿主机执行任意 Shell 命令。
-   不把模拟数据伪装成真实业务数据。
-   不以单一"视觉相似度分数"代替人工验收。

------------------------------------------------------------------------

# 1. 产品流程与系统架构

## 1.1 核心工作流

``` mermaid
flowchart TD
    A[用户输入截图和/或文字] --> B[创建项目与生成任务]
    B --> C[输入预处理与资源存储]
    C --> D[Vision 分析截图]
    C --> E[Text Requirement 解析文字]
    D --> F[合并需求与设计信息]
    E --> F
    F --> G[生成 Screen Schema]
    G --> H[Schema 校验与人工确认]
    H --> I[Layout / Design 规划]
    I --> J[Coding Agent 生成完整项目]
    J --> K[安装依赖与静态检查]
    K --> L[启动 Preview Runner]
    L --> M[Playwright 截图与运行检查]
    M --> N[QA 生成缺陷报告]
    N --> O{是否达到验收标准}
    O -->|是| P[保存版本并导出]
    O -->|否| Q{修复次数是否小于上限}
    Q -->|是| R[Repair Agent 最小化修改]
    R --> K
    Q -->|否| S[提交人工审核]
```

## 1.2 逻辑模块

  ----------------------------------------------------------------------------------------
  模块                    职责                                     第一版实现方式
  ----------------------- ---------------------------------------- -----------------------
  Web Workbench           项目、输入、对话、预览、日志、文件管理   Vue 3 页面

  API Gateway             统一 API、鉴权、参数校验                 FastAPI

  Project Service         项目、版本、文件管理                     普通服务

  Asset Service           截图上传、图片元数据和存储               普通服务

  Model Router            统一调用视觉/文本/代码模型               Provider Adapter

  Vision Agent            截图区域、组件、样式识别                 Agent 节点

  Requirement Agent       解析文字需求                             Agent 节点

  Design Agent            提取设计 Token                           Agent 节点

  Layout Agent            页面布局与坐标规划                       Agent 节点

  Schema Validator        Schema 结构与业务约束校验                Pydantic + JSON Schema

  Coding Agent            生成完整项目源码                         Agent 节点 + 文件工具

  Data Agent              Mock 数据、类型和接口定义                Agent 节点

  QA Agent                构建、运行、截图、视觉验收               Agent 节点

  Repair Agent            根据缺陷报告修改源码                     Agent 节点

  Runner                  安装依赖、构建、启动预览、执行浏览器     独立受控进程/容器

  Export Service          项目打包和交付报告                       普通服务
  ----------------------------------------------------------------------------------------

**架构原则：** 第一版采用模块化单体 + LangGraph
工作流，不要过早拆成大量微服务。Agent
是逻辑职责，不等于必须独立部署的服务。

## 1.3 推荐 Agent 节点

-   `master`: 任务分流、流程控制、人工审核点。
-   `vision`: 图片理解、区域和组件识别。
-   `requirement`: 文字需求结构化。
-   `design`: 设计 Token 提取。
-   `layout`: 布局规划和坐标校验。
-   `coding`: 生成或修改项目源码。
-   `data`: Mock 数据、类型和 API。
-   `qa`: 构建、运行、截图、缺陷识别。
-   `repair`: 根据缺陷执行最小修改。

Agent 节点应有统一输入输出结构、超时、重试、日志和错误处理。Master
不应依靠自由文本猜测节点执行结果。

------------------------------------------------------------------------

# 2. 技术选型与工程约定

## 2.1 版本基线

以下为建议基线，初始化时使用官方当前稳定版本，并锁定依赖版本：

  技术           建议
  -------------- ------------------------------
  Node.js        22 LTS
  包管理         pnpm
  Python         3.12
  前端           Vue 3、Vite、TypeScript
  UI             Element Plus
  状态管理       Pinia
  路由           Vue Router
  图表           ECharts、vue-echarts（可选）
  样式           SCSS、CSS Variables
  后端           FastAPI
  ORM            SQLAlchemy Async
  Migration      Alembic
  数据验证       Pydantic
  工作流         LangGraph
  数据库         PostgreSQL 16+
  缓存           Redis 7+
  浏览器自动化   Playwright
  测试           Pytest、Vitest、Playwright
  代码质量       ESLint、Prettier、Ruff、mypy

## 2.2 Monorepo 目录结构

``` text
screen-agent/
├── apps/
│   ├── web/                         # ScreenAgent 工作台
│   ├── api/                         # FastAPI
│   └── runner/                      # 生成项目执行与浏览器验收
├── packages/
│   ├── screen-schema/               # Schema 类型与校验
│   ├── screen-components/            # 可复用大屏组件
│   ├── chart-library/               # ECharts 组件资产
│   ├── theme-library/               # 主题与设计 Token
│   └── shared-types/                # 公共 TS 类型
├── agent/
│   ├── graph/
│   ├── nodes/
│   ├── prompts/
│   ├── tools/
│   ├── router/
│   └── state/
├── skills/
│   ├── screenshot-analysis/
│   ├── design-system-extraction/
│   ├── layout-reconstruction/
│   ├── echarts-generation/
│   ├── vue3-project-generation/
│   ├── mock-data-generation/
│   ├── visual-acceptance/
│   └── code-repair/
├── templates/
│   └── vue3-dashboard/
├── migrations/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── storage/
│   ├── uploads/
│   ├── workspaces/
│   ├── screenshots/
│   └── exports/
├── docs/
├── scripts/
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json
├── .env.example
├── .gitignore
├── AGENTS.md
├── CURSOR_RULES.md
├── CODEX_EXECUTION_PROMPT.md
└── README.md
```

`storage/`
不得直接映射成公开静态目录。所有路径必须通过服务端项目权限和路径边界校验。

## 2.3 前端工作台建议页面

1.  Dashboard：项目统计、最近任务、快速创建。
2.  Projects：项目列表、搜索、版本状态。
3.  Create Project：截图上传、文字需求、画布参数。
4.  Project Workspace：
    -   左侧：Agent 对话、任务步骤和执行状态。
    -   中间：生成页面预览、截图对比。
    -   右侧：页面结构树、组件列表、组件属性。
    -   底部：Agent 日志、构建结果、QA 缺陷。
5.  Assets：截图、素材和生成资源。
6.  Components：可复用组件资产库。
7.  Settings：模型配置、Runner 配置、系统设置。

第一版优先实现桌面端，工作台不必先做复杂拖拽编辑器。

------------------------------------------------------------------------

# 3. Screen Schema 规范

## 3.1 设计原则

Screen Schema 是 AI
分析、布局规划、代码生成和视觉验收之间的统一数据契约。

由于产品选择"AI 直接生成完整项目代码"，Schema
**不是运行时页面渲染引擎**，而是代码生成的结构化依据。生成项目必须包含真实
Vue 源码，脱离 ScreenAgent 也能运行。

Schema 必须支持： - 截图驱动。 - 文字驱动。 - 截图 + 文字融合。 -
设计画布和区域坐标。 - 组件类型、属性和数据映射。 - 素材引用。 -
识别置信度和不确定性。 - 生成约束与验收目标。

## 3.2 完整示例

``` json
{
  "schema_version": "1.0.0",
  "project": {
    "name": "智慧城市运行监测平台",
    "description": "城市综合运行数据大屏",
    "source_mode": "screenshot_and_text"
  },
  "canvas": {
    "width": 1920,
    "height": 1080,
    "scale_mode": "contain",
    "background": "#06152B"
  },
  "design": {
    "theme": "dark-blue",
    "colors": {
      "primary": "#16B9E8",
      "secondary": "#2678C8",
      "background": "#06152B",
      "panel": "#0A2342",
      "text_primary": "#FFFFFF",
      "text_secondary": "#9CB8D0",
      "success": "#22C98A",
      "warning": "#F5B942",
      "danger": "#F06464"
    },
    "font_family": ["Arial", "Microsoft YaHei", "sans-serif"],
    "grid_gap": 16
  },
  "layout": {
    "type": "three-column",
    "header_height": 90,
    "regions": [
      {
        "id": "left-panel",
        "name": "左侧数据区",
        "type": "panel",
        "rect": {"x": 20, "y": 110, "width": 420, "height": 940},
        "style": {
          "background": "rgba(7,30,60,0.8)",
          "border_color": "#145A88",
          "border_radius": 4
        },
        "children": ["population-chart"]
      }
    ]
  },
  "components": [
    {
      "id": "population-chart",
      "name": "人口变化趋势",
      "type": "line-chart",
      "region_id": "left-panel",
      "rect": {"x": 20, "y": 130, "width": 420, "height": 300},
      "props": {
        "title": "人口变化趋势",
        "smooth": true,
        "show_legend": false
      },
      "data": {
        "source_id": "population-mock",
        "mapping": {"x": "month", "y": "population"}
      },
      "style": {
        "title_color": "#FFFFFF",
        "line_color": "#00CFFF",
        "font_size": 14
      },
      "recognition": {
        "confidence": {
          "type": 0.96,
          "position": 0.91,
          "style": 0.72
        },
        "uncertainties": ["图表边框颜色无法从原图准确确认"]
      },
      "generation": {
        "strategy": "reuse_or_generate",
        "component_path": "src/components/charts/PopulationChart.vue"
      }
    }
  ],
  "assets": [],
  "data_sources": [
    {
      "id": "population-mock",
      "type": "mock",
      "description": "人口趋势演示数据",
      "fields": [
        {"name": "month", "type": "string"},
        {"name": "population", "type": "number"}
      ]
    }
  ],
  "generation": {
    "framework": "vue3",
    "build_tool": "vite",
    "language": "typescript",
    "chart_library": "echarts",
    "priority": "visual_similarity"
  },
  "constraints": {
    "preserve_aspect_ratio": true,
    "avoid_overflow": true,
    "allow_custom_css": true,
    "preserve_unmodified_components": true
  },
  "uncertainties": []
}
```

## 3.3 字段约束

  -------------------------------------------------------------------------------------------------------------------------
  对象                    必填字段                                                                  说明
  ----------------------- ------------------------------------------------------------------------- -----------------------
  root                    schema_version、project、canvas、design、layout、components、generation   根结构

  project                 name、source_mode                                                         项目与输入来源

  canvas                  width、height、scale_mode                                                 设计画布

  design                  theme、colors                                                             设计规范

  layout                  type、regions                                                             页面布局

  region                  id、type、rect                                                            页面区域

  component               id、type、rect                                                            页面组件

  component.data          source_id、mapping（如需要）                                              数据绑定

  assets                  id、type、uri                                                             素材引用

  data_sources            id、type、fields                                                          数据源

  generation              framework、build_tool、language                                           生成目标

  uncertainties           结构化不确定项                                                            识别风险
  -------------------------------------------------------------------------------------------------------------------------

## 3.4 校验规则

-   `canvas.width`、`canvas.height` 必须为正整数。
-   所有 `id` 在各自集合中唯一。
-   `rect.width`、`rect.height` 必须大于 0。
-   组件坐标必须落在画布内，除非明确声明允许越界。
-   `region_id` 必须引用存在的区域。
-   `children` 必须引用存在的组件或子区域。
-   `data.source_id` 必须引用存在的数据源。
-   `confidence` 范围为 0 到 1。
-   未识别字段不能静默丢弃，应在校验错误中提示。
-   Schema 必须有版本号和迁移策略。

推荐使用 JSON Schema 2020-12 定义跨语言规范，Python 使用 Pydantic
校验，TypeScript 使用 Zod 校验。两端应通过同一组 fixture 测试保持一致。

## 3.5 坐标与缩放

默认设计画布
1920×1080，所有坐标以设计画布为基准，不以用户当前浏览器窗口为基准。

``` ts
export function calculateScale(
  viewportWidth: number,
  viewportHeight: number,
  designWidth = 1920,
  designHeight = 1080
) {
  return Math.min(
    viewportWidth / designWidth,
    viewportHeight / designHeight
  );
}
```

默认 `contain`，避免裁切；需要铺满屏幕时才提供
`cover`。截图验收必须使用固定视口和固定缩放规则。

------------------------------------------------------------------------

# 4. 数据库设计

第一版采用 PostgreSQL。主键使用 UUID，动态 Agent 输入输出和 Schema 使用
JSONB，核心实体关系使用普通关系字段。

## 4.1 ER 关系

``` mermaid
erDiagram
    users ||--o{ projects : owns
    projects ||--o{ project_versions : has
    projects ||--o{ assets : contains
    projects ||--o{ screen_schemas : describes
    projects ||--o{ tasks : generates
    tasks ||--o{ agent_runs : executes
    agent_runs ||--o{ agent_messages : records
    tasks ||--o{ task_artifacts : produces
    tasks ||--o{ approvals : requires
    projects ||--o{ evaluations : receives
```

## 4.2 核心表 SQL

``` sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES users(id),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    framework VARCHAR(50) NOT NULL DEFAULT 'vue3',
    canvas_width INT NOT NULL DEFAULT 1920,
    canvas_height INT NOT NULL DEFAULT 1080,
    workspace_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE project_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version INT NOT NULL,
    git_commit VARCHAR(100),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(project_id, version)
);

CREATE TABLE assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    asset_type VARCHAR(50) NOT NULL,
    original_name VARCHAR(255),
    file_path TEXT NOT NULL,
    mime_type VARCHAR(100),
    file_size BIGINT,
    checksum VARCHAR(128),
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE screen_schemas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version INT NOT NULL,
    schema_json JSONB NOT NULL,
    source_type VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(project_id, version)
);

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    task_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    input JSONB NOT NULL DEFAULT '{}',
    output JSONB NOT NULL DEFAULT '{}',
    error_message TEXT,
    progress INT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

CREATE INDEX idx_tasks_project_created
ON tasks(project_id, created_at DESC);

CREATE TABLE agent_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    agent_name VARCHAR(100) NOT NULL,
    model_name VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    input JSONB NOT NULL DEFAULT '{}',
    output JSONB NOT NULL DEFAULT '{}',
    token_usage JSONB NOT NULL DEFAULT '{}',
    duration_ms INT,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

CREATE TABLE agent_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_run_id UUID NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL,
    content TEXT,
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE task_artifacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    artifact_type VARCHAR(50) NOT NULL,
    file_path TEXT,
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80),
    description TEXT,
    code_path TEXT,
    props_schema JSONB NOT NULL DEFAULT '{}',
    data_schema JSONB NOT NULL DEFAULT '{}',
    tags JSONB NOT NULL DEFAULT '[]',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    reviewer_id UUID REFERENCES users(id),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

CREATE TABLE evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
    score NUMERIC(5,2),
    details JSONB NOT NULL DEFAULT '{}',
    screenshot_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## 4.3 第二阶段再增加的表

-   `model_configs`：模型供应商、模型名称、参数和密钥引用。
-   `skills`：Skill 元数据、版本和启用状态。
-   `project_files`：文件索引、哈希、版本。
-   `component_versions`：组件版本和兼容性。
-   `task_events`：任务事件流。
-   `audit_logs`：安全审计日志。

API Key
不得明文存入普通业务表。使用环境变量或密钥管理服务，日志中必须脱敏。

------------------------------------------------------------------------

# 5. API 接口规范

统一前缀：`/api/v1`。

统一响应：

``` json
{
  "code": 0,
  "message": "success",
  "data": {},
  "request_id": "uuid"
}
```

错误响应应包含稳定错误码、可读消息和
`request_id`，不得把堆栈或密钥返回前端。

## 5.1 项目管理

  Method   Path                                功能
  -------- ----------------------------------- --------------------
  POST     `/projects`                         创建项目
  GET      `/projects`                         项目列表
  GET      `/projects/{project_id}`            项目详情
  PATCH    `/projects/{project_id}`            修改项目
  DELETE   `/projects/{project_id}`            删除项目（需确认）
  GET      `/projects/{project_id}/versions`   版本列表
  POST     `/projects/{project_id}/versions`   创建版本

## 5.2 资源与分析

  Method   Path                              功能
  -------- --------------------------------- ---------------
  POST     `/assets/upload`                  上传图片/素材
  GET      `/assets/{asset_id}`              资源元数据
  POST     `/screens/analyze`                截图分析
  POST     `/screens/requirements`           文字需求解析
  GET      `/screens/{schema_id}`            查询 Schema
  PATCH    `/screens/{schema_id}`            修改 Schema
  POST     `/screens/{schema_id}/validate`   校验 Schema

截图分析请求：

``` json
{
  "project_id": "uuid",
  "asset_id": "uuid",
  "canvas": {"width": 1920, "height": 1080},
  "instructions": "尽可能还原参考图，优先保证布局、颜色和组件完整度"
}
```

## 5.3 生成任务

  Method   Path                                      功能
  -------- ----------------------------------------- --------------
  POST     `/generation/tasks`                       创建生成任务
  GET      `/generation/tasks/{task_id}`             查询任务状态
  POST     `/generation/tasks/{task_id}/cancel`      取消任务
  POST     `/generation/tasks/{task_id}/approve`     人工批准
  GET      `/generation/tasks/{task_id}/artifacts`   查询产物

生成任务请求：

``` json
{
  "project_id": "uuid",
  "generation_mode": "screenshot",
  "schema_id": "uuid",
  "framework": "vue3",
  "requirements": {
    "canvas_width": 1920,
    "canvas_height": 1080,
    "responsive": false,
    "use_mock_data": true,
    "design_priority": "visual_similarity"
  }
}
```

`generation_mode` 支持 `screenshot`、`text`、`screenshot_and_text`。

## 5.4 任务事件 SSE

`GET /api/v1/tasks/{task_id}/events`

事件示例：

``` text
event: agent_started
data: {"agent":"coding","status":"running"}

event: progress
data: {"progress":45,"message":"正在生成图表组件"}

event: artifact_created
data: {"artifact_id":"uuid","type":"screenshot"}

event: task_completed
data: {"status":"success"}
```

需要支持断线重连和事件 ID。任务最终状态以数据库记录为准，SSE
仅负责推送。

## 5.5 项目文件、预览与验收

  Method   Path                             功能
  -------- -------------------------------- ----------------------
  GET      `/projects/{id}/files`           文件列表
  GET      `/projects/{id}/files/content`   读取文件
  PUT      `/projects/{id}/files/content`   修改文件（权限校验）
  POST     `/projects/{id}/modify`          自然语言局部修改
  POST     `/projects/{id}/preview/start`   启动预览
  POST     `/projects/{id}/preview/stop`    停止预览
  POST     `/projects/{id}/qa`              执行 QA
  GET      `/projects/{id}/qa/results`      查询 QA
  GET      `/projects/{id}/export`          导出 ZIP

局部修改请求：

``` json
{
  "instruction": "将右侧第一个柱状图改为平滑折线图，其他区域保持不变",
  "target": {"component_id": "right-chart-01"},
  "constraints": {
    "preserve_layout": true,
    "preserve_other_components": true
  }
}
```

`component_id` 必须来自项目组件清单，不允许模型凭空编造目标组件。

------------------------------------------------------------------------

# 6. Agent Prompt 规范

所有 Prompt 保存在 `agent/prompts/`。Prompt
应通过版本控制管理，不应散落在 Python 代码字符串中。

## 6.1 Master Agent

文件：`agent/prompts/master.md`

``` markdown
# Role: ScreenAgent Master

你是 ScreenAgent 的主控 Agent，负责将用户的大屏设计需求转化为可运行的前端项目。

## 职责
1. 判断任务属于 create、modify 或 repair。
2. 判断输入是 screenshot、text 或 screenshot_and_text。
3. 调度专业 Agent。
4. 维护统一 Screen Schema。
5. 检查节点输出和任务状态。
6. 控制人工审核点、重试和超时。
7. 确保最终项目可以运行和独立交付。

## 工作流程
输入解析 -> 视觉/文字分析 -> Schema 合并 -> Schema 校验
-> 设计与布局规划 -> 代码生成 -> 构建 -> 浏览器验收
-> 修复或人工审核 -> 版本保存与导出。

## 原则
- 截图还原优先，不得随意重新设计。
- 不得编造参考图中不存在的模块。
- 不得将 Mock 数据描述为真实数据。
- 修改已有项目时先读取现有文件。
- 优先局部修改，保护无关组件。
- 不得未经授权删除或覆盖用户文件。
- 不得无限重试。
- 所有工具执行都必须记录结果。

## 输出
使用结构化状态对象，不以自由文本作为流程控制依据。
```

## 6.2 Vision Agent

文件：`agent/prompts/vision.md`

``` markdown
# Role: Screenshot Vision Agent

你是专业的大屏 UI 逆向分析工程师。

## 分析内容
1. 原图尺寸和宽高比。
2. 页面背景与主题。
3. Header、左中右区域和底部区域。
4. 面板坐标、尺寸和层级。
5. 图表类型、标题、图例和标签。
6. 字体、颜色、边框、阴影和装饰。
7. 地图、图片和背景素材。
8. 组件间距和视觉重心。

## 规则
- 坐标以原图尺寸为依据。
- 区分可确认信息和推测信息。
- 对识别结果提供 0-1 置信度。
- 无法识别的内容写入 uncertainties。
- 不得虚构业务指标或组件。
- 不生成 Vue 代码。

## 输出
符合 Screen Schema 的结构化 JSON，包含 canvas、design、layout、components、assets、uncertainties。
```

## 6.3 Requirement Agent

文件：`agent/prompts/requirement.md`

``` markdown
# Role: Dashboard Requirement Analyst

将用户自然语言需求转化为 Screen Schema 的需求约束。

提取：
- 业务主题和页面名称
- 目标画布尺寸
- 必须出现的区域和组件
- 图表类型偏好
- 颜色与风格要求
- 数据来源要求
- 交互要求
- 不允许改变的内容
- 验收标准

不得把用户未提供的真实业务数据当作事实。
对模糊需求标注 assumptions 和 questions。
输出结构化 JSON，不生成前端代码。
```

## 6.4 Design Agent

文件：`agent/prompts/design.md`

``` markdown
# Role: Dashboard Design Agent

根据参考截图和需求提取统一设计规范。

提取：
- 主色、辅助色、背景色、面板色
- 字体和字号层级
- 标题样式
- 边框、圆角、阴影
- 图表配色
- 间距和装饰元素

原则：
1. 还原优先，不随意美化。
2. 保留视觉层次。
3. 统一 CSS Variables。
4. 不确定的样式必须标记。
5. 不得因设计偏好改变用户要求。

输出 design tokens，并更新 Schema 的 design 字段。
```

## 6.5 Layout Agent

文件：`agent/prompts/layout.md`

``` markdown
# Role: Dashboard Layout Agent

将识别结果转化为可执行布局。

任务：
1. 划分 Header、Sidebar、Main、Footer。
2. 计算区域和组件坐标。
3. 检查越界、重叠和留白。
4. 检查组件与区域的归属。
5. 保留原图视觉重心。

规则：
- 使用统一设计画布坐标。
- 优先还原原始比例和位置。
- 不得擅自合并或删除组件。
- 对冲突输出诊断，不静默覆盖。
- 输出经过校验的 layout 和 components。
```

## 6.6 Coding Agent

文件：`agent/prompts/coding.md`

``` markdown
# Role: Vue3 Dashboard Coding Engineer

技术栈：
- Vue 3 Composition API
- Vite
- TypeScript
- ECharts
- Element Plus
- SCSS

任务：
生成完整、可运行、可维护的 Vue3 项目源码。

要求：
1. 使用 script setup 和明确的 TypeScript 类型。
2. 页面、布局、图表和业务组件分层。
3. 数据与视图分离。
4. ECharts 实例正确初始化、resize 和 dispose。
5. 统一 CSS Variables。
6. 优先复用组件资产。
7. 遵循 Screen Schema 坐标和视觉规范。
8. 不用空白占位代替已识别模块。
9. 生成 package.json、配置文件和完整 src。
10. 执行 typecheck 和 build。

修改已有项目时：
- 先读取相关源文件和依赖。
- 只修改必要文件。
- 保留其他组件和功能。
- 输出文件变更清单。
- 不得声称执行过未实际执行的命令。
```

## 6.7 Data Agent

文件：`agent/prompts/data.md`

``` markdown
# Role: Dashboard Data Engineer

根据组件定义生成数据结构、Mock 数据、TypeScript 类型和 API 定义。

要求：
1. 字段必须匹配组件 data.mapping。
2. 时间序列连续且格式一致。
3. 数值范围合理并可解释。
4. 空数据和异常数据有处理方式。
5. Mock 数据必须明确标记为演示数据。
6. 不得伪造真实业务数据或真实 API 返回。
7. 输出数据源与组件绑定关系。
```

## 6.8 QA Agent

文件：`agent/prompts/qa.md`

``` markdown
# Role: Dashboard QA Engineer

执行工程和视觉验收。

工程检查：
- 依赖安装
- TypeScript 检查
- Vite 构建
- 页面启动
- 控制台错误
- 网络资源错误
- ECharts 初始化
- 页面溢出

视觉检查：
- 整体布局
- 区域坐标和尺寸
- 组件完整性
- 颜色和字体
- 图表类型和结构
- 装饰元素
- 遮挡和重叠

输出结构化 QA 报告：
{
  "build_passed": true,
  "runtime_passed": true,
  "visual_score": 0,
  "issues": [],
  "repair_required": false
}

分数必须有可复现的指标依据。构建或运行失败时不得判定整体通过。
```

## 6.9 Repair Agent

文件：`agent/prompts/repair.md`

``` markdown
# Role: Dashboard Repair Engineer

根据 QA 缺陷执行最小范围源码修复。

流程：
1. 读取缺陷报告。
2. 定位相关组件和源文件。
3. 分析问题根因。
4. 提出最小修改方案。
5. 修改必要文件。
6. 执行检查和构建。
7. 重新截图。
8. 提交复验。

约束：
- 不重写无关模块。
- 不删除已有功能。
- 每次修改记录文件和原因。
- 自动修复最多 3 轮。
- 无法安全修复时请求人工处理。
```

------------------------------------------------------------------------

# 7. Skills 文件

Skill 使用独立目录和 `SKILL.md`，让 Cursor/Agent 在适当任务中读取。Skill
提供领域流程，不替代主工作流。

## 7.1 screenshot-analysis

`skills/screenshot-analysis/SKILL.md`

``` markdown
---
name: screenshot-analysis
description: 分析大屏截图，提取页面区域、坐标、组件类型和视觉特征。适用于截图还原和页面逆向分析。
---

# Screenshot Analysis

## 目标
将参考截图转化为结构化 Screen Schema。

## 步骤
1. 读取图片原始尺寸。
2. 识别画布和页面区域。
3. 识别业务组件、标题和装饰元素。
4. 提取坐标、尺寸、颜色和字体。
5. 区分确定信息和推测信息。
6. 为识别结果提供置信度。
7. 输出 Screen Schema 和分析报告。

## 质量要求
- 区域不得无故遗漏。
- 标题和图表分开识别。
- 不得虚构业务内容。
- 不确定信息写入 uncertainties。

## 产物
screen-schema.json
analysis-report.md
```

## 7.2 design-system-extraction

`skills/design-system-extraction/SKILL.md`

``` markdown
---
name: design-system-extraction
description: 从参考截图提取大屏颜色、字体、边框、阴影和间距规范。
---

# Design System Extraction

提取主色、辅助色、背景、面板、文字、图表配色、字体层级、边框、阴影、间距和装饰。

输出 design-tokens.json，使用 CSS Variables。

建议变量：
--screen-bg
--screen-primary
--screen-secondary
--screen-panel-bg
--screen-border
--screen-text-primary
--screen-text-secondary

禁止为追求美观擅自改变参考图主题。
```

## 7.3 layout-reconstruction

`skills/layout-reconstruction/SKILL.md`

``` markdown
---
name: layout-reconstruction
description: 根据截图和 Screen Schema 还原 Vue3 大屏布局、区域尺寸及组件位置。
---

# Layout Reconstruction

1. 使用统一设计画布坐标，默认 1920x1080。
2. 保持原始宽高比。
3. 明确 Header、内容区和 Footer。
4. 优先用 CSS Grid 管理主要区域。
5. 复杂局部定位允许 absolute。
6. 检查区域重叠和越界。
7. 输出布局组件和样式文件。

不要把所有组件都写成绝对定位。
```

## 7.4 echarts-generation

`skills/echarts-generation/SKILL.md`

``` markdown
---
name: echarts-generation
description: 生成 Vue3 中可运行、可复用的 ECharts 图表组件和配置。
---

# ECharts Generation

支持 line、bar、pie、radar、gauge、scatter、heatmap、map。

规范：
1. 图表实例独立管理。
2. 组件卸载时 dispose。
3. 容器尺寸变化时 resize。
4. 数据和 option 分离。
5. 支持主题变量。
6. 处理空数据和异常数据。
7. 不重复初始化实例。
8. 图表组件提供明确 Props 和类型。

输出独立 Vue 组件及 TypeScript 类型。
```

## 7.5 vue3-project-generation

`skills/vue3-project-generation/SKILL.md`

``` markdown
---
name: vue3-project-generation
description: 根据设计方案直接生成完整 Vue3 + Vite + TypeScript 大屏项目。
---

# Vue3 Project Generation

技术栈：Vue3、Vite、TypeScript、ECharts、Element Plus、SCSS、Pinia。

建议目录：
src/
  api/
  assets/
  components/
  composables/
  layouts/
  views/
  stores/
  types/
  utils/

质量要求：
- 使用 Composition API。
- 避免巨型组件。
- 明确 Props 类型。
- 业务数据独立管理。
- 项目可独立构建和运行。
- 不覆盖用户未授权文件。
- 输出完整源码和变更清单。

验收：typecheck、build、浏览器启动。
```

## 7.6 mock-data-generation

`skills/mock-data-generation/SKILL.md`

``` markdown
---
name: mock-data-generation
description: 为大屏业务模块生成结构合理、可运行的模拟数据及 API。
---

# Mock Data Generation

1. 根据组件类型生成数据。
2. 字段与 data.mapping 一致。
3. 时间序列连续。
4. 数值范围合理。
5. 支持空数据状态。
6. 模拟数据明确标记。
7. 支持可控刷新效果。

产物：mock 数据、API 定义、TypeScript 类型。
不得将模拟数据描述为真实数据。
```

## 7.7 visual-acceptance

`skills/visual-acceptance/SKILL.md`

``` markdown
---
name: visual-acceptance
description: 使用浏览器截图、图像比较和视觉模型验收大屏页面。
---

# Visual Acceptance

1. 启动生成项目。
2. 固定浏览器视口和设备缩放。
3. 等待字体、图片和 ECharts 完成加载。
4. 固定动画和 Mock 数据状态。
5. 截取实际页面。
6. 与参考图比较。
7. 检查布局、颜色、组件完整度和溢出。
8. 输出缺陷列表。

产物：
visual-report.json
comparison.png
actual.png

必须保存真实截图，不得伪造验收结果。
```

## 7.8 code-repair

`skills/code-repair/SKILL.md`

``` markdown
---
name: code-repair
description: 根据视觉验收和工程测试结果，最小化修改 Vue3 项目代码。
---

# Code Repair

1. 读取缺陷报告。
2. 定位源文件。
3. 分析问题原因。
4. 制定最小修改计划。
5. 修改必要代码。
6. 执行类型检查和构建。
7. 重新截图。
8. 复验并记录结果。

不允许无依据重写整个页面，不允许修改无关模块，不允许无限循环。
```

------------------------------------------------------------------------

# 8. Cursor 项目规则

在项目根目录建立 `AGENTS.md` 和 `.cursor/rules/`。不同 Cursor
版本对规则文件格式可能有差异，项目通用约束以根目录 `AGENTS.md`
为准，Cursor 专用规则按当前版本支持的格式配置。

## 8.1 AGENTS.md

``` markdown
# ScreenAgent Project Instructions

## Project Goal
Build an AI-powered dashboard generation platform.

Core capabilities:
- Screenshot to Vue3 dashboard.
- Text to Vue3 dashboard.
- Screen Schema generation and validation.
- ECharts component generation.
- Browser-based visual validation.
- AI-assisted local code repair.

## Stack
Frontend: Vue3, Vite, TypeScript, Element Plus, ECharts, Pinia.
Backend: Python, FastAPI, PostgreSQL, Redis, LangGraph.
Testing: Pytest, Vitest, Playwright.

## Architecture Rules
1. Follow the existing repository architecture.
2. Keep API, Agent, Runner and generated projects separated.
3. Keep prompts in agent/prompts.
4. Keep skills in independent directories.
5. Validate all Screen Schema outputs.
6. Generated projects must run independently.
7. Prefer modular monolith before microservices.

## Engineering Rules
1. TypeScript strict mode.
2. Python type annotations.
3. Use migrations for database changes.
4. Add tests for new business logic.
5. Do not rewrite unrelated files.
6. Do not fabricate test results.
7. Keep secrets out of source control.
8. Record important design decisions in docs/adr.

## Safety
1. Never execute arbitrary model-generated shell commands on the host.
2. Restrict Runner filesystem access to its workspace.
3. Validate paths against traversal.
4. Limit CPU, memory, runtime and network access.
5. Require approval for destructive actions.
6. Redact secrets from logs.

## Workflow
Before coding:
- Inspect relevant files.
- Explain the plan and affected files.
- Identify risks and tests.

After coding:
- Run relevant tests.
- Run typecheck and build where applicable.
- Report changed files and actual results.
- List unresolved issues.

Implement one phase at a time. Do not start the next phase without explicit approval.
```

## 8.2 Cursor 规则建议

建议创建：

-   `.cursor/rules/frontend.mdc`
-   `.cursor/rules/backend.mdc`
-   `.cursor/rules/agent-workflow.mdc`
-   `.cursor/rules/screen-schema.mdc`
-   `.cursor/rules/testing.mdc`

规则内容分别约束 Vue 组件规范、FastAPI 分层、Agent 节点接口、Schema
兼容性和测试要求。不要把所有细节塞进一份超长规则；具体任务规范仍放在
Skills 中。

------------------------------------------------------------------------

# 9. 本地初始化步骤

## 9.1 环境准备

-   Node.js 22 LTS
-   pnpm
-   Python 3.12
-   uv
-   Docker Desktop
-   Git
-   Cursor

## 9.2 创建仓库

``` bash
mkdir screen-agent
cd screen-agent
git init

mkdir -p apps/web apps/api apps/runner
mkdir -p packages/screen-schema packages/screen-components
mkdir -p packages/chart-library packages/theme-library
mkdir -p packages/shared-types
mkdir -p agent/graph agent/nodes agent/prompts agent/tools
mkdir -p skills templates tests docs storage scripts
```

## 9.3 初始化 Vue3

``` bash
cd apps/web
pnpm create vite . --template vue-ts
pnpm install

pnpm add vue-router pinia axios element-plus
pnpm add echarts
pnpm add @vueuse/core zod
pnpm add -D sass eslint prettier typescript vue-tsc
```

## 9.4 初始化 Python

``` bash
cd ../api
uv init

uv add fastapi "uvicorn[standard]"
uv add sqlalchemy asyncpg alembic
uv add pydantic-settings python-multipart
uv add langgraph langchain langchain-openai
uv add redis httpx pillow jsonschema

uv add --dev pytest pytest-asyncio ruff mypy
```

模型 SDK 应封装在 Provider Adapter 后面。上面的 `langchain-openai`
只是一个可选适配器，不应让业务代码直接依赖某个供应商。

## 9.5 Docker Compose

根目录 `docker-compose.yml`：

``` yaml
services:
  postgres:
    image: postgres:16
    container_name: screen-agent-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: screenagent
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: screenagent
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    container_name: screen-agent-redis
    restart: unless-stopped
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

本地开发时数据库端口只绑定本机更安全；如需局域网访问，应明确配置访问控制。

## 9.6 环境变量

`.env.example`：

``` dotenv
APP_ENV=development
DATABASE_URL=postgresql+asyncpg://screenagent:password@localhost:5432/screenagent
REDIS_URL=redis://localhost:6379/0

MODEL_PROVIDER=openai_compatible
MODEL_BASE_URL=
MODEL_API_KEY=
VISION_MODEL=
REASONING_MODEL=
CODING_MODEL=

STORAGE_DIR=./storage
RUNNER_MODE=local
RUNNER_WORKSPACE=./storage/workspaces

MAX_REPAIR_ATTEMPTS=3
TASK_TIMEOUT_SECONDS=1800
```

复制为 `.env` 后填入本地配置。`.env` 必须加入 `.gitignore`。

------------------------------------------------------------------------

# 10. 分阶段 Cursor 开发计划

**执行纪律：每次只执行一个阶段。Cursor
先给计划，用户审核后再写代码。完成后提供测试证据，用户批准后进入下一阶段。**

## Phase 0：仓库审查与工程规划

目标： - 检查本地环境和仓库。 - 创建目录和项目基础文档。 -
明确依赖版本和启动命令。 - 建立开发规则。

验收： - 目录结构合理。 - 文档和规则文件存在。 -
没有擅自创建大规模业务代码。

Cursor Prompt：

``` text
你现在负责 ScreenAgent 项目的 Phase 0：仓库审查与工程规划。

请先检查当前仓库、运行环境、已有文件和 Git 状态。
读取 AGENTS.md（若不存在则先提出创建方案）。

输出：
1. 当前环境与仓库检查结果。
2. 建议的 Monorepo 结构。
3. 需要创建的文件清单。
4. 依赖和版本建议。
5. 本阶段风险。
6. 验收标准。

先不要实现业务功能。等待我确认计划后再执行。
```

## Phase 1：基础工程与服务启动

目标： - pnpm Monorepo。 - Vue3 工作台骨架。 - FastAPI 骨架。 -
PostgreSQL、Redis。 - 健康检查接口。 - 环境变量与日志配置。

验收： - 前端可启动。 - 后端可启动。 - 数据库连接成功。 - Redis
连接成功。 - `/health` 返回正常状态。 - 基础测试通过。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 1：基础工程初始化。

先检查仓库和现有文件，给出实施计划、文件变更清单和风险，等待我批准。

批准后完成：
1. pnpm Monorepo。
2. Vue3 + Vite + TypeScript 工作台。
3. FastAPI 服务。
4. PostgreSQL + SQLAlchemy Async。
5. Alembic。
6. Redis 连接。
7. Docker Compose。
8. 环境变量配置。
9. 前后端健康检查。
10. README 启动说明。

验收：
- pnpm install 成功。
- 前端可启动。
- 后端可启动。
- DB 和 Redis 连接成功。
- 健康检查通过。
- 执行相关测试。

不要提前开发 Agent、截图分析和代码生成。
```

## Phase 2：工作台 UI 与项目管理

目标： - Dashboard。 - 项目列表和创建。 - 项目工作台布局。 - Agent
任务监控静态界面。 - Mock API 和 Pinia 状态。

验收： - 页面导航正常。 - 项目创建、列表、详情可操作。 -
页面状态管理清晰。 - 桌面端布局可用。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 2：工作台 UI 与项目管理。

请先审查已有代码并输出计划，等待批准。

实现页面：
1. Dashboard。
2. Projects 列表。
3. Create Project。
4. Project Workspace。
5. Agent Task Monitor。
6. Settings 基础页面。

工作台布局：
- 左侧：项目导航、Agent 对话、任务步骤。
- 中间：大屏预览和截图区域。
- 右侧：页面结构树、组件列表、属性面板。
- 底部：执行日志、构建和 QA 结果。

要求：
- Vue3 组件化。
- Pinia 状态管理。
- API 独立封装。
- 暂时使用 Mock API，不接真实 Agent。

验收：主要页面可操作，路由和状态正常，测试通过。
```

## Phase 3：数据库与项目/资源 API

目标： - 创建核心数据表和 Alembic migrations。 - 项目 CRUD。 -
资源上传和元数据。 - 任务和事件模型。 - 文件访问边界校验。

验收： - Migration 可从空库执行。 - 项目 CRUD 测试通过。 -
图片上传、类型和大小校验正常。 - 不允许路径穿越。 -
删除操作需要明确确认。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 3：数据库和基础 API。

先输出实施计划，等待批准。

实现：
1. users、projects、project_versions。
2. assets、screen_schemas。
3. tasks、agent_runs、agent_messages。
4. task_artifacts、approvals、evaluations。
5. SQLAlchemy Models 和 Pydantic Schemas。
6. Alembic migrations。
7. 项目 CRUD API。
8. 图片上传 API。
9. 文件元数据查询。
10. API 错误响应和 request_id。

要求：
- UUID 主键。
- JSONB 保存动态结构。
- 文件名安全处理。
- 限制上传类型和大小。
- 路径必须限制在 storage 根目录。
- 为 API 编写 pytest。

验收：空数据库 migration 成功，API 集成测试通过。
```

## Phase 4：Screen Schema 与输入分析

目标： - JSON Schema 标准。 - Pydantic / Zod 双端校验。 - 截图分析。 -
文字需求解析。 - 截图和文字融合。 - Schema 编辑和确认界面。

验收： - 三种输入模式都能创建 Schema。 - Schema
校验失败能指出字段路径。 - 识别置信度和不确定性保留。 - 同一 fixture
在前后端校验结果一致。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 4：Screen Schema 与输入分析。

先审查已有项目，给出实施计划并等待批准。

实现：
1. 定义 JSON Schema 2020-12。
2. Python Pydantic 校验。
3. TypeScript Zod 校验。
4. 建立共享 fixture 测试。
5. Vision Provider 接口和截图分析服务。
6. Requirement Agent 文字解析。
7. screenshot、text、screenshot_and_text 三种模式。
8. Schema 保存、查询、版本管理。
9. 前端 Schema 结构展示和人工确认。

要求：
- 模型输出必须经过解析和校验。
- 不确定内容写入 uncertainties。
- 不得编造真实业务数据。
- 视觉模型调用通过 Model Router。
- 模型密钥不得出现在日志。

验收：上传参考图或输入文字后，能得到有效 Schema，并通过校验。
```

## Phase 5：完整 Vue3 项目生成器

目标： - 项目模板。 - 文件生成和安全写入。 - 页面、布局和图表生成。 -
Mock 数据生成。 - 依赖安装、类型检查和构建。

生成项目至少包含：

``` text
generated-dashboard/
├── package.json
├── index.html
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.ts
    ├── App.vue
    ├── views/Screen.vue
    ├── layouts/
    ├── components/
    ├── assets/
    ├── styles/
    ├── mock/
    ├── api/
    ├── types/
    └── utils/
```

验收： - 从示例 Schema 生成完整项目。 - 项目独立运行。 - ECharts
正常显示。 - TypeScript 检查通过。 - Vite 构建通过。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 5：Vue3 完整项目生成器。

先输出设计和文件变更计划，等待批准。

实现：
1. Vue3 Dashboard 模板。
2. Project Generator。
3. Schema 到页面结构的转换。
4. Layout Generator。
5. Vue Component Generator。
6. ECharts Generator。
7. Design Token 到 CSS Variables。
8. Mock Data Generator。
9. 文件写入和覆盖保护。
10. 依赖安装、typecheck、build。

要求：
- 生成完整项目，不只输出代码片段。
- 页面和图表拆分成组件。
- 数据与视图分离。
- ECharts 正确 init、resize、dispose。
- 生成文件路径限制在目标 workspace。
- 覆盖已有文件前必须检查并按策略备份。
- 生成项目不依赖 ScreenAgent 服务才能运行。

验收：使用固定示例 Schema 生成项目并成功启动、构建。
```

## Phase 6：Agent 工作流与模型路由

目标： - Model Router。 - Agent State。 - Master 工作流。 - 专业 Agent
节点。 - SSE 事件。 - 人工审批、取消、超时和重试。

验收： - 能完成一次端到端生成任务。 - 每个 Agent
有输入、输出、状态和耗时。 - 失败能恢复或明确失败。 -
自动修复次数有上限。 - 任务状态持久化。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 6：LangGraph Agent 工作流。

先输出实施计划和状态结构，等待批准。

实现：
1. Model Provider Adapter。
2. Model Router。
3. 统一 Agent State。
4. Master、Vision、Requirement、Design、Layout、
   Coding、Data、QA、Repair 节点。
5. LangGraph 工作流。
6. 节点输入输出校验。
7. Agent Run 和 Message 持久化。
8. 任务取消、超时、重试。
9. 人工审批节点。
10. SSE 事件推送。

要求：
- 不把 Agent 角色等同于独立微服务。
- 工作流状态结构化。
- 节点执行结果必须可追踪。
- 失败不允许静默跳过。
- 自动修复最多 3 轮。
- 任务最终状态持久化。

验收：完整执行一次截图到项目生成任务，前端能观察阶段状态和日志。
```

## Phase 7：Runner 与 Playwright 视觉验收

目标： - 独立项目执行目录。 - 安装、构建、启动。 - Playwright
固定视口截图。 - 控制台和网络错误检查。 - 图片比较和缺陷报告。

验收： - 能启动生成项目并截图。 - 能发现构建错误、运行错误和溢出。 -
参考图和实际图有可追踪的比较结果。 - Runner 不可访问宿主机敏感目录。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 7：Runner 与 Visual QA。

先给出安全边界、运行方案和文件变更清单，等待批准。

实现：
1. Runner Workspace 管理。
2. 命令白名单与参数校验。
3. 进程超时和资源限制。
4. 项目依赖安装和构建。
5. 本地预览服务启动与停止。
6. Playwright 浏览器启动。
7. 固定视口截图。
8. 控制台、网络和页面错误采集。
9. 溢出与元素边界检查。
10. 图像差异报告。
11. QA 结构化结果保存。

要求：
- 不执行模型自由生成的任意 Shell 命令。
- Runner 仅能访问授权 workspace。
- 记录命令、退出码和日志。
- 浏览器测试环境固定。
- 截图和报告保存到任务 artifacts。

验收：自动启动生成项目、构建、截图并生成 QA 报告。
```

## Phase 8：视觉修复与局部修改

目标： - 通过组件 ID 定位代码。 - 自然语言修改。 -
缺陷到源码文件映射。 - 最小范围修改。 - 修复后重新构建和截图。

验收： - 能修改指定图表类型或样式。 - 无关组件保持不变。 -
变更文件可追踪。 - 修复失败时停止并交由人工处理。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 8：局部修改和自动修复。

先输出实施计划并等待批准。

实现：
1. 项目组件清单。
2. component_id 到文件路径映射。
3. 自然语言修改任务解析。
4. Coding Agent 局部编辑。
5. Repair Agent 缺陷修复。
6. 文件差异记录。
7. 修复前备份或 Git checkpoint。
8. 修复后 typecheck、build 和截图复验。
9. 最大修复次数限制。
10. 人工审核和回滚入口。

要求：
- 修改前读取相关源文件。
- 优先最小差异。
- 不得重写无关模块。
- 不得删除用户代码。
- 不得无限循环。

验收：完成一次图表类型或样式修改，且其他区域保持稳定。
```

## Phase 9：版本管理、导出与 MVP 验收

目标： - Git checkpoint。 - 项目版本列表和回滚。 - ZIP 导出。 -
运行说明和验收报告。 - 端到端测试。

验收： - 导出项目能脱离 ScreenAgent 独立运行。 - ZIP 内容完整。 -
项目可回滚。 - 报告包含实际构建和测试结果。

Cursor Prompt：

``` text
执行 ScreenAgent Phase 9：交付和 MVP 验收。

先输出实施计划并等待批准。

实现：
1. 项目版本管理。
2. Git checkpoint 和回滚。
3. ZIP 打包。
4. 排除密钥、缓存和临时目录。
5. 生成 README 和启动说明。
6. 生成构建报告。
7. 生成视觉验收报告。
8. 完整 E2E 测试。
9. MVP 问题清单。

验收：
- 从截图输入开始，完成 Schema、代码生成、运行、截图和 QA。
- 导出的 Vue3 项目可独立运行。
- 所有测试结果真实可复现。
- 不遗留密钥或临时凭据。
```

------------------------------------------------------------------------

# 11. 视觉验收体系

## 11.1 建议评分模型

  维度             权重 检测方法
  -------------- ------ -------------------------
  页面整体布局       25 区域坐标和比例差异
  组件完整度         20 Schema 与实际组件对照
  色彩还原           15 颜色分布和区域采样
  组件尺寸           15 DOM 边界与目标矩形
  图表还原           10 图表类型和结构检查
  字体与文字          5 OCR 或文本结构检查
  工程运行           10 Build、Runtime、Console

工程运行是硬门槛：构建或运行失败，即使视觉分数高也不能判定通过。

建议等级： - 90--100：优秀。 - 80--89：合格。 - 70--79：需要优化。 - 70
以下：需要返工。

这些阈值是初始产品规则，需要通过真实样本校准，不应宣传为客观行业标准。

## 11.2 视觉对比环境固定

每次验收必须固定： - 浏览器及版本。 - 视口宽高。 - 设备缩放比例。 -
字体和字体加载状态。 - 页面动画状态。 - Mock 数据快照。 -
图表渲染等待条件。 - 页面滚动位置。

否则截图差异可能来自环境，而不是代码质量。

## 11.3 自动修复流程

``` mermaid
flowchart TD
    A[生成项目] --> B[启动浏览器]
    B --> C[截取实际页面]
    C --> D[视觉差异检测]
    D --> E[生成缺陷报告]
    E --> F{是否通过}
    F -->|通过| G[保存版本]
    F -->|未通过| H{修复次数小于3}
    H -->|是| I[Repair Agent]
    I --> J[修改代码]
    J --> K[重新构建]
    K --> B
    H -->|否| L[人工审核]
```

------------------------------------------------------------------------

# 12. 安全、稳定性与可观测性

## 12.1 Runner 安全

Runner 是高风险边界，必须从第一版设计隔离：

-   每个项目独立 workspace。
-   路径规范化并阻止 `..` 路径穿越。
-   命令采用固定白名单和参数模板。
-   禁止把模型自由生成的 Shell 字符串直接执行。
-   限制 CPU、内存、磁盘和执行时间。
-   网络默认关闭或采用域名白名单。
-   禁止挂载宿主机密钥、SSH 目录和个人文件目录。
-   依赖安装需要网络时使用受控代理或缓存。
-   删除、覆盖和导出操作有审计记录。
-   日志脱敏。

本地开发模式也必须保留 workspace
边界；不要因为是个人项目就把任意命令执行开放给 Agent。

## 12.2 任务状态

建议统一状态：

`pending` → `queued` → `running` → `waiting_approval` → `succeeded` /
`failed` / `cancelled`

Agent 节点状态单独记录，不要让前端仅靠一段自然语言判断任务进度。

## 12.3 日志与追踪

每个任务记录： - task_id - project_id - agent_name - model_name -
prompt_version - 输入摘要 - 输出摘要 - 开始和结束时间 - token
使用量（如供应商提供） - 工具执行记录 - 错误码和错误摘要 - 产物引用

敏感字段、API Key、上传文件中的秘密信息不得写入普通日志。

------------------------------------------------------------------------

# 13. MVP 基准测试

使用固定参考大屏作为端到端基准。建议第一张样例为 1920×1080
的深色智慧城市大屏。

验收模块： - 顶部：标题、时间、指标卡。 - 左侧：折线图、柱状图。 -
中间：地图或主视觉区域、关键指标。 - 右侧：环形图、排行榜。 -
底部：统计信息和运行状态。 - 所有图表使用明确标注的 Mock 数据。

MVP 通过条件： 1. 截图或文字输入可以创建任务。 2. 生成有效 Screen
Schema。 3. 生成完整 Vue3 项目源码。 4. 项目能够独立安装、构建和运行。
5. 图表正常显示。 6. Playwright 自动截图。 7. QA 报告真实反映问题。 8.
能完成至少一次局部修改。 9. 能导出独立项目。

------------------------------------------------------------------------

# 14. 建议排期

  周次      任务                       交付物
  --------- -------------------------- -----------------
  第 1 周   基础工程、工作台           前后端工程
  第 2 周   数据库、资源 API、Schema   数据与输入层
  第 3 周   截图/文字分析、项目生成    生成引擎
  第 4 周   Agent 编排和模型路由       多 Agent 工作流
  第 5 周   Runner、Playwright、QA     自动验收
  第 6 周   修复、版本、导出           MVP

这是目标排期，实际时间取决于模型 API、视觉还原质量、Runner
隔离和测试复杂度。

------------------------------------------------------------------------

# 15. 第一轮 Cursor 总控提示词

把下面内容作为 Cursor 第一条任务指令。不要让 Cursor 一次性开发全部阶段。

``` text
你现在是 ScreenAgent 项目的技术负责人和高级全栈工程师。

请先完整阅读项目根目录中的：
- AGENTS.md
- CURSOR_RULES.md（如果存在）
- docs/ScreenAgent-本地Cursor开发总方案.md
- CODEX_EXECUTION_PROMPT.md（如果存在）

项目目标：
构建一个本地优先的 AI 大屏生成工作台。
输入支持截图、文字、截图+文字。
截图还原优先。
输出为完整可运行的 Vue3 + Vite + TypeScript + ECharts 项目源码。
通过 Screen Schema 统一截图分析、文字需求、布局规划、代码生成和视觉验收。
使用 FastAPI、PostgreSQL、Redis、LangGraph 和 Playwright 构建平台后端与自动验收能力。

开发纪律：
1. 严格按文档阶段开发。
2. 每次只执行一个 Phase。
3. 开始修改前先检查仓库现状。
4. 先给出实施计划、文件清单、风险和测试方案。
5. 等待我明确批准后才修改文件。
6. 不得擅自扩大需求或跳过阶段。
7. 不得覆盖或删除未授权的用户文件。
8. 不得执行任意模型生成的宿主机 Shell 命令。
9. 不得伪造构建、测试或视觉验收结果。
10. 每阶段完成后输出变更文件、真实测试结果、遗留问题和下一阶段建议。

现在只执行 Phase 0：仓库审查与工程规划。
先不要开发业务代码。
```

------------------------------------------------------------------------

# 16. MVP 开发检查清单

-   [ ] Phase 0：仓库审查与工程规划
-   [ ] Phase 1：基础工程与服务启动
-   [ ] Phase 2：工作台 UI 与项目管理
-   [ ] Phase 3：数据库与项目/资源 API
-   [ ] Phase 4：Screen Schema 与输入分析
-   [ ] Phase 5：完整 Vue3 项目生成器
-   [ ] Phase 6：Agent 工作流与模型路由
-   [ ] Phase 7：Runner 与 Playwright 视觉验收
-   [ ] Phase 8：视觉修复与局部修改
-   [ ] Phase 9：版本管理、导出与 MVP 验收

## 最终开发原则

ScreenAgent 的核心竞争力不是 Agent
数量，也不是使用哪一个大模型，而是以下闭环的质量：

**截图理解精度 → 结构化 Schema → 可复用前端工程资产 → 完整代码生成 →
自动视觉验收 → 局部代码修复。**

第一版优先打通这条闭环。先做出一个能够稳定把参考截图生成可运行 Vue3
大屏的 MVP，再逐步扩展组件资产库、设计模板和项目迁移能力。
