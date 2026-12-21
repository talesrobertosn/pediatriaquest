import { describe, expect, it } from 'vitest'
import {
  FONTES, PARAFUSOS, PLACAS, centrosFuros, furosDisponiveis, linkRef, mapaPorOsso, parafusoConv, pedeConferir, placaConv, type Campo,
} from '../../src/planejador/nucleo/implantes/convencionais'

const camposPlaca = ['espessuraMm', 'larguraMm', 'espacamentoMm', 'furos'] as const
const camposParafuso = ['roscaMm', 'almaMm', 'cabecaMm', 'brocaRoscaMm', 'brocaDeslizamentoMm', 'machoMm', 'passoMm', 'comprimentosMm', 'chave'] as const

function confereCampo(c: Campo<unknown>, onde: string) {
  if (c.estado === 'nao-publicado') {
    expect(c.valor, onde).toBeNull()
    return
  }
  expect(c.valor, onde).not.toBeNull()
  expect(c.refs.length, onde + ': sem fonte').toBeGreaterThan(0)
  for (const r of c.refs) {
    expect(FONTES[r.fonte], onde).toBeTruthy()
    expect(r.pagina.length, onde).toBeGreaterThan(0)
  }
  if (c.estado === 'conta') expect(c.nota ?? '', onde + ': conta sem a conta escrita').toMatch(/\d/)
}

