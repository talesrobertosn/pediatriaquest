import assert from 'node:assert/strict'
import { build } from 'esbuild'
import vm from 'node:vm'

const { outputFiles } = await build({ entryPoints: ['src/componentes/admin/sinais.ts'], bundle: true, write: false, platform: 'node', format: 'cjs' })
const module = { exports: {} }
vm.runInNewContext(outputFiles[0].text, { module })
const { indicacaoEmDestaque, indexarSinais, planosEmDestaque, shortsEmDestaque, classeSinais } = module.exports
const agora = Date.parse('2026-11-10T03:10:00Z') // 00h10 em São Paulo: ontem ainda pode estar nas 24 h.
const hora = 3_600_000
const iso = ms => new Date(ms).toISOString()
for (const horas of [0, 1, 23, 23.999]) assert.equal(indicacaoEmDestaque(iso(agora - horas*hora), agora), true)
for (const valor of [null, undefined, '', 'inválido', iso(agora + 1), iso(agora - 24*hora), iso(agora - 25*hora)]) {
  assert.equal(indicacaoEmDestaque(valor, agora), false, String(valor))
}
const plano = { id_usuario: 'ambos', planos_vezes: 2, planos_ultima: iso(agora - hora) }
const mapa = indexarSinais([plano], [{ id_usuario: 'ambos', indicacao_ultima: iso(agora - 2*hora) }, { id_usuario: 'somente-indicacao', indicacao_ultima: iso(agora - hora) }])
assert.equal(mapa.get('ambos').planos_vezes, 2)
assert.equal(planosEmDestaque(mapa.get('ambos').planos_ultima, agora), true)
assert.equal(indicacaoEmDestaque(mapa.get('ambos').indicacao_ultima, agora), true)
assert.equal(mapa.get('somente-indicacao').planos_vezes, 0)
assert.equal(plano.indicacao_ultima, undefined, 'Não modifica a resposta anterior da RPC')
assert.equal(indexarSinais([plano], []).get('ambos').indicacao_ultima, undefined, 'A atualização não guarda destaque vencido')
// Shorts (26/11/2026): rosa por 12 h desde o último uso, junto com o azul do Indique e ganhe.
for (const horas of [0, 1, 11.9]) assert.equal(shortsEmDestaque(iso(agora - horas*hora), agora), true)
for (const horas of [12, 13, 30]) assert.equal(shortsEmDestaque(iso(agora - horas*hora), agora), false)
assert.equal(shortsEmDestaque(null, agora), false)
const comShorts = indexarSinais([plano], [{ id_usuario: 'ambos', indicacao_ultima: iso(agora - 2*hora) }], [{ id_usuario: 'ambos', shorts_ultima: iso(agora - hora), shorts_hoje: 4 }, { id_usuario: 'so-shorts', shorts_ultima: iso(agora - 3*hora), shorts_hoje: 0 }])
assert.equal(classeSinais(comShorts.get('ambos'), agora), 'a3-indicacao a3-shorts')
assert.equal(classeSinais(comShorts.get('so-shorts'), agora), 'a3-shorts')
assert.equal(comShorts.get('ambos').shorts_hoje, 4)
console.log('Indicação no admin: 24 h corridas, virada do dia, expiração, datas inválidas e coexistência com planos OK')

const videoPagina = '/videos/coluna-toracolombar · assistindo capítulo 10'
const video = { id_usuario: 'ambos', videos_ultima: iso(agora - hora), videos_pagina: videoPagina }
const comVideos = indexarSinais([plano], [{ id_usuario: 'ambos', indicacao_ultima: iso(agora - hora) }],
  [{ id_usuario: 'ambos', shorts_ultima: iso(agora - hora), shorts_hoje: 4 }], [video, { ...video, id_usuario: 'so-videos' }])
assert.equal(classeSinais(comVideos.get('ambos'), agora), 'a3-indicacao a3-shorts a3-videos')
assert.equal(classeSinais(comVideos.get('so-videos'), agora), 'a3-videos')
assert.equal(classeSinais(comVideos.get('so-videos'), agora + 11 * hora), '')
assert.equal(comVideos.get('so-videos').videos_pagina, videoPagina)

