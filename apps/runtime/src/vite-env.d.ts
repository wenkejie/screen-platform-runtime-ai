/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HOME_DASHBOARD_ENDPOINT?: string;
  readonly VITE_HOME_DASHBOARD_DATA_SOURCE?: "mock" | "api";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
