/*
 * Service worker do planejador (/planejamento-cirurgico/): deixa o aplicativo e os casos já abertos
 * funcionarem sem internet. Só guarda cópias neste aparelho; nada é enviado a servidor nenhum.
 * As radiografias que a pessoa abre do próprio aparelho nunca passam por aqui (ficam na memória da página).
 *
 * - Páginas: rede primeiro; sem conexão, a cópia guardada (o app abre como da última vez).
 * - assets/ (nome com hash, nunca muda): cache primeiro. Na instalação já guarda os do app.
 * - Radiografias de exemplo, moldes e catálogos (casos/, implantes/, catalogos/, ossos/, posteres/):
 *   a cópia guardada responde na hora e a rede a renova; só ficam os que a pessoa já abriu.
 * - Outros domínios e o resto do site: não passam por aqui (escopo /planejamento-cirurgico/).
 */
const VERSAO = 'oq-planejador-v1'
const VALIDADE_ASSETS = 45 * 24 * 3600 * 1000
const PASTAS = ['casos/', 'implantes/', 'catalogos/', 'ossos/', 'posteres/', 'favicon.svg']

self.addEventListener('install', (evento) => {
  self.skipWaiting()
  // o app e os arquivos que a página dele pede logo de saída
  evento.waitUntil((async () => {
    const cache = await caches.open(VERSAO)
    const resposta = await fetch('app/', { cache: 'no-cache' })
    if (!resposta.ok) return
    await cache.put('app/', resposta.clone())
    const html = await resposta.text()
    const arquivos = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => m[1])
    await Promise.all(arquivos.map((a) => cache.add(a).catch(() => undefined)))
  })().catch(() => undefined))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome.startsWith('oq-planejador') && nome !== VERSAO) await caches.delete(nome)
    await self.clients.claim()
    await podarAssetsAntigos().catch(() => undefined)
  })())
})

async function podarAssetsAntigos() {
  const cache = await caches.open(VERSAO)
  const agora = Date.now()
  for (const pedido of await cache.keys()) {
    if (!new URL(pedido.url).pathname.includes('/assets/')) continue
    const resposta = await cache.match(pedido)
    const data = Date.parse(resposta?.headers.get('date') ?? '')
    if (Number.isFinite(data) && agora - data > VALIDADE_ASSETS) await cache.delete(pedido)
  }
}

function guardar(evento, cache, pedido, resposta) {
  if (resposta.ok && resposta.type === 'basic') evento.waitUntil(cache.put(pedido, resposta.clone()).catch(() => undefined))
  return resposta
}

async function redePrimeiro(evento) {
  const pedido = evento.request
  const cache = await caches.open(VERSAO)
  try {
    return guardar(evento, cache, pedido, await fetch(pedido))
  } catch (erro) {
    const salva = (await cache.match(pedido, { ignoreSearch: true })) ?? (await cache.match('app/'))
    if (salva) return salva
    throw erro
  }
}

async function cachePrimeiro(evento) {
  const pedido = evento.request
  const cache = await caches.open(VERSAO)
  const salva = await cache.match(pedido)
  if (salva) return salva
  return guardar(evento, cache, pedido, await fetch(pedido))
}

async function copiaEnquantoRenova(evento) {
  const pedido = evento.request
  const cache = await caches.open(VERSAO)
  const salva = await cache.match(pedido)
  const daRede = fetch(pedido).then((resposta) => guardar(evento, cache, pedido, resposta))
  if (!salva) return daRede
  evento.waitUntil(daRede.catch(() => undefined))
  return salva
}

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET') return
  const url = new URL(pedido.url)
  if (url.origin !== self.location.origin) return
  const escopo = new URL(self.registration.scope).pathname
  if (!url.pathname.startsWith(escopo)) return
  const caminho = url.pathname.slice(escopo.length)
  if (caminho.startsWith('assets/')) evento.respondWith(cachePrimeiro(evento))
  else if (pedido.mode === 'navigate') evento.respondWith(redePrimeiro(evento))
  else if (PASTAS.some((p) => caminho.startsWith(p)) && pedido.cache !== 'no-store' && pedido.cache !== 'reload') evento.respondWith(copiaEnquantoRenova(evento))
})
