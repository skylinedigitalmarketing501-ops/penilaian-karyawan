import { defineConfig } from 'vite'
import { buildOffline } from './pwa/build-offline.js'

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0 },
  plugins: [buildOffline(), {
    name: 'production-content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        return [{
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
              "font-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; " +
              "object-src 'none'; base-uri 'none'; form-action 'none'"
          },
          injectTo: 'head-prepend'
        }]
      }
    }
  }]
})
