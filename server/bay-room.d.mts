import type { ViteDevServer } from 'vite'
export function attachBay(server: ViteDevServer['httpServer'], connect?: () => import('node:sqlite').DatabaseSync): void