// A rota simples é uma visita. Só o player em reprodução identifica o capítulo.
const atividade = await build({ stdin: {
  contents: `
    export * from './src/videoaulas/atividade'
    export { rotuloPagina } from './src/componentes/admin/formatos'
  `,
  resolveDir: process.cwd(),
}, bundle: true, write: false, platform: 'node', format: 'cjs' })
const moduloAtividade = { exports: {} }
vm.runInNewContext(atividade.outputFiles[0].text, { module: moduloAtividade, window: new EventTarget(), Event })
const { aoMudarReproducao, paginaComReproducao, sinalizarReproducao, rotuloPagina } = moduloAtividade.exports
const rota = '/videos/coluna-toracolombar'
let sinais = 0
const parar = aoMudarReproducao(() => sinais++)
assert.equal(paginaComReproducao(rota), rota)
assert.equal(rotuloPagina('/videos'), 'Videoteca')
sinalizarReproducao('coluna-toracolombar', 10)
sinalizarReproducao('coluna-toracolombar', 10)
assert.equal(sinais, 1)
assert.equal(paginaComReproducao(rota), videoPagina)
assert.equal(paginaComReproducao('/videos/outro'), '/videos/outro')
assert.equal(rotuloPagina(videoPagina), 'Vídeo: Fraturas da coluna toracolombar (assistindo capítulo 10)')
sinalizarReproducao('coluna-toracolombar', null)
assert.equal(paginaComReproducao(rota), rota)
assert.equal(sinais, 2)
parar()
console.log('Vídeos no admin: visita, reprodução, capítulo, coexistência e expiração OK')

// Ultrassom: a entrada e o simulador carregando são visitas comuns.
const bundleUltrassom = await build({ stdin: {
  contents: `
    export * from './src/ultrassom/atividade'
    export { rotuloPagina, pedacosAtividade } from './src/componentes/admin/formatos'
  `,
  resolveDir: process.cwd(),
}, bundle: true, write: false, platform: 'node', format: 'cjs' })
const moduloUltrassom = { exports: {} }
vm.runInNewContext(bundleUltrassom.outputFiles[0].text, { module: moduloUltrassom, window: new EventTarget(), Event })
const us = moduloUltrassom.exports
const rotaUltrassom = '/ultrassom/quadril-bebe'
const rotaVariante = rotaUltrassom + '/IIc'
const vendo = rotaUltrassom + ' · simulador aberto'
assert.equal(us.paginaComUltrassom(rotaVariante), rotaVariante)
assert.equal(us.rotuloPagina('/ultrassom'), 'Apresentação do ultrassom')
assert.equal(us.rotuloPagina(rotaVariante), 'Ultrassom: Quadril do bebê')
let mudancas = 0
const ouvirUltrassom = us.aoMudarUltrassom(() => mudancas++)
const fechar = us.sinalizarUltrassom('quadril-bebe')
assert.equal(us.paginaComUltrassom(rotaVariante), vendo)
assert.equal(us.paginaComUltrassom('/ultrassom'), '/ultrassom')
assert.equal(us.paginaComUltrassom('/ultrassom/ombro'), '/ultrassom/ombro')
assert.equal(us.rotuloPagina(vendo), 'Vendo ultrassom: Quadril do bebê')
assert.equal(us.pedacosAtividade({ pagina: vendo }).area, 'Quadril do bebê')
fechar()
assert.equal(mudancas, 2)
assert.equal(us.paginaComUltrassom(rotaVariante), rotaVariante)
ouvirUltrassom()

const visitaUltrassom = { id_usuario: 'ambos', ultrassom_ultima: iso(agora - hora) }
const comUltrassom = indexarSinais([plano], [], [], [video], [visitaUltrassom, { ...visitaUltrassom, id_usuario: 'so-ultrassom' }])
assert.equal(classeSinais(comUltrassom.get('ambos'), agora), 'a3-videos a3-ultrassom')
assert.equal(classeSinais(comUltrassom.get('so-ultrassom'), agora), 'a3-ultrassom')
assert.equal(classeSinais(comUltrassom.get('so-ultrassom'), agora + 11 * hora - 1), 'a3-ultrassom')
assert.equal(classeSinais(comUltrassom.get('so-ultrassom'), agora + 11 * hora), '')
assert.equal(comUltrassom.get('so-ultrassom').planos_vezes, 0)
console.log('Ultrassom no admin: simulador aberto, região, encerramento e laranja por 12 h OK')

const ultimaClassificacao = iso(agora - hora)
const visitaClassificacao = { id_usuario: 'ambos', classificacoes_ultima: ultimaClassificacao }
const comClassificacoes = indexarSinais([plano], [], [{ id_usuario: 'ambos', shorts_ultima: ultimaClassificacao, shorts_hoje: 4 }], [], [],
  [visitaClassificacao, { ...visitaClassificacao, id_usuario: 'so-classificacoes' }])
assert.equal(classeSinais(comClassificacoes.get('ambos'), agora), 'a3-shorts a3-classificacoes')
assert.equal(classeSinais(comClassificacoes.get('so-classificacoes'), agora), 'a3-classificacoes')
assert.equal(classeSinais(comClassificacoes.get('so-classificacoes'), agora + 11 * hora - 1), 'a3-classificacoes')
assert.equal(classeSinais(comClassificacoes.get('so-classificacoes'), agora + 11 * hora), '')
