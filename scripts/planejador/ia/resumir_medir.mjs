#!/usr/bin/env node
/**
 * Resumo da avaliação do Medir sozinho (o JSON de planejador/testes/medirSozinhoAvaliacao.test.ts): por ferramenta,
 * quantos pontos foram sugeridos (confiança ≥ 0,45), quantos certos e quantos errados aceitos, e o acerto real de
 * cada nível de semelhança ("alta" ≥ 0,75, "moderada" 0,45 a 0,75).
 * Certo: erro < 5 mm OU < 0,1 do raio da cabeça do gabarito. Nos pontos de eixo, o erro é a distância perpendicular
 * à linha do gabarito; nas bordas da cabeça, a distância ao círculo do gabarito (a posição ao longo da linha ou do
 * contorno é convenção de quem marca). O centro da cabeça sai à parte (--cabeca).
 * Uso: node scripts/planejador/ia/resumir_medir.mjs avaliacao.json [--marcos]
 */
import { readFileSync } from 'node:fs'
const [arq, ...op] = process.argv.slice(2)
const j = JSON.parse(readFileSync(arq, 'utf8'))
const alvos = Object.fromEntries((j.alvos ?? []).map((a) => [a.id, a]))
const raio = (a) => {
  const m = a?.marcos ?? {}
  return m.cabecaA && m.cabecaB ? Math.hypot(m.cabecaA.x - m.cabecaB.x, m.cabecaA.y - m.cabecaB.y) / 2 : NaN
}
const por = new Map()
for (const l of j.linhas) {
  if (l.tipo !== 'outros') continue
  const emCurva = l.emLinha || l.emContorno
  const err = emCurva ? l.perpMm : l.errMm
  const errPx = emCurva ? l.perpPx : l.errPx
  const R = raio(alvos[l.alvo])
  const certo = Number.isFinite(err) ? err < 5 : Number.isFinite(R) ? errPx < 0.1 * R : false
  const certoR = Number.isFinite(R) && errPx < 0.1 * R
  const s = por.get(l.ferramenta) ?? { n: 0, sug: 0, certos: 0, errados: 0, grossos: 0, alta: [0, 0], mod: [0, 0], marcos: {} }
  s.n++
  const sug = l.p && l.conf >= 0.45
  const ok = certo || certoR
  if (sug) {
    s.sug++
    if (ok) s.certos++; else { s.errados++; if (!(err < 10)) s.grossos++ }
    const b = l.conf >= 0.75 ? s.alta : s.mod
    b[0]++; if (ok) b[1]++
  }
  const mk = (s.marcos[l.marco] ??= { n: 0, sug: 0, certos: 0, errs: [] })
  mk.n++; if (sug) { mk.sug++; if (ok) mk.certos++; mk.errs.push(err) }
  por.set(l.ferramenta, s)
}
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-')
console.log('| Ferramenta | Pontos | Sugeridos | Certos | Errados aceitos (≥ 5 mm) | Grossos (≥ 10 mm) | "alta": certos | "moderada": certos |')
console.log('|---|---|---|---|---|---|---|---|')
for (const [f, s] of por) console.log(`| ${f} | ${s.n} | ${s.sug} (${pct(s.sug, s.n)}) | ${s.certos} | ${s.errados} | ${s.grossos} | ${s.alta[1]} de ${s.alta[0]} | ${s.mod[1]} de ${s.mod[0]} |`)
if (op.includes('--marcos')) for (const [f, s] of por) {
  console.log(`\n${f}`)
  for (const [m, x] of Object.entries(s.marcos)) console.log(`  ${m.padEnd(10)} ${x.sug}/${x.n} sugeridos, ${x.certos} certos; erros ${x.errs.map((e) => e.toFixed(1)).join(' ')}`)
}

if (op.includes('--cabeca')) {
  console.log('\n| Ferramenta | Caso | Lado | Centro (mm) | Centro (raios) | Raio / gabarito | Semelhança |')
  console.log('|---|---|---|---|---|---|---|')
  const L = {}
  for (const l of j.linhas) if (l.tipo === 'outros') (L[`${l.ferramenta}|${l.alvo}`] ??= {})[l.marco] = l
  for (const [k, m] of Object.entries(L)) for (const [x, y] of [['cabecaA', 'cabecaB'], ['cabecaCA', 'cabecaCB']]) {
    const A = m[x], B = m[y]
    if (!A?.p || !B?.p || A.conf < 0.45) continue
    const [f, a] = k.split('|'), mm = alvos[a].mmPx
    const gc = { x: (A.gab.x + B.gab.x) / 2, y: (A.gab.y + B.gab.y) / 2 }, gr = Math.hypot(A.gab.x - B.gab.x, A.gab.y - B.gab.y) / 2
    const pc = { x: (A.p.x + B.p.x) / 2, y: (A.p.y + B.p.y) / 2 }, pr = Math.hypot(A.p.x - B.p.x, A.p.y - B.p.y) / 2
    const e = Math.hypot(pc.x - gc.x, pc.y - gc.y)
    console.log(`| ${f} | ${a} | ${x === 'cabecaA' ? 'medido' : 'outro'} | ${(e * mm).toFixed(1)} | ${(e / gr).toFixed(2)} | ${(pr / gr).toFixed(2)} | ${A.conf >= 0.75 ? 'alta' : 'moderada'} |`)
  }
}
