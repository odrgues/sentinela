/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  // 'desligada' no `npm run dev:api` (arquivo .env.api)
  readonly VITE_API_DE_MENTIRA?: string
  // 'ligada' no site publicado enquanto a API está desligada (arquivo .env.production)
  readonly VITE_SO_DEMONSTRACAO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
