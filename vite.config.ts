import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const rootDir = dirname(fileURLToPath(import.meta.url))

// The published agent artifacts include the store's data files and the shared
// capability module, so the published site-actions (public/site-actions.js)
// run against exactly the same data and code as the in-page assistant.
// Sources stay in src/ (the single source of truth); this plugin copies them
// to the site root at build time.
const PUBLISHED_ASSETS: Array<[string, string]> = [
  ['src/data/catalogue.json', 'catalogue.json'],
  ['src/data/faq.json', 'faq.json'],
  ['src/lib/capabilities.mjs', 'lib/capabilities.mjs'],
]

function publishAgentAssets(): Plugin {
  return {
    name: 'publish-agent-assets',
    closeBundle() {
      for (const [from, to] of PUBLISHED_ASSETS) {
        const dest = resolve(rootDir, 'dist', to)
        mkdirSync(dirname(dest), { recursive: true })
        copyFileSync(resolve(rootDir, from), dest)
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const hit = PUBLISHED_ASSETS.find(([, to]) => req.url === `/${to}`)
        if (hit) {
          res.setHeader(
            'Content-Type',
            hit[1].endsWith('.json') ? 'application/json' : 'text/javascript',
          )
          res.end(readFileSync(resolve(rootDir, hit[0])))
          return
        }
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), publishAgentAssets()],
})
