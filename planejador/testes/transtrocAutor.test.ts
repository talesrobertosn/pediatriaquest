import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { PRE_CABECA_SAO, PRE_MARCOS, POS_MARCOS, compararTT, escalaDoPre, estimativasEscalaPos, medirPos, sugestaoAO, type PlanoNumeros } from '../../src/planejador/v2/fraturas/ttSuprimed'
import { planejarTranstrocanterica, type MarcosTranstrocanterica } from '../../src/planejador/nucleo/autoImplante'
import { anguloColoDiafise } from '../../src/planejador/nucleo/femurProximal'
import { geoFemur } from '../../src/planejador/v2/fraturas/moldes'
import { avaliarCriterios, CRITERIOS_TRANSTROCANTERICA_TAD } from '../../src/planejador/v2/laudo/criterios'
import { dist } from '../../src/planejador/nucleo/geometria'

describe('Transtrocantérica esquerda (autor): escala do pós pela haste', () => {
  const e = estimativasEscalaPos()
  it('três estimativas: diâmetro de 11 mm (adotada), comprimento de 170 mm e parafuso de 85 mm', () => {
    expect(e.diametro.px).toBeCloseTo(28.7, 1)
    expect(e.diametro.mmPx).toBeCloseTo(0.3833, 3)
    expect(e.comprimento.px).toBeCloseTo(455.5, 0)
    expect(e.comprimento.mmPx).toBeCloseTo(0.3732, 3)
    expect(e.parafuso.px).toBeCloseTo(210.4, 0)
    expect(e.parafuso.mmPx).toBeCloseTo(0.4039, 3)
    expect(e.adotada).toBe(e.diametro)
  })
  it('divergências: comprimento ≈ −2,6% (dentro do erro) e parafuso ≈ +5,4% (a AP encurta o parafuso, só pode sair maior)', () => {
    expect(e.divergenciasPct.comprimento).toBeCloseTo(-2.6, 1)
    expect(e.divergenciasPct.parafuso).toBeCloseTo(5.4, 1)
    expect(e.divergenciasPct.parafuso).toBeGreaterThan(0)
    expect(e.incertezaRelativa).toBeCloseTo(0.04)
  })
})

describe('escala do pré: pela cabeça femoral direita medida nas DUAS imagens', () => {
  const e = estimativasEscalaPos(), pre = escalaDoPre(e.adotada.mmPx)
  it('a cabeça mede 103 px no pós e 122 px no pré: mesma cabeça em mm, outro mm/px', () => {
    expect(pre.cabecaPosPx).toBeCloseTo(103, 0)
    expect(pre.cabecaPrePx).toBeCloseTo(122, 0)
    expect(pre.cabecaMm).toBeCloseTo(39.5, 1)
    expect(pre.mmPx).toBeCloseTo(0.3235, 3)
    expect(pre.razaoPrePos).toBeCloseTo(0.844, 2)
  })
  it('a escala do pós NÃO vale para os pixels do pré (o primeiro erro do caso da ATQ)', () => {
    const cabecaComEscalaDoPos = dist(PRE_CABECA_SAO.a, PRE_CABECA_SAO.b) * e.adotada.mmPx
    expect(cabecaComEscalaDoPos).toBeGreaterThan(pre.cabecaMm * 1.15) // 46,8 mm contra 39,5 mm
    expect(pre.mmPx).toBeLessThan(e.adotada.mmPx * 0.9)
  })
  it('a incerteza cobre as conferências (diáfise e distância entre as cabeças) e é maior que 5%', () => {
    expect(pre.conferencias).toHaveLength(2)
    for (const c of pre.conferencias) expect(Math.abs(c.divergenciaPct) / 100).toBeLessThanOrEqual(pre.incertezaRelativa + 1e-9)
    expect(pre.incertezaRelativa).toBeGreaterThan(0.05)
    expect(pre.incertezaRelativa).toBeLessThan(0.12)
  })
})

