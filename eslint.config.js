import js from "@eslint/js";
import vue from "eslint-plugin-vue";
import tseslint from "typescript-eslint";

/**
 * 质量闸门策略（2026-12 起）
 * 1. formats（换行/缩进/属性排序）不归 ESLint 管，交给格式化工具，避免 400+ 条噪音淹没真问题。
 * 2. 类型安全类规则先降为 warn：存量债务显性化，但 `pnpm lint` 必须能跑通、必须 0 error。
 * 3. 每收敛一批存量（见 docs/engineering/quality-gates.md），就把对应规则改回 error，禁止新增。
 * 4. 需要类型信息的规则只作用于 TS / Vue 源码；.js / .mjs 走纯语法检查。
 */
const typedFiles = ["**/*.ts", "**/*.vue"];

const typeAwareParserOptions = {
  projectService: true,
  tsconfigRootDir: import.meta.dirname,
  extraFileExtensions: [".vue"]
};

/** 存量债务：逐条修复后改回 error。新代码不允许新增。 */
const debtRules = {
  "@typescript-eslint/no-unsafe-assignment": "warn",
  "@typescript-eslint/no-unsafe-member-access": "warn",
  "@typescript-eslint/no-unsafe-argument": "warn",
  "@typescript-eslint/no-unsafe-call": "warn",
  "@typescript-eslint/no-unsafe-return": "warn",
  "@typescript-eslint/no-unnecessary-condition": "warn",
  "@typescript-eslint/no-unnecessary-type-assertion": "warn",
  "@typescript-eslint/no-unnecessary-type-conversion": "warn",
  "@typescript-eslint/no-unnecessary-boolean-literal-compare": "warn",
  "@typescript-eslint/restrict-template-expressions": "warn",
  "@typescript-eslint/use-unknown-in-catch-callback-variable": "warn",
  "@typescript-eslint/no-confusing-void-expression": "warn",
  "@typescript-eslint/no-non-null-assertion": "warn",
  "@typescript-eslint/no-misused-spread": "warn",
  "@typescript-eslint/no-redundant-type-constituents": "warn",
  "@typescript-eslint/no-deprecated": "warn",
  "@typescript-eslint/require-await": "warn"
};

/** 排版类规则关闭：统一格式应交给 Prettier / 编辑器，落在这里只产生噪音。 */
const formattingRulesOff = {
  "vue/max-attributes-per-line": "off",
  "vue/singleline-html-element-content-newline": "off",
  "vue/multiline-html-element-content-newline": "off",
  "vue/html-indent": "off",
  "vue/html-closing-bracket-newline": "off",
  "vue/html-self-closing": "off",
  "vue/attributes-order": "off",
  "vue/first-attribute-linebreak": "off"
};

export default [
  {
    ignores: [
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/node_modules/**",
      "**/*.test.ts",
      // 由 templates:import-bigdataview 生成，第三方原样代码，不参与本仓库规范
      ".tmp/**",
      "mock/templates/html/**",
      // 注入到第三方模板里的浏览器垫片（原样字符串交付，不做转译）
      "apps/workbench/template-shims/**",
      // 构建产物快照
      "release/**",
      "**/*.d.ts"
    ]
  },
  js.configs.recommended,
  // strictTypeChecked 默认全局生效，会把 .js / .mjs 也拖进类型检查；
  // 这里显式收敛到 TS/Vue，否则 lint 直接崩在 apps/runtime/screenflex.js。
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: typedFiles
  })),
  ...vue.configs["flat/recommended"],
  {
    files: typedFiles,
    languageOptions: {
      parserOptions: typeAwareParserOptions
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { "prefer": "type-imports" }],
      "vue/multi-word-component-names": "off",
      ...formattingRulesOff,
      ...debtRules
    }
  },
  {
    // .vue 必须由 vue-eslint-parser 包住 TS parser，否则类型信息规则失效
    files: ["**/*.vue"],
    languageOptions: {
      parserOptions: {
        ...typeAwareParserOptions,
        parser: tseslint.parser
      }
    }
  },
  {
    // Node 侧脚本 / 构建配置：提供最小全局变量，避免 no-undef 误报
    files: ["**/*.config.{js,ts,mjs}", "**/vite-*.ts", "scripts/**/*.mjs", "**/*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        console: "readonly",
        Buffer: "readonly",
        __dirname: "readonly",
        URL: "readonly",
        fetch: "readonly"
      }
    },
    rules: {
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off"
    }
  }
];
