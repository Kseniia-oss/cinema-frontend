interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_PRICE_STANDARD?: string
  readonly VITE_PRICE_PRO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
