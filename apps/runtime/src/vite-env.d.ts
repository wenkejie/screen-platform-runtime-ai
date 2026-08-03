/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_HOME_DASHBOARD_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
