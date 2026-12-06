interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_SUBSCRIPTION_PRICE_LABEL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
