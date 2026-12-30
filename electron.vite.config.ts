import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'"

// Build only: the dev server's hot reload relies on inline scripts and a websocket.
function contentSecurityPolicy(): Plugin {
  return {
    name: 'guac:csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
        injectTo: 'head-prepend'
      }
    ]
  }
}

export default defineConfig({
  main: {},
  // The default is an ES module, which a sandboxed window cannot load.
  preload: { build: { rolldownOptions: { output: { format: 'cjs' } } } },
  renderer: {
    plugins: [react(), contentSecurityPolicy()]
  }
})
