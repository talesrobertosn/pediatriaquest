import { describe, expect, it } from 'vitest'
import { ETAPAS_RD, EXEMPLO_REAL_RD, INICIAL_RD, medirRadioDistal, type ChRD } from '../../src/planejador/modulos/ModuloRadioDistal'
import { infoExportacao } from '../../src/planejador/modulos/exemploReal'
import { dadosRadioDistal, montarRodape } from '../../src/planejador/ui/dadosExportacao'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { MODULOS, TRILHA } from '../../src/planejador/casca/rotas'
import { guiaDaRota } from '../../src/planejador/casca/guias'

/** Geometria conhecida: esfera de 50 px = 25 mm (0,5 mm/px); eixo vertical (distal para cima, y menor). */
function exemplo(): Record<ChRD, Vec> {
  const p = { ...INICIAL_RD }
  p.calA = vec(0, 0); p.calB = vec(50, 0)
  p.eixoA = vec(200, 600); p.eixoB = vec(200, 400)
  const r = (20 * Math.PI) / 180
  p.cantoUlnar = vec(300, 300); p.estiloide = vec(300 - 100 * Math.cos(r), 300 - 100 * Math.sin(r))   // 20°, 34,2 px mais distal
  p.cabecaUlna = vec(360, 296)   // 4 px mais distal = +2 mm
  p.eixoLA = vec(700, 600); p.eixoLB = vec(700, 400)
  const s = (10 * Math.PI) / 180
  p.bordaVolar = vec(650, 300); p.bordaDorsal = vec(650 + 100 * Math.cos(s), 300 + 100 * Math.sin(s))   // dorsal 10° mais proximal
  return p
}