describe('catálogo de implantes convencionais', () => {
  it('todo campo de placa tem fonte ou está declarado como não publicado', () => {
    for (const p of PLACAS) {
      for (const k of camposPlaca) confereCampo(p[k], `${p.id}.${k}`)
      if (p.espacoCentralMm) confereCampo(p.espacoCentralMm, `${p.id}.espacoCentralMm`)
      for (let n = 1; n <= 24; n++) confereCampo(p.comprimento(n), `${p.id}.comprimento(${n})`)
    }
  })

  it('todo campo de parafuso tem fonte ou está declarado como não publicado', () => {
    for (const p of PARAFUSOS) {
      for (const k of camposParafuso) confereCampo(p[k], `${p.id}.${k}`)
      for (const k of ['fioGuiaMm', 'roscaParcialMm', 'arruelaMm'] as const) if (p[k]) confereCampo(p[k]!, `${p.id}.${k}`)
    }
  })

  it('comprimentos de placa crescem com o número de furos e cabem nos furos', () => {
    for (const p of PLACAS) {
      const furos = furosDisponiveis(p)
      let antes = 0
      for (const n of furos) {
        const L = p.comprimento(n).valor
        if (L == null) continue
        expect(L, `${p.id} ${n} furos`).toBeGreaterThan(antes)
        antes = L
        const c = centrosFuros(p, n, L)!
        expect(c).toHaveLength(n)
        expect(c[0], `${p.id} ${n}: primeiro furo dentro`).toBeGreaterThan(0)
        expect(c[n - 1], `${p.id} ${n}: último furo dentro`).toBeLessThan(L)
      }
    }
  })

  it('a conta bate com os extremos publicados', () => {
    expect(placaConv('tercoTubo35').comprimento(2).valor).toBe(25)
    expect(placaConv('tercoTubo35').comprimento(12).valor).toBe(145)
    expect(placaConv('recon35reta').comprimento(5).valor).toBe(58)
    expect(placaConv('recon35reta').comprimento(22).valor).toBe(262)
    expect(placaConv('dcp35').comprimento(12).valor).toBe(145)
    expect(placaConv('dcp35').comprimento(6).valor).toBe(73)
    expect(placaConv('lcdcp35').comprimento(6).valor).toBe(80)
    // fora da faixa: nada inventado
    expect(placaConv('tercoTubo35').comprimento(13).valor).toBeNull()
    expect(placaConv('lcdcp45estreita').comprimento(8).valor).toBeNull()
  })

  it('a espessura do 1/3 de cano é a do livro (1,0 mm), fina e com 12 mm entre furos', () => {
    const t = placaConv('tercoTubo35')
    expect(t.espessuraMm.valor).toBe(1)
    expect(t.espessuraMm.refs.some((r) => r.fonte === 'ao')).toBe(true)
    expect(t.espacamentoMm.valor).toBe(12)
  })

  it('o parafuso compatível casa com o tamanho da placa', () => {
    for (const p of PLACAS) {
      expect(p.parafusos.length, p.id).toBeGreaterThan(0)
      const tam = /4,5/.test(p.nome) ? 4.5 : 3.5
      for (const s of p.parafusos) {
        const q = parafusoConv(s.id)
        expect(q, `${p.id} → ${s.id}`).toBeTruthy()
        expect(q.grupo).not.toBe('canulado')
        const rosca = q.roscaMm.valor!
        if (tam === 4.5) expect(rosca, `${p.id} → ${s.id}`).toBeGreaterThanOrEqual(4.5)
        else expect(rosca, `${p.id} → ${s.id}`).toBeLessThanOrEqual(4.0)
        expect(s.ref.pagina.length).toBeGreaterThan(0)
      }
    }
  })

  it('brocas coerentes: a do canal de rosca é menor que a rosca; a de deslizamento não é menor que ela', () => {
    for (const p of PARAFUSOS) {
      const rosca = p.roscaMm.valor!, b = p.brocaRoscaMm.valor, d = p.brocaDeslizamentoMm.valor
      if (b != null) expect(b, p.id).toBeLessThan(rosca)
      if (d != null && p.grupo !== 'canulado' && p.id !== 'esponjoso65') expect(d, p.id).toBeGreaterThanOrEqual(rosca)
      const L = p.comprimentosMm.valor!
      expect([...L].sort((a, z) => a - z)).toEqual(L)
      expect(new Set(L).size).toBe(L.length)
    }
    expect(parafusoConv('cortical35').brocaRoscaMm.valor).toBe(2.5)
    expect(parafusoConv('cortical45').brocaRoscaMm.valor).toBe(3.2)
    expect(parafusoConv('cortical35').machoMm.valor).toBe(3.5)
  })

  it('nenhuma indicação sem fonte; o mapa por osso só junta indicações com fonte', () => {
    for (const p of [...PLACAS, ...PARAFUSOS]) {
      for (const u of p.usos) {
        expect(FONTES[u.ref.fonte], `${p.id}: ${u.situacao}`).toBeTruthy()
        expect(u.ref.pagina).toMatch(/p\. \d+/)
        expect(u.funcao.length).toBeGreaterThan(0)
      }
      for (const c of p.quandoNao) expect(FONTES[c.ref.fonte].tipo === 'secundaria' ? c.ref.pagina : c.ref.pagina.replace(/\D/g, ''), `${p.id}: ${c.texto}`).not.toBe('')
    }
    const m = mapaPorOsso()
    expect(m['fíbula e maléolo lateral'].placas.some((x) => x.p.id === 'tercoTubo35')).toBe(true)
    expect(m['clavícula'].placas.some((x) => x.p.id === 'recon35reta')).toBe(true)
    expect(m['colo do fêmur'].parafusos.some((x) => x.p.id === 'canulado73')).toBe(true)
  })

  it('fonte secundária e conta pedem "conferir"; link de PDF leva à página', () => {
    expect(pedeConferir(placaConv('recon35reta').espessuraMm)).toBe(true)
    expect(pedeConferir(placaConv('tercoTubo35').espessuraMm)).toBe(false)
    expect(pedeConferir(placaConv('tercoTubo35').comprimento(6))).toBe(true)
    expect(linkRef({ fonte: 'tabelaSynthes', pagina: 'PDF p. 2' })).toMatch(/#page=2$/)
    expect(linkRef({ fonte: 'ao', pagina: 'PDF p. 210 (impressa 190)' })).toBeUndefined()
  })
})