describe('plano no pré (lado são como molde) e medidas no pós', () => {
  const e = estimativasEscalaPos(), pre = escalaDoPre(e.adotada.mmPx), pos = medirPos()
  const p = PRE_MARCOS as unknown as Record<string, { x: number; y: number }>
  const r = planejarTranstrocanterica(PRE_MARCOS as unknown as MarcosTranstrocanterica, pre.mmPx, { tipo: 'haste-curta', anguloGraus: 130, alvo: 'centro', ladoBom: 'ok' } as never)
  const f = geoFemur(p as never), c = geoFemur({ cabecaA: p.cabecaCA, cabecaB: p.cabecaCB, coloA: p.coloCA, coloB: p.coloCB, diafA: p.diafCA, diafB: p.diafCB } as never)
  const ccdFr = anguloColoDiafise(f.centro, f.meioColo, p.diafA as never, p.diafB as never)
  it('ângulo cervicodiafisário dos dois lados no pré: fraturado ≈ 125° e são ≈ 140° (≈ 15° em varo)', () => {
    expect(ccdFr).toBeGreaterThan(122); expect(ccdFr).toBeLessThan(127)
    expect(r.sao!.ccdGraus).toBeGreaterThan(137); expect(r.sao!.ccdGraus).toBeLessThan(142)
    expect(r.reducao.graus).toBeGreaterThan(12); expect(r.reducao.graus).toBeLessThan(18)
    expect(c.raio * pre.mmPx * 2).toBeCloseTo(f.raio * pre.mmPx * 2, -1) // as duas cabeças têm tamanho parecido
  })
  it('TAD planejado: ponta a ≈ 8 mm do ápice (regra centro-centro) → 16 mm; parafuso medido ≈ 83 mm', () => {
    expect(r.anguloGraus).toBe(135)
    expect(r.pontaApiceApMm).toBeGreaterThan(7.5); expect(r.pontaApiceApMm).toBeLessThan(8.7)
    expect(r.tadEstimadaMm).toBeCloseTo(2 * r.pontaApiceApMm, 0)
    expect(r.sao!.comprimentoMm).toBeGreaterThan(80); expect(r.sao!.comprimentoMm).toBeLessThan(86)
  })
  it('pós: ponta ao contorno no eixo ≈ 7 mm, parafuso projetado ≈ 80,7 mm, central na cabeça, ângulo projetado do implante', () => {
    expect(pos.mmPx).toBeCloseTo(0.3833, 3)
    expect(pos.distanciaContornoMm).toBeGreaterThan(5.5); expect(pos.distanciaContornoMm).toBeLessThan(8.5)
    expect(pos.parafusoProjetadoMm).toBeCloseTo(80.7, 0)
    expect(pos.parafusoProjetadoMm).toBeLessThan(85) // a AP encurta o parafuso de 85 mm
    expect(pos.zonaAp).toBe('central')
    expect(pos.anguloParafusoHasteGraus).toBeGreaterThan(130); expect(pos.anguloParafusoHasteGraus).toBeLessThan(135)
    expect(pos.ccdContraGraus).toBeGreaterThan(130); expect(pos.ccdContraGraus).toBeLessThan(137)
    // o lado são mede ≈ 140° no pré e ≈ 134° no pós: esse é o erro da medida na AP (rotação do membro e marcação), a considerar na diferença
    expect(Math.abs(r.sao!.ccdGraus - pos.ccdContraGraus)).toBeGreaterThan(3)
    expect(pos.hasteDiamMm).toBeCloseTo(11, 1)
    expect(pos.hasteCompMm).toBeGreaterThan(170); expect(pos.hasteCompMm).toBeLessThan(180) // 170 nominais; a escala é a do diâmetro
  })
  it('quadro planejado × realizado: fonte da TAD, selo conferir e nada de "perfil" inventado', () => {
    const pl: PlanoNumeros = { hasteDiamMm: 11, hasteCompMm: 170, anguloGraus: 135, cefMedidoMm: r.sao!.comprimentoMm, cefPlanoMm: 85, pontaApiceApMm: r.sao!.plano.pontaApiceApMm, tadPlanoMm: 2 * r.sao!.plano.pontaApiceApMm, ccdSaoGraus: r.sao!.ccdGraus, ccdFraturaGraus: ccdFr }
    const linhas = compararTT(pl, pos)
    expect(linhas.map((l) => l.rot)).toEqual(expect.arrayContaining(['Haste (Ø × comprimento)', 'Parafuso cefálico', 'Ponta ao contorno na AP', 'TAD simulada', 'Posição na cabeça (AP, Cleveland)', 'Ângulo cervicodiafisário', 'Qualidade da redução (AP)']))
    const tad = linhas.find((l) => l.rot.startsWith('TAD'))!
    expect(tad.nota).toMatch(/Baumgaertner 1995/)
    expect(tad.conferir).toBe(true)
    expect(tad.pos).toMatch(/Faltam o perfil e o ápice/)
    expect(linhas.find((l) => l.rot === 'Parafuso cefálico')!.plano).toMatch(/^85 mm/)
    expect(linhas.find((l) => l.rot === 'Ângulo cervicodiafisário')!.nota).toMatch(/±6°/)
    expect(linhas.find((l) => l.rot === 'Qualidade da redução (AP)')!.pos).toMatch(/Sem classificação/)
    expect(JSON.stringify(linhas)).not.toMatch(/sem varo|em varo/)
  })
  it('usa a espessura apenas no padrão conhecido e se abstém quando não há medida válida', () => {
    for (const v of [null, 0, -1, NaN, Infinity]) expect(sugestaoAO(v).codigo).toBeNull()
    expect(sugestaoAO(20.5).codigo).toBe('31-A2')
    expect(sugestaoAO(20.501).codigo).toBe('31-A1')
    expect(sugestaoAO(43.8).porque).toMatch(/reverso ou transverso/)
    expect(sugestaoAO(43.8).codigo).toBe('31-A1')
    expect(sugestaoAO(10).codigo).toBe('31-A2')
    expect(sugestaoAO(10).porque).toContain('20,5 mm ou menos')
    expect(sugestaoAO(43.8).selo).toBe('conferir')
  })
})

