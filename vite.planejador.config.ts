/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, sep } from 'node:path'
import { copyFileSync, createReadStream, existsSync, mkdirSync, realpathSync, readdirSync, statSync, writeFileSync } from 'node:fs'

/**
 * "Rede no aparelho" do Medir sozinho (src/planejador/v2/motor/rede.ts) no servidor de DESENVOLVIMENTO, só com
 * VITE_REDE_LOCAL=1: serve em /planejamento-cirurgico/modelos/ (o mesmo caminho do site) a pasta REDE_PASTA (fora do
 * repositório), com o modelo (pelve-ccby-ep39.int8.onnx) e o onnxruntime-web em ort/. Só GET, só de localhost.
 */
function redeLocal(): Plugin {
  const pasta = process.env.REDE_PASTA
  return {
    name: 'oq-rede-local',
    apply: 'serve',
    configureServer(server) {
      if (process.env.VITE_REDE_LOCAL !== '1' || !pasta) return
      const raizRede = realpathSync(pasta)
      const tipos: Record<string, string> = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm', onnx: 'application/octet-stream' }
      server.middlewares.use('/planejamento-cirurgico/modelos/', (req, res) => {
        const host = req.headers.host ?? ''
        if (req.method !== 'GET' || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) { res.statusCode = 403; res.end(); return }
        const nome = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\/+/, '')
        // o caminho lógico tem de ficar dentro da pasta (sem ".."); links simbólicos postos por quem roda valem
        const arq = resolve(raizRede, nome)
        const ext = arq.split('.').pop() ?? ''
        let ok = false
        try { ok = arq.startsWith(raizRede + sep) && !!tipos[ext] && statSync(arq).isFile() } catch { ok = false }
        if (!ok) { res.statusCode = 404; res.end(); return }
        res.setHeader('Content-Type', tipos[ext])
        res.setHeader('Cache-Control', 'no-store')
        createReadStream(arq).pipe(res)
      })
    },
  }
}

/**
 * O onnxruntime-web da rede do Medir sozinho, no BUILD: copia do node_modules (versão travada no package-lock) para
 * dist/planejamento-cirurgico/modelos/ort/ só os três arquivos que o worker usa (WASM, uma thread). O modelo em si
 * não está no repositório: o workflow de publicação baixa da release e confere o SHA-256. Carregados só quando a
 * pessoa toca em Medir sozinho numa pelve AP (rede.worker.ts), nunca no carregamento da página.
 */
const ARQUIVOS_ORT = ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']
function ortNoBuild(): Plugin {
  return {
    name: 'oq-ort-build',
    apply: 'build',
    writeBundle(op) {
      const origem = resolve(__dirname, 'node_modules/onnxruntime-web/dist')
      const destino = resolve(op.dir ?? resolve(__dirname, 'dist/planejamento-cirurgico'), 'modelos/ort')
      if (!ARQUIVOS_ORT.every((a) => existsSync(resolve(origem, a)))) {
        this.warn('onnxruntime-web ausente em node_modules: o Medir sozinho fica sem a rede (segue com o motor clássico).')
        return
      }
      mkdirSync(destino, { recursive: true })
      for (const a of ARQUIVOS_ORT) copyFileSync(resolve(origem, a), resolve(destino, a))
    },
  }
}

/** A galeria usa cópias pequenas, nunca o arquivo usado para medir. O SW já atende a pasta casos/. */
function miniaturasDoCatalogo(): Plugin {
  return {
    name: 'oq-miniaturas-planejador',
    apply: 'build',
    async writeBundle(op) {
      const { createCanvas, loadImage } = await import('@napi-rs/canvas')
      const origem = resolve(raiz, 'public/casos')
      const destino = resolve(op.dir!, 'casos/miniaturas')
      mkdirSync(destino, { recursive: true })
      for (const arquivo of readdirSync(origem).filter(a => /\.(jpe?g|png|webp)$/i.test(a))) {
        const im = await loadImage(resolve(origem, arquivo))
        const escala = Math.min(1, 320 / im.width, 480 / im.height)
        const cv = createCanvas(Math.max(1, Math.round(im.width * escala)), Math.max(1, Math.round(im.height * escala)))
        const ctx = cv.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(im, 0, 0, cv.width, cv.height)
        writeFileSync(resolve(destino, arquivo + '.webp'), cv.toBuffer('image/webp', 74))
      }
    },
  }
}

/**
 * OrtoQuestões Surgical Planner (lançamento reservado, 10/12/2026).
 * Build próprio, separado do site: não entra no código inicial, no orçamento de chunks nem na
 * pré-carga das páginas do OrtoQuestões. Sai em dist/planejamento-cirurgico/ depois do build
 * principal (npm run build). Páginas: a apresentação (leve, sem three.js), o aplicativo (app/, a v2), a versão
 * anterior (antigo/) e novo/, que só redireciona para app/.
 * As duas levam <meta name="robots" content="noindex"> e não entram no sitemap.
 */
const raiz = resolve(__dirname, 'planejador')
export default defineConfig({
  root: raiz,
  base: '/planejamento-cirurgico/',
  publicDir: resolve(raiz, 'public'),
  plugins: [react(), redeLocal(), ortNoBuild(), miniaturasDoCatalogo()],
  server: {
    proxy: process.env.VITE_ROMA_LOCAL === '1' ? {
      '^/planejamento-cirurgico/__roma/(health|process)$': {
        target: 'http://127.0.0.1:8000',
        rewrite: path => path.replace('/planejamento-cirurgico/__roma/', '/'),
        bypass(req) {
          const host = req.headers.host
          if (!host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
              (req.method === 'POST' && req.headers.origin !== 'http://' + host) ||
              !['GET', 'POST'].includes(req.method ?? '')) return false
        },
        configure(proxy) {
          proxy.on('proxyReq', req => {
            for (const h of ['cookie', 'authorization', 'x-api-key', 'referer', 'origin']) req.removeHeader(h)
            req.setHeader('X-OQ-RoMa', 'local')
          })
        },
      },
    } : undefined,
    port: 5212, strictPort: true, fs: { allow: [__dirname] } },
  build: {
    outDir: resolve(__dirname, 'dist/planejamento-cirurgico'),
    emptyOutDir: true,
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: { apresentacao: resolve(raiz, 'index.html'), app: resolve(raiz, 'app/index.html'), antigo: resolve(raiz, 'antigo/index.html'), novo: resolve(raiz, 'novo/index.html') },
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (id.includes('node_modules/three/')) return 'three'
          if (id.includes('node_modules/pdfjs-dist/')) return 'pdfjs'
        },
      },
    },
  },
  test: { root: __dirname, include: ['planejador/testes/**/*.test.ts'], environment: 'node' },
})
