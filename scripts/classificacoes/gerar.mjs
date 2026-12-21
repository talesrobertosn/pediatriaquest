#!/usr/bin/env node
/**
 * Classificações (Tales, 08/12/2026): valida conteudo/classificacoes/*.json, liga cada classificação às questões
 * que a citam (enunciado, alternativas e comentário) e escreve os arquivos que o site lê:
 *   public/classificacoes/indice.json          lista para o índice (sem o texto inteiro)
 *   public/classificacoes/dados/<id>.json      a ficha completa, com as questões ligadas
 *   public/classificacoes/questoes/<área>.json questão → classificações citadas (para o bloco embaixo do comentário)
 * Uso: node scripts/classificacoes/gerar.mjs [--checar]   (--checar só valida e não escreve)
 * Roteiro: docs/classificacoes/ROTEIRO.md
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = new URL('../../', import.meta.url).pathname
const FONTE = join(RAIZ, 'conteudo/classificacoes')
const SAIDA = join(RAIZ, 'public/classificacoes')
const ACERVO = join(RAIZ, 'public/acervo')
const checar = process.argv.includes('--checar')

export const REGIOES = {
  ombro: 'Ombro e úmero', cotovelo: 'Cotovelo e antebraço', mao: 'Mão e punho', coluna: 'Coluna',
  pelve: 'Pelve e acetábulo', quadril: 'Quadril e fêmur proximal', joelho: 'Joelho e tíbia', pe: 'Pé e tornozelo',
  crianca: 'Criança', geral: 'Princípios', patologias: 'Patologias',
}

const erros = []
const erro = (id, msg) => erros.push(`${id}: ${msg}`)
const texto = (v) => typeof v === 'string' && v.trim().length > 0

/** Proibidos no texto do site (docs/REGRAS-CONTEUDO.md, seção 6). */
const PROIBIDO = [[/—|–/, 'travessão'], [/(^|[^*])\*[^*\s][^*]*\*(?!\*)/, 'itálico'], [/\bPDF\b/, 'menção a PDF'], [/\b(SBCM|SIMÃO)\b/, 'sigla proibida']]
function varrerTexto(id, onde, valor) {
  if (typeof valor === 'string') {
    for (const [re, nome] of PROIBIDO) if (re.test(valor)) erro(id, `${nome} em ${onde}`)
  } else if (Array.isArray(valor)) valor.forEach((v, i) => varrerTexto(id, `${onde}[${i}]`, v))
  else if (valor && typeof valor === 'object') for (const [k, v] of Object.entries(valor)) if (k !== 'padroes') varrerTexto(id, `${onde}.${k}`, v)
}

function validar(c) {
  const id = c.id ?? '(sem id)'
  for (const campo of ['id', 'nome', 'regiao', 'publico', 'oQue', 'trilha', 'chamada']) if (!texto(c[campo])) erro(id, `falta ${campo}`)
  if (!/^[a-z0-9-]+$/.test(c.id ?? '')) erro(id, 'id deve ter só minúsculas, números e hífen')
  if (!REGIOES[c.regiao]) erro(id, `região desconhecida: ${c.regiao}`)
  if (!['adulto', 'crianca'].includes(c.publico)) erro(id, `público inválido: ${c.publico}`)
  if (!Array.isArray(c.padroes) || !c.padroes.length) erro(id, 'falta padroes')
  for (const p of c.padroes ?? []) { try { new RegExp(p, 'iu') } catch { erro(id, `padrão inválido: ${p}`) } }
  if (!Array.isArray(c.tipos) || c.tipos.length < 2) erro(id, 'precisa de 2 tipos ou mais')
  const rotulos = new Set()
  for (const t of c.tipos ?? []) {
    if (!texto(t.rotulo) || !texto(t.curto) || !texto(t.ve)) erro(id, `tipo incompleto: ${t.rotulo}`)
    if (rotulos.has(t.rotulo)) erro(id, `tipo repetido: ${t.rotulo}`)
    rotulos.add(t.rotulo)
    if (!(t.gravidade >= 1 && t.gravidade <= 4)) erro(id, `gravidade de 1 a 4 no tipo ${t.rotulo}`)
  }
  if (!Array.isArray(c.livros) || !c.livros.length) erro(id, 'precisa de ao menos um livro com figura')
  const pasta = join(SAIDA, c.id ?? '')
  const figura = (nome, onde) => { if (!existsSync(join(pasta, nome))) erro(id, `figura inexistente em ${onde}: ${nome}`) }
  for (const l of c.livros ?? []) {
    if (!texto(l.chave) || !texto(l.nome) || !texto(l.fonte) || !texto(l.inteira)) erro(id, `livro incompleto: ${l.nome}`)
    if (l.inteira) figura(l.inteira, `${l.chave}.inteira`)
    for (const campo of ['tipos', 'teste', 'dicas']) {
      for (const [r, v] of Object.entries(l[campo] ?? {})) {
        if (!rotulos.has(r)) erro(id, `${l.chave}.${campo} cita tipo inexistente: ${r}`)
        if (campo !== 'dicas') figura(v, `${l.chave}.${campo}.${r}`)
      }
    }
  }
  for (const g of c.grupos ?? []) for (const r of g.tipos ?? []) if (!rotulos.has(r)) erro(id, `grupo ${g.nome} cita tipo inexistente: ${r}`)
  if (c.conduta) {
    const ps = c.conduta.perguntas ?? []
    const combos = ps.reduce((acc, p) => acc.flatMap((a) => p.opcoes.map((o) => (a ? `${a}-${o.valor}` : o.valor))), [''])
    for (const k of combos) if (!c.conduta.respostas?.[k]) erro(id, `conduta sem resposta para ${k}`)
  }
  for (const e of c.extras ?? []) for (const f of e.figuras ?? []) figura(f.img, `extras.${e.titulo}`)
  if (c.resumo && !existsSync(join(RAIZ, 'conteudo/biblioteca', `${c.resumo}.md`))) erro(id, `resumo inexistente: ${c.resumo}`)
  varrerTexto(id, 'ficha', { ...c, padroes: undefined })
}

