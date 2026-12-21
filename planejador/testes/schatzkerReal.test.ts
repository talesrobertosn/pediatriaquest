import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import {
  CREDITO_SCHATZKER_REAL, CONDILO_LAT, CONDILO_MED, PLANALTO_LAT, PLANALTO_MED, PONTO_AFUNDADO, PONTO_NIVEL, afundamentoMm, alargamentoMm, escalaPlanalto,
} from '../../src/planejador/modulos/casoSchatzkerReal'
import { dadosSchatzker, montarRodape } from '../../src/planejador/ui/dadosExportacao'

describe('caso real de Schatzker II', () => {
  it('escala pela largura do planalto', () => {
    const mmPx = escalaPlanalto(vec(0, 0), vec(500, 0), 75)
    expect(mmPx).toBeCloseTo(0.15, 6)
    const real = escalaPlanalto(PLANALTO_MED, PLANALTO_LAT, 77)
    expect(real).toBeGreaterThan(0.12); expect(real).toBeLessThan(0.16)
  })
  it('afundamento em mm entre dois pontos', () => {
    expect(afundamentoMm(vec(10, 10), vec(10, 40), 0.15)).toBeCloseTo(4.5, 6)
    const a = afundamentoMm(PONTO_NIVEL, PONTO_AFUNDADO, escalaPlanalto(PLANALTO_MED, PLANALTO_LAT, 77))
    expect(a).toBeGreaterThan(2); expect(a).toBeLessThan(8)
  })
  it('alargamento = planalto menos côndilos', () => {
    expect(alargamentoMm(vec(0, 0), vec(100, 0), vec(0, 0), vec(90, 0), 0.5)).toBeCloseTo(5, 6)
    expect(Number.isFinite(alargamentoMm(PLANALTO_MED, PLANALTO_LAT, CONDILO_MED, CONDILO_LAT, 0.14))).toBe(true)
  })
  it('crédito vai ao rodapé do PNG e aos dados do relatório', () => {
    const d = dadosSchatzker({
      tipo: 'bloqueada', larguraPlanaltoMm: 77, mmPx: 0.14, elevar: 1, afundamentoMm: 4, aberturaMm: 0, descidaMm: 0, margemMm: 2,
      parafusos: [], alertas: [], materiais: [], real: { alargamentoMm: 1, credito: CREDITO_SCHATZKER_REAL }, lateralidade: 'Esquerdo',
    })
    expect(d.credito).toContain('Kitchen DS')
    expect(d.credito).toContain('CC BY 4.0')
    expect(montarRodape(d, new Date(2026, 11, 12)).linhas).toContain(CREDITO_SCHATZKER_REAL)
  })
})

describe('troca entre caso real e simulado (regressão)', () => {
  const base = { tipo: 'bloqueada' as const, larguraPlanaltoMm: 77, mmPx: 0.14, elevar: 1, afundamentoMm: 4, aberturaMm: 0, descidaMm: 0, margemMm: 2, parafusos: [], alertas: [], materiais: [] }
  const real = dadosSchatzker({ ...base, lateralidade: 'Esquerdo', real: { alargamentoMm: 1, credito: CREDITO_SCHATZKER_REAL } })
  const sim = dadosSchatzker({ ...base, lateralidade: 'Direito' })
  const data = new Date(2026, 11, 12)

  it('tela, PNG e relatório dizem se o caso é real ou simulado', () => {
    expect(real.modulo).toContain('real'); expect(real.modulo).not.toContain('SIMULADO')
    expect(sim.modulo).toContain('SIMULADO')
    expect(real.grupos[0].linhas[0]).toMatchObject({ nome: 'Tipo de caso', valor: 'real' })
    expect(sim.grupos[0].linhas[0]).toMatchObject({ nome: 'Tipo de caso', valor: 'simulado' })
    expect(montarRodape(real, data).linhas[0]).toContain('real')
    expect(montarRodape(sim, data).linhas[0]).toContain('SIMULADO')
    expect(sim.avisos[0]).toContain('SIMULADA')
  })
  it('cada caso tem o seu lado e o seu arquivo; o crédito só aparece no real', () => {
    expect(real.lateralidade).toBe('Esquerdo'); expect(sim.lateralidade).toBe('Direito')
    expect(real.chave).not.toBe(sim.chave)
    expect(sim.credito).toBeUndefined()
    expect(montarRodape(sim, data).linhas.join(' ')).not.toContain('Kitchen')
  })
  it('a escala aparece como estimada (sem marcador) e o aviso educacional fica no rodapé', () => {
    for (const d of [real, sim]) {
      expect(d.escala.tipo).toBe('estimada')
      expect(montarRodape(d, data).linhas.join(' ')).toContain('estimada')
      expect(montarRodape(d, data).aviso).toBe('Educacional · não validado clinicamente')
    }
  })
})

