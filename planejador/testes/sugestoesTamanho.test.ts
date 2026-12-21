import './laudosDeTeste'
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { compararPlacas, placasDaLinha, porFuro } from '../../src/planejador/nucleo/compararPlacas'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { placasTibiais } from '../../src/planejador/nucleo/implantes/placasPlanalto'
import { referenciaMedida } from '../../src/planejador/v2/laudo/referencias'
import { STARDRIVE_35 } from '../../src/planejador/nucleo/philos'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { SugestoesPlanalto, SugestoesTamanho, sugestoes, type PedidoTamanho } from '../../src/planejador/v2/fraturas/SugestoesTamanho'
import type { PlanoTela } from '../../src/planejador/v2/planejarSozinho'

describe('placas medidas a partir de cobertura explícita', () => {
  const p = { calA: vec(0, 0), calB: vec(50, 0), calMm: 25, inicio: vec(0, 0), traco: vec(80, 0), minimo: vec(166, 0), limite: vec(210, 0) }
  const placas = placasDaLinha('clavicula', { placaClav: 28 })
  it('mantém lado e fonte, mede projeções e separa os fragmentos sem impor mínimo de furos', () => {
    const r = compararPlacas(p, placas)!
    expect(r.candidatas.map(c => c.mm)).toEqual([84, 103, 104])
    expect(r.candidatas.every(c => c.descricao.startsWith('Direita') && c.fonte.includes('108'))).toBe(true)
    expect(r.candidatas[0]).toMatchObject({ antes: 3, depois: 3 })
    const espelho = { ...p, inicio: vec(210, 0), limite: vec(0, 0), traco: vec(130, 0), minimo: vec(44, 0) }
    expect(compararPlacas(espelho, placas)).toEqual(r)
    expect(compararPlacas({ ...p, traco: vec(67, 50) }, placas)!.candidatas[0]).toMatchObject({ antes: 2, depois: 3 })
  })
  it('não força extremos nem sugere com ordem incorreta ou escala ausente', () => {
    for (const m of [{ calMm: 0 }, { calMm: NaN }, { calB: p.calA }, { minimo: p.traco }, { limite: p.inicio }, { minimo: vec(230, 0) }]) {
      expect(compararPlacas({ ...p, ...m }, placas)).toBeNull()
    }
    expect(compararPlacas({ ...p, minimo: vec(180, 0), limite: vec(200, 0) }, placas)!.candidatas).toEqual([])
  })
  it('conserva o identificador do furo, arredonda na tabela e recusa largura fora da faixa', () => {
    expect(porFuro([2, 5], [12.1, 30], [12, 14, 16])).toEqual([{ id: 2, largura: 12.1, mm: 16 }, { id: 5, largura: 30, mm: null }])
    expect(porFuro([1, 2], [NaN, 20], [22])).toEqual([])
    expect(porFuro([1, 1], [12, 15], [14, 18])).toEqual([])
  })
  it('liga cada código à fonte nominal sem veredito ou reuso entre técnicas', () => {
    const casos: [string, Record<string, number>][] = [
      ['umero-proximal', { philos: 901 }], ['olecrano', { tipo: 1, placaOleId: 66 }], ['radio-distal', { placaV: 105 }],
      ['clavicula', { placaClav: 28 }], ['planalto-tibial', { placa: Number(placasTibiais[0].codigo) }],
      ['transtrocanterica', { tipo: 1, modeloTT: 50204 }], ['tornozelo', { modeloFibula: 52 }],
    ]
    expect(STARDRIVE_35).toHaveLength(26)
    expect(STARDRIVE_35[25]).toBe(60)
    for (const [rota, opcoes] of casos) {
      const itens = placasDaLinha(rota, opcoes)
      expect(itens.length).toBeGreaterThan(0)
      for (const c of itens) {
        const ref = referenciaMedida(rota, { faixa: c.faixa, rot: c.codigo, val: String(c.mm), un: 'mm' })
        expect(ref.fonte, c.codigo).toMatch(/p\. /)
        expect(ref.estado).toBeUndefined()
      }
    }
  })
  it('respeita a técnica, o modelo e o lado sem inventar centros', () => {
    const pat = placasTibiais[0]
    const itens = placasDaLinha('planalto-tibial', { placa: Number(pat.codigo) })
    expect(itens.length).toBeGreaterThan(0)
    expect(itens.every(c => c.descricao.includes(pat.lado) && c.descricao.includes(pat.linha.nome))).toBe(true)
    expect(placasDaLinha('olecrano', { tipo: 0, placaOleId: 66 })).toEqual([])
    expect(placasDaLinha('olecrano', { tipo: 1, placaOleId: 66 }).every(c => c.descricao === 'Padrão · Direita')).toBe(true)
    expect(placasDaLinha('umero-proximal', { philos: 901 })).toHaveLength(6)
    expect(placasDaLinha('radio-distal', { placaV: 105 })[0]).toMatchObject({ codigo: 'A-4750.105', mm: 50 })
    expect(placasDaLinha('transtrocanterica', { tipo: 0, modeloTT: 50204 })).toEqual([])
    expect(placasDaLinha('transtrocanterica', { tipo: 1, modeloTT: 50204 })[0].centros).toBeUndefined()
    expect(placasDaLinha('clavicula', { placaClav: 999 })).toEqual([])
  })
})