/** Texto pesquisável de cada questão: enunciado, alternativas e comentário. */
function carregarQuestoes() {
  const questoes = []
  for (const arq of readdirSync(join(ACERVO, 'temas')).filter((f) => f.endsWith('.json'))) {
    const tema = JSON.parse(readFileSync(join(ACERVO, 'temas', arq), 'utf8'))
    let comentarios = {}
    const ca = join(ACERVO, 'comentarios', arq)
    if (existsSync(ca)) comentarios = JSON.parse(readFileSync(ca, 'utf8'))
    for (const q of tema.questoes ?? []) {
      const c = comentarios[q.id]
      const partes = [q.enunciado, ...(q.alternativas ?? []).map((a) => a.texto)]
      if (c) partes.push(c.conceito, c.correta, ...(Array.isArray(c.incorretas) ? c.incorretas : []))
      questoes.push({ id: q.id, prova: q.prova ?? '', ano: q.ano ?? null, enunciado: q.enunciado ?? '', noEnunciado: [q.enunciado, ...(q.alternativas ?? []).map((a) => a.texto)].join('\n'), tudo: partes.filter(Boolean).join('\n') })
    }
  }
  return questoes
}

const resumoDoEnunciado = (s) => {
  const limpo = s.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
  return limpo.length > 170 ? `${limpo.slice(0, 167).replace(/\s+\S*$/, '')}...` : limpo
}

const fichas = readdirSync(FONTE).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const c = JSON.parse(readFileSync(join(FONTE, f), 'utf8'))
  if (`${c.id}.json` !== f) erro(f, `o nome do arquivo deve ser ${c.id}.json`)
  return c
})
fichas.forEach(validar)
const gratis = fichas.filter((c) => c.gratis).length
if (gratis > 10) erro('geral', `${gratis} grátis: o máximo combinado com o Tales é 10`)

if (erros.length) {
  console.error(`Classificações com problema (${erros.length}):\n  ${erros.join('\n  ')}`)
  process.exit(1)
}

const questoes = carregarQuestoes()
const porQuestao = {}
const ligadas = new Map()
for (const c of fichas) {
  const res = c.padroes.map((p) => new RegExp(p, 'iu'))
  // Primeiro as que citam no enunciado (a questão É sobre a classificação), depois as que só citam no comentário.
  const achadas = questoes.filter((q) => res.some((r) => r.test(q.tudo)))
    .map((q) => ({ q, central: res.some((r) => r.test(q.noEnunciado)) }))
    .sort((a, b) => Number(b.central) - Number(a.central) || (b.q.ano ?? 0) - (a.q.ano ?? 0))
  ligadas.set(c.id, achadas.map(({ q, central }) => ({ id: q.id, prova: q.prova, ano: q.ano, enunciado: resumoDoEnunciado(q.enunciado), central })))
  for (const { q, central } of achadas) (porQuestao[q.id] ??= []).push({ id: c.id, nome: c.nome, gratis: Boolean(c.gratis), central })
}

/** Capa do índice: um tipo recortado limpo (o do meio, do primeiro livro com recortes); `capa` na ficha escolhe outra. */
function capaDe(c) {
  if (c.capa) return `${c.id}/${c.capa}`
  const livro = c.livros.find((l) => l.tipos && Object.keys(l.tipos).length)
  if (!livro) return `${c.id}/${c.livros[0].inteira}`
  const arqs = c.tipos.map((t) => livro.tipos[t.rotulo]).filter(Boolean)
  return `${c.id}/${arqs[Math.floor((arqs.length - 1) / 2)]}`
}

const indice = fichas.map((c) => ({
  id: c.id, nome: c.nome, regiao: c.regiao, publico: c.publico, gratis: Boolean(c.gratis), oQue: c.oQue,
  tipos: c.tipos.length, gravidades: c.tipos.map((t) => t.gravidade), questoes: ligadas.get(c.id).length,
  livros: c.livros.map((l) => l.nome), capa: capaDe(c),
  busca: [c.nome, c.oQue, c.trilha, REGIOES[c.regiao], ...(c.sinonimos ?? [])].join(' '),
}))

const resumo = `${fichas.length} classificações (${gratis} grátis), ${Object.keys(porQuestao).length} questões ligadas`
if (checar) {
  console.log(`Classificações em ordem: ${resumo}.`)
  process.exit(0)
}

mkdirSync(join(SAIDA, 'dados'), { recursive: true })
rmSync(join(SAIDA, 'questoes'), { recursive: true, force: true })
mkdirSync(join(SAIDA, 'questoes'), { recursive: true })
writeFileSync(join(SAIDA, 'indice.json'), `${JSON.stringify({ regioes: REGIOES, classificacoes: indice })}\n`)
for (const c of fichas) writeFileSync(join(SAIDA, 'dados', `${c.id}.json`), `${JSON.stringify({ ...c, questoes: ligadas.get(c.id) })}\n`)
const porArea = {}
for (const [q, lista] of Object.entries(porQuestao)) (porArea[q.replace(/-\d+[a-z]?$/, '')] ??= {})[q] = lista
for (const [area, mapa] of Object.entries(porArea)) writeFileSync(join(SAIDA, 'questoes', `${area}.json`), `${JSON.stringify(mapa)}\n`)
console.log(`Classificações geradas: ${resumo}.`)