describe('placa além do campo da radiografia', () => {
  it('mede o trecho fora do campo sem inventar anatomia e não acusa quando cabe', async () => {
    const { placaForaDoCampo, templatePlaca } = await import('../../src/planejador/nucleo/placas')
    const tpl = templatePlaca('edu-placa-tibia-proximal-lateral-bloqueada')
    const pose = { templateId: tpl.id, origem: vec(500, 900), anguloGraus: 90, espelhar: false }
    const dentro = placaForaDoCampo(tpl, pose, 0.14, 5000)
    expect(dentro).toBeNull()
    const fora = placaForaDoCampo(tpl, pose, 0.14, 1000)!
    expect(fora.mm).toBeGreaterThan(0)
    expect(fora.x1).toBeGreaterThan(fora.x0)
  })
})

describe('distância aproximada e lado inferido nas exportações', () => {
  it('o PNG e o relatório levam "≈ … mm (aproximado)" e o lado como inferido', () => {
    const d = dadosSchatzker({
      tipo: 'bloqueada', larguraPlanaltoMm: 77, mmPx: 0.14, elevar: 1, afundamentoMm: 4, aberturaMm: 0, descidaMm: 0, margemMm: 2,
      parafusos: [], alertas: [], materiais: [], real: { alargamentoMm: 1, credito: CREDITO_SCHATZKER_REAL },
      lateralidade: 'Esquerdo', lateralidadeInferida: true, foraDoCampoMm: 38.4,
    })
    expect(d.lateralidade).toBe('Esquerdo (inferido pela fíbula)')
    const linhas = montarRodape(d, new Date(2026, 11, 12)).linhas
    // a limitação vem primeiro (em destaque no PNG); depois o módulo com o lado inferido
    expect(linhas[0]).toBe('Fora do campo: a placa genérica passa ≈ 38 mm (aproximado) da borda inferior da radiografia; esse trecho não é desenhado nem extrapolado.')
    expect(linhas[1]).toContain('inferido')
    // o aviso existe uma vez só (campo limite: rodapé do PNG e, no relatório, junto à escala), nunca repetido nos alertas
    expect(d.limite).toContain('≈ 38 mm (aproximado)')
    expect(d.avisos.some((a) => /borda inferior/.test(a))).toBe(false)
    expect(d.limite).not.toMatch(/passa 38 mm/)
  })
  it('sem placa fora do campo, o PNG não ganha a linha de limitação', () => {
    const d = dadosSchatzker({
      tipo: 'bloqueada', larguraPlanaltoMm: 77, mmPx: 0.14, elevar: 1, afundamentoMm: 4, aberturaMm: 0, descidaMm: 0, margemMm: 2,
      parafusos: [], alertas: [], materiais: [], real: { alargamentoMm: 1, credito: CREDITO_SCHATZKER_REAL },
      lateralidade: 'Esquerdo', lateralidadeInferida: true, foraDoCampoMm: 0,
    })
    expect(d.limite).toBeUndefined()
    expect(montarRodape(d, new Date(2026, 11, 12)).linhas.join(' ')).not.toContain('Fora do campo')
  })
})

describe('faixa compacta do caso', () => {
  it('o resumo diz RX real/simulado e placa virtual sem abrir Detalhes', async () => {
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { FaixaCaso } = await import('../../src/planejador/modulos/FaixaCaso')
    const resumo = (html: string) => html.match(/class="resumo">(.*?)<\/span>/)?.[1].replace(/<[^>]+>/g, '') ?? ''
    const real = resumo(renderToStaticMarkup(createElement(FaixaCaso, { real: true, lado: 'Esquerdo', ladoInferido: true, mmPx: 0.14, foraDoCampoMm: 38 })))
    const sim = resumo(renderToStaticMarkup(createElement(FaixaCaso, { real: false, lado: 'Direito', mmPx: 0.2 })))
    expect(real).toContain('RX real · placa virtual'); expect(real).toContain('Esquerdo (inferido)'); expect(real).toContain('≈ 38 mm (aproximado)')
    expect(sim).toContain('RX real · fratura simulada · placa virtual'); expect(sim).not.toContain('RX simulado'); expect(sim).not.toContain('inferido')
  })
})

describe('origem da imagem nas saídas (não confundir RX real com simulação)', () => {
  it('o caso simulado diz RX real de joelho normal + fratura simulada + placa virtual no PNG/relatório', async () => {
    const { rotuloCasoSchatzker } = await import('../../src/planejador/ui/dadosExportacao')
    expect(rotuloCasoSchatzker(false)).toBe('CASO SIMULADO: RX real de joelho normal · fratura simulada · placa virtual')
    expect(rotuloCasoSchatzker(true)).toMatch(/^CASO REAL/)
  })
})