describe('tamanhos condicionados à origem e à geometria', () => {
  const plano: PlanoTela = { opcoes: { ladoBom: 1 }, escolhas: [], pontos: { p: vec(1, 1) }, avisos: [],
    resumo: [{ rot: 'Fios', tamanho: 'banda-fios', un: 'mm', val: '40 · 42' }] }
  const base: PedidoTamanho = { rota: 'olecrano', medido: true, pronto: true, opcoes: {}, mmPx: 0.2, calcular: () => plano }
  it('não calcula sem os pré-requisitos e não troca de técnica', () => {
    const calcular = vi.fn(() => plano)
    const casos: Partial<PedidoTamanho>[] = [{ pronto: false }, { medido: false }, { mmPx: NaN }, { mmPx: 0 }, { escalaIncompativel: true },
      { opcoes: { tipo: 1 } }, { rota: 'metacarpo', opcoes: { tipoM: 1 } }, { rota: 'tornozelo', opcoes: { modeloFibula: 51 } }]
    for (const op of casos) {
      expect(sugestoes({ ...base, ...op, calcular }).itens).toEqual([])
    }
    expect(calcular).not.toHaveBeenCalled()
  })
  it('mostra o selo, a explicação e a origem no painel e distingue a reserva', () => {
    const html = renderToStaticMarkup(createElement(SugestoesTamanho, base))
    expect(html).toContain('data-tamanho="banda-fios"')
    expect(html).toContain('regra do modelo, sem fonte')
    expect(html).toContain('Lado são')
    expect(html).toContain('conferir')
    expect(sugestoes({ ...base, calcular: () => ({ ...plano, opcoes: { reserva: 1 } }) }).texto).toContain('menos confiável')
  })
  it('respeita a calibração independente das larguras', () => {
    const r = sugestoes({ ...base, medido: false, opcoes: { tipo: 1, larguraSao1: 20.01, larguraSao2: 24 } })
    expect(r.itens[0]).toMatchObject({ tamanho: 'larguras-sao', val: '24 · 26' })
    expect(r.texto).toContain('segunda imagem')
  })
  it('não confunde o valor manual, uma escala estimada ou um trajeto impossível com uma sugestão', () => {
    for (const r of [{ pontos: { q: vec(NaN, 0) } }, { escala: 'Exemplo' }, { semTamanho: true },
      { resumo: [{ rot: 'Modelo', val: '40', tamanho: 'catalogo-comprimento' as const }] }]) {
      expect(sugestoes({ ...base, calcular: () => ({ ...plano, ...r }) }).itens).toEqual([])
    }
    expect(sugestoes({ ...base, rota: 'transtrocanterica', opcoes: { modeloTT: 50204 },
      calcular: () => ({ ...plano, resumo: [{ rot: 'Estimativa AP', val: '200', tamanho: 'tt-estimativa' }] }) }).itens).toEqual([])
  })
  it('omite o furo sem cortical e exige confirmação da escala no planalto', () => {
    const props = { mmPx: 0.2, parafusos: [{ id: 'A', largura: 41, mm: 40 }, { id: 'B', largura: null, mm: 40 }] }
    const tela = (medido: boolean) => renderToStaticMarkup(createElement(SugestoesPlanalto, { ...props, medido }))
    expect(tela(false)).not.toContain('A → 40')
    expect(tela(true)).toContain('A → 40')
    expect(tela(true)).not.toContain('B → 40')
  })
  it.each(['clavicula', 'metacarpo', 'olecrano', 'tornozelo', 'colo-femur', 'transtrocanterica'])('calcula com a configuração real de %s sem mudar o molde', rota => {
    const c = CFG[rota], impl = c.implante!
    const p = { ...c.inicial, ...impl.inicial }, mmPx = (c.regua?.mm ?? 25) / dist(p.calA, p.calB)
    const opcoes = { ...c.opcoes, ...impl.opcoes }, antes = JSON.stringify([p, opcoes])
    const calcular = () => impl.planejar!(p, mmPx, opcoes, { medido: true, propria: false, escolha: {}, largura: c.largura, altura: c.altura })
    const r = sugestoes({ ...base, rota, opcoes, mmPx, calcular })
    expect(JSON.stringify([p, opcoes])).toBe(antes)
    if (rota === 'transtrocanterica') {
      expect(calcular()?.resumo[0].val).toBe('75,0')
      expect(r.texto).toContain('fora da tabela')
      expect(r.itens).toEqual([])
      return
    }
    expect(r.itens.length, r.texto).toBeGreaterThan(0)
    expect(r.itens.every(m => m.tamanho && !/NaN|Infinity/.test(m.val))).toBe(true)
  })
})
