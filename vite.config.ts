import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, minifySync, type Plugin } from 'vite'

// Vite minifies bundled assets only: index.html and files copied from public/ stay as is.
function minifyStaticFiles(): Plugin {
  let outDir = ''
  return {
    name: 'minify-static-files',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html
          .replace(/>\s+</g, '><')
          .replace(/\s{2,}/g, ' ')
          .trim(),
    },
    async closeBundle() {
      const file = join(outDir, 'mockServiceWorker.js')
      const source = await readFile(file, 'utf8').catch(() => null)
      if (source === null) return
      await writeFile(file, minifySync(file, source).code)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), minifyStaticFiles()],
  resolve: {
    alias: { '@': resolve(import.meta.dirname, './src') },
  },
})
