import { describe, expect, it } from 'vitest'
import { ETAPAS_TZ, EXEMPLO_REAL_TZ, INICIAL_TZ, medirTornozelo, type ChTZ } from '../../src/planejador/modulos/ModuloTornozelo'
import { infoExportacao } from '../../src/planejador/modulos/exemploReal'
import { dadosTornozelo, montarRodape } from '../../src/planejador/ui/dadosExportacao'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { MODULOS, TRILHA } from '../../src/planejador/casca/rotas'
import { guiaDaRota } from '../../src/planejador/casca/guias'
import { nomeMarco } from '../../src/planejador/modulos/nomesMarcos'

/** Geometria conhecida: esfera de 50 px = 25 mm (0,5 mm/px); plafond horizontal; cúpula inclinada 5°. */
function exemplo(): Record<ChTZ, Vec> {
  const p = { ...INICIAL_TZ }
  p.calA = vec(0, 0); p.calB = vec(50, 0)
  p.plafondA = vec(100, 100); p.plafondB = vec(300, 100)
  const r = (5 * Math.PI) / 180
  p.domoA = vec(100, 120); p.domoB = vec(100 + 200 * Math.cos(r), 120 + 200 * Math.sin(r))
  p.cecA = vec(300, 140); p.cecB = vec(312, 140)   // 12 px = 6 mm
  p.tfA = vec(80, 80); p.tfB = vec(80, 80 + 0)      // corrigido abaixo
  p.tfB = vec(90, 80)                               // 10 px = 5 mm
  return p
}

describe('fratura do tornozelo: medidas definidas só pelos pontos', () => {
  it('escala pela esfera, ângulo plafond-cúpula e as duas distâncias', () => {
    const m = medirTornozelo(exemplo(), 25)
    expect(m.mmPx).toBeCloseTo(0.5, 6)
    expect(m.inclinacaoTalusGraus).toBeCloseTo(5, 6)
    expect(m.espacoMedialMm).toBeCloseTo(6, 6)
    expect(m.espacoTibiofibularMm).toBeCloseTo(5, 6)
  })
  it('o ângulo não depende da escala nem do sentido em que os pontos foram marcados', () => {
    const p = exemplo(); const a = medirTornozelo(p, 25), b = medirTornozelo(p, 50)
    expect(b.inclinacaoTalusGraus).toBeCloseTo(a.inclinacaoTalusGraus, 9)
    expect(b.espacoMedialMm).toBeCloseTo(2 * a.espacoMedialMm, 9)
    const inv = { ...p, domoA: p.domoB, domoB: p.domoA }
    expect(medirTornozelo(inv, 25).inclinacaoTalusGraus).toBeCloseTo(5, 6)
  })
  it('esfera degenerada ou linha de um ponto só não dão número', () => {
    const p = exemplo(); p.calB = p.calA
    expect(Number.isFinite(medirTornozelo(p, 25).mmPx)).toBe(false)
    const q = exemplo(); q.domoB = q.domoA
    expect(Number.isFinite(medirTornozelo(q, 25).inclinacaoTalusGraus)).toBe(false)
  })
  it('os pontos de partida do exemplo dão valores finitos', () => {
    const m = medirTornozelo({ ...INICIAL_TZ }, 25)
    for (const v of [m.mmPx, m.inclinacaoTalusGraus, m.espacoMedialMm, m.espacoTibiofibularMm]) expect(Number.isFinite(v)).toBe(true)
    expect(m.mmPx).toBeCloseTo(25 / 227, 6)   // escala estimada do exemplo real (≈0,11 mm/px)
  })
  it('no exemplo real (tornozelo direito), a fíbula e o lado lateral ficam à esquerda da imagem', () => {
    expect(INICIAL_TZ.plafondA.x).toBeLessThan(INICIAL_TZ.plafondB.x)
    expect(INICIAL_TZ.tfA.x).toBeLessThan(INICIAL_TZ.cecA.x)
    expect(EXEMPLO_REAL_TZ.lado).toBe('Direito')
  })
  it('a exportação do exemplo real leva o crédito, o lado da imagem e a escala estimada, e nenhuma faixa ou alvo', () => {
    const d = dadosTornozelo({ m: medirTornozelo({ ...INICIAL_TZ }, 25), real: infoExportacao(EXEMPLO_REAL_TZ) })
    const rodape = montarRodape(d, new Date(2026, 11, 12)).linhas.join(' ')
    expect(rodape).toContain('Hellerhoff')
    expect(rodape).toContain('CC BY-SA 4.0')
    expect(d.lateralidade).toMatch(/^Direito/)
    expect(d.escala.tipo).toBe('estimada')
    const texto = JSON.stringify(d) + rodape
    expect(texto).not.toMatch(/normal (é|de)|acima de \d|abaixo de \d|indica(do|ção) (de|da) (placa|parafuso|cirurgia)|recomenda-se/i)
    const local = dadosTornozelo({ m: medirTornozelo({ ...INICIAL_TZ }, 25) })
    expect(local.lateralidade).toMatch(/não informado/)
  })
  it('a rota, o guia e a trilha existem; cada marco é de uma etapa só', () => {
    expect(MODULOS.some((m) => m.rota === 'tornozelo' && m.regiao === 'Trauma')).toBe(true)
    expect(TRILHA.some((t) => t.rota === 'tornozelo')).toBe(true)
    expect(guiaDaRota('tornozelo').titulo).toMatch(/tornozelo/i)
    const vistos = ETAPAS_TZ.flatMap((e) => e.marcos)
    expect(new Set(vistos).size).toBe(vistos.length)
    expect([...vistos].sort()).toEqual((Object.keys(INICIAL_TZ) as ChTZ[]).sort())
    expect(ETAPAS_TZ.every((e) => e.acao.length <= 30)).toBe(true)
    expect(nomeMarco('cecA')).toBe('cecA') // nomes do tornozelo ficam no próprio módulo
  })
})