describe('critério da TAD (laudo/criterios.ts)', () => {
  it('só a AP: abaixo de 25 mm a TAD fica incompleta (falta o perfil), nunca "dentro do limite"', () => {
    const r = avaliarCriterios(CRITERIOS_TRANSTROCANTERICA_TAD, { tad: undefined })
    expect(r.tendencia).toBe('incompleta')
    expect(CRITERIOS_TRANSTROCANTERICA_TAD.fonte.pagina).toBe('1058–1064')
  })
  it('uma TAD completa pode ser comparada ao limite', () => {
    expect(avaliarCriterios(CRITERIOS_TRANSTROCANTERICA_TAD, { tad: 27 }).tendencia).toBe('fora')
    expect(avaliarCriterios(CRITERIOS_TRANSTROCANTERICA_TAD, { tad: 20 }).tendencia).toBe('dentro')
  })
})

describe('arquivos do caso', () => {
  it('as quatro radiografias recortadas existem', () => {
    for (const n of ['pre', 'pre-quadril', 'pos', 'pos-quadril']) expect(existsSync(resolve(__dirname, `../public/casos/transtroc-esquerda-autor-${n}.webp`))).toBe(true)
  })
  it('os marcos do pós estão dentro da imagem (771 × 708)', () => {
    for (const v of Object.values(POS_MARCOS)) { expect(v.x).toBeGreaterThan(0); expect(v.x).toBeLessThan(771); expect(v.y).toBeGreaterThan(0); expect(v.y).toBeLessThan(708) }
  })
})