describe('fratura do rádio distal: medidas definidas só pelos pontos', () => {
  it('escala, inclinação e distância na PA, nível da ulna e inclinação no perfil', () => {
    const m = medirRadioDistal(exemplo(), 25)
    expect(m.mmPx).toBeCloseTo(0.5, 6)
    expect(m.inclinacaoPaGraus).toBeCloseTo(20, 6)
    expect(m.alturaMm).toBeCloseTo(100 * Math.sin((20 * Math.PI) / 180) * 0.5, 6)
    expect(m.estiloideMaisDistal).toBe(true)
    expect(m.ulnaMenosRadioMm).toBeCloseTo(2, 6)
    expect(m.inclinacaoPerfilGraus).toBeCloseTo(10, 6)
    expect(m.bordaMaisDistal).toBe('volar')
  })
  it('as medidas seguem o eixo marcado: girar a imagem inteira não muda nada', () => {
    const p = exemplo(), g = (12 * Math.PI) / 180
    const rot = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, vec(v.x * Math.cos(g) - v.y * Math.sin(g), v.x * Math.sin(g) + v.y * Math.cos(g))])) as Record<ChRD, Vec>
    const a = medirRadioDistal(p, 25), b = medirRadioDistal(rot, 25)
    for (const k of ['inclinacaoPaGraus', 'alturaMm', 'ulnaMenosRadioMm', 'inclinacaoPerfilGraus'] as const) expect(b[k]).toBeCloseTo(a[k], 6)
    expect(b.bordaMaisDistal).toBe(a.bordaMaisDistal)
  })
  it('o ângulo não depende da escala nem da ordem dos pontos da linha; o sinal da ulna e a borda seguem o eixo', () => {
    const p = exemplo()
    expect(medirRadioDistal(p, 50).inclinacaoPaGraus).toBeCloseTo(20, 6)
    expect(medirRadioDistal(p, 50).ulnaMenosRadioMm).toBeCloseTo(4, 6)
    const inv = { ...p, eixoA: p.eixoB, eixoB: p.eixoA, eixoLA: p.eixoLB, eixoLB: p.eixoLA }
    const m = medirRadioDistal(inv, 25)
    expect(m.inclinacaoPaGraus).toBeCloseTo(20, 6)
    expect(m.ulnaMenosRadioMm).toBeCloseTo(-2, 6)   // eixo marcado ao contrário inverte "distal"
    expect(m.bordaMaisDistal).toBe('dorsal')
  })
  it('esfera ou eixo de um ponto só não dão número', () => {
    const p = exemplo(); p.calB = p.calA
    expect(Number.isFinite(medirRadioDistal(p, 25).mmPx)).toBe(false)
    const q = exemplo(); q.eixoB = q.eixoA
    const m = medirRadioDistal(q, 25)
    expect(Number.isFinite(m.inclinacaoPaGraus) || Number.isFinite(m.ulnaMenosRadioMm)).toBe(false)
    expect(m.estiloideMaisDistal).toBeNull()
  })
  it('os pontos de partida do exemplo dão valores finitos', () => {
    const m = medirRadioDistal({ ...INICIAL_RD }, 25)
    for (const v of [m.mmPx, m.inclinacaoPaGraus, m.alturaMm, m.ulnaMenosRadioMm, m.inclinacaoPerfilGraus]) expect(Number.isFinite(v)).toBe(true)
    expect(m.mmPx).toBeCloseTo(25 / 227, 6)   // escala estimada do exemplo real (≈0,11 mm/px)
  })
  it('no exemplo real (punho esquerdo), o estiloide fica à direita do canto ulnar e a ulna à esquerda; a borda volar à direita da dorsal', () => {
    expect(INICIAL_RD.estiloide.x).toBeGreaterThan(INICIAL_RD.cantoUlnar.x)
    expect(INICIAL_RD.cabecaUlna.x).toBeLessThan(INICIAL_RD.cantoUlnar.x)
    expect(INICIAL_RD.bordaVolar.x).toBeGreaterThan(INICIAL_RD.bordaDorsal.x)
    expect(EXEMPLO_REAL_RD.lado).toBe('Esquerdo')
  })
  it('a exportação do exemplo real leva o crédito, o lado da imagem e a escala estimada; só geometria e nenhuma faixa, alvo ou nome de desvio', () => {
    const d = dadosRadioDistal({ m: medirRadioDistal({ ...INICIAL_RD }, 25), real: infoExportacao(EXEMPLO_REAL_RD) })
    const rodape = montarRodape(d, new Date(2026, 11, 12)).linhas.join(' ')
    expect(rodape).toContain('Lucien Monfils')
    expect(rodape).toContain('CC BY-SA 4.0')
    expect(d.lateralidade).toMatch(/^Esquerdo/)
    expect(d.escala.tipo).toBe('estimada')
    expect(d.creditoLinks?.fonte).toContain('commons.wikimedia.org')
    const texto = JSON.stringify({ ...d, credito: '', creditoLinks: undefined }) + rodape.replace(d.credito ?? '', '')
    expect(texto).not.toMatch(/normal (é|de)|acima de \d|abaixo de \d|indica(do|ção) (de|da) (placa|parafuso|cirurgia)|recomenda-se|aceitável|Colles|Smith|Barton|variância|inclinação volar|inclinação dorsal|desvio dorsal|angulação dorsal/i)
    const local = dadosRadioDistal({ m: medirRadioDistal({ ...INICIAL_RD }, 25) })
    expect(local.lateralidade).toMatch(/não informado/)
    expect(local.credito).toBeUndefined()
  })
  it('a rota, a aba, o guia e a trilha existem; cada marco é de uma etapa só', () => {
    expect(MODULOS.some((m) => m.rota === 'radio-distal' && m.aba === 'rd' && m.regiao === 'Trauma')).toBe(true)
    expect(TRILHA.some((t) => t.rota === 'radio-distal')).toBe(true)
    expect(guiaDaRota('radio-distal').titulo).toMatch(/rádio distal/i)
    const vistos = ETAPAS_RD.flatMap((e) => e.marcos)
    expect(new Set(vistos).size).toBe(vistos.length)
    expect([...vistos].sort()).toEqual((Object.keys(INICIAL_RD) as ChRD[]).sort())
    expect(ETAPAS_RD.every((e) => e.acao.length <= 30)).toBe(true)
  })
})
