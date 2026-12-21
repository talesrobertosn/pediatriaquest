import manifesto from '../../docs/planejador/cobb-hrnet-avaliacao.json'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { enquadrarCobb, lerCobb, prepararAPCobb, prepararCobb, TAM_COBB } from '../../src/planejador/nucleo/motor/cobbHrnet'
import { CFG_R14 } from '../../src/planejador/v2/fraturas/r14'
import { useMedirSozinho, type PropsMedir } from '../../src/planejador/v2/motor/MedirSozinho'
import { opcoesDasEtapas } from '../../src/planejador/v2/motor/incidencias'

describe('Cobb · entrada e saída da HRNet', () => {
  it('aplica contraste, interpola e normaliza os três canais no formato NCHW', () => {
    const x = prepararCobb(Uint8Array.from({ length: 19 * 31 }, (_, i) => i % 256), 19, 31)!
    const n = TAM_COBB ** 2
    expect(x).toHaveLength(n * 3)
    expect(x.every(Number.isFinite)).toBe(true)
    expect(x[0]).toBeCloseTo(-1.398664, 5)
    expect(x[n - 1]).toBeCloseTo(1.444045, 5)
    expect(x[n]).toBeCloseTo(-1.30042, 5)
    expect(x[2 * n]).toBeCloseTo(-1.072418, 5)
  })
  it('preserva proporção e orientação, sem deformar a coluna na matriz quadrada', () => {
    const imagem = new Uint8Array(256 * 512)
    imagem[0] = 255
    imagem[511 * 256 + 255] = 42
    const q = enquadrarCobb(imagem, 256, 512)
    expect(q[127]).toBe(125)
    expect(q[128]).toBe(255)
    expect(q[129]).toBe(0)
    expect(q[511 * 512 + 383]).toBe(42)
    expect(q[511 * 512 + 384]).toBe(125)
    expect(prepararAPCobb(new Uint8Array(256 * 512), 256, 512)).toBeNull()
  })
  it('recusa imagem uniforme ou incompleta', () => {
    expect(prepararCobb(new Uint8Array(100), 10, 10)).toBeNull()
    expect(prepararCobb(new Uint8Array(98), 10, 10)).toBeNull()
  })
  it('exige três ângulos finitos e não classifica nem cria marcos', () => {
    expect(lerCobb(new Float32Array([10, 15, 4]))).toEqual([10, 15, 4])
    for (const a of [[0, 1], [NaN, 2, 3], [0, -2, 3], [3, 5, Infinity], [4, 5, 181]]) expect(lerCobb(new Float32Array(a))).toBeNull()
  })
})

const base: PropsMedir = {
  chave: 'coluna:cobb', propria: true, ligado: true, incidencia: 'ap', imagens: [{ url: 'blob:teste', x: 0, w: 400, h: 900 }],
  largura: 400, altura: 900, descritores: [], ids: [], p: {}, nomeDe: id => id, aplicar: vi.fn(), desfazer: vi.fn(), irPara: vi.fn(),
}

function painel(p: Partial<PropsMedir> = {}) {
  function Teste(): ReactNode { return useMedirSozinho({ ...base, ...p }).bloco }
  return renderToStaticMarkup(createElement(Teste))
}
describe('Cobb · comparação no painel da coluna AP', () => {
  it('limita as duas etapas à imagem frontal e pede confirmação antes de estimar', () => {
    expect(opcoesDasEtapas(CFG_R14['coluna:cobb'].etapas.slice(1, -1)).map(x => x.v)).toEqual(['ap', 'nao-sei'])
    for (const incidencia of ['ap', 'nao-sei'] as const) {
      const html = painel({ incidencia })
      expect(html).toContain('Cobb automático')
      expect(html).toContain('coluna inteira em pé')
      expect(html).toMatch(/disabled=""[^>]*>Estimar ângulos de Cobb/)
      expect(html).not.toMatch(/Aplicar|Aceitar/)
    }
    expect(base.aplicar).not.toHaveBeenCalled()
  })
  it('não libera a confirmação com pontos do exemplo, incompletos ou coincidentes', () => {
    const p = CFG_R14['coluna:cobb'].inicial
    const postos = new Set(['supA', 'supB', 'infA', 'infB'])
    const bloqueado = /<input[^>]*disabled/
    expect(painel({ p })).toMatch(bloqueado)
    expect(painel({ p, postos: new Set(['supA', 'supB', 'infA']) })).toMatch(bloqueado)
    expect(painel({ p: { ...p, infB: p.infA }, postos })).toMatch(bloqueado)
    expect(painel({ p, postos })).not.toMatch(bloqueado)
    expect(painel({ p, postos })).toContain('Eu marco')
  })
  it('não oferece a rede no perfil, vistas combinadas, fora da marcação ou sem arquivo próprio', () => {
    const casos: Partial<PropsMedir>[] = [{ chave: 'coluna' }, { ligado: false }, { propria: false }, { imagens: [] }, { incidencia: 'perfil' }, { incidencia: 'ap-perfil' }, { multiplas: true }]
    for (const p of casos) expect(painel(p)).not.toContain('Cobb automático')
  })
})

it('mostra o erro da série reservada antes de abrir a comparação', () => {
  const reservadas = manifesto.exames.filter(rx => rx.posicao > 30)
  expect(reservadas).toHaveLength(30)
  const erros = reservadas.map(rx => Math.abs(Math.max(...rx.proporcionalInt8) - rx.maiorReferencia))
  const graus = (v: number) => v.toFixed(1).replace('.', ',') + '°'
  const html = painel()
  expect(html).toContain(graus(erros.reduce((a, b) => a + b, 0) / erros.length))
  expect(html).toContain(graus(Math.max(...erros)))
  expect(html).not.toMatch(/<details[^>]* open/)
})
