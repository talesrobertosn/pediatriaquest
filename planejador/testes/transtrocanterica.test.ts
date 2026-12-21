import { describe, expect, it } from 'vitest'
import { ETAPAS_TT, EXEMPLO_REAL_TT, INICIAL_TT, medirTranstrocanterica, type ChTT } from '../../src/planejador/modulos/ModuloTranstrocanterica'
import { infoExportacao } from '../../src/planejador/modulos/exemploReal'
import { dadosTranstrocanterica, montarRodape } from '../../src/planejador/ui/dadosExportacao'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { MODULOS, TRILHA } from '../../src/planejador/casca/rotas'
import { guiaDaRota } from '../../src/planejador/casca/guias'

/** Geometria conhecida: colo a 135° da diáfise, cabeça de 100 px, esfera de 50 px = 25 mm (0,5 mm/px). */
function exemplo(): Record<ChTT, Vec> {
  const p = { ...INICIAL_TT }
  p.calA = vec(0, 0); p.calB = vec(50, 0)
  // diáfise vertical para baixo; eixo do colo sobe a 45° para medial: 180 − 45 = 135°
  p.diafA = vec(100, 300); p.diafB = vec(100, 500)
  p.coloA = vec(150, 190); p.coloB = vec(170, 210) // meio (160, 200)
  p.cabecaA = vec(210, 100); p.cabecaB = vec(310, 200) // centro (260, 150)? ajustado abaixo
  // centro da cabeça no eixo a 45° do meio do colo: (160 + 60, 200 − 60) = (220, 140); diâmetro 100 px
  p.cabecaA = vec(220 - 50, 140); p.cabecaB = vec(220 + 50, 140)
  p.calcarA = vec(100, 250); p.calcarB = vec(100, 270)
  // outro lado: 130° (diferença −5° esperada para lado fraturado 135° → +5°)
  const r = (130 * Math.PI) / 180
  p.diafCA = vec(600, 300); p.diafCB = vec(600, 500)
  p.coloCA = vec(560, 200); p.coloCB = vec(560, 200)
  const dir = vec(-Math.sin(Math.PI - r), -Math.cos(Math.PI - r)) // 50° da vertical para cima, para medial (−x)
  p.cabecaCA = vec(560 + dir.x * 80 - 45, 200 + dir.y * 80); p.cabecaCB = vec(560 + dir.x * 80 + 45, 200 + dir.y * 80)
  return p
}

describe('fratura transtrocantérica: medidas definidas só pelos pontos', () => {
  it('escala pela esfera, ângulo colo-diáfise, diâmetro da cabeça e cortical medial', () => {
    const m = medirTranstrocanterica(exemplo(), 25)
    expect(m.mmPx).toBeCloseTo(0.5, 6)
    expect(m.cdGraus).toBeCloseTo(135, 6)
    expect(m.cabecaMm).toBeCloseTo(50, 6)
    expect(m.cdContraGraus).toBeCloseTo(130, 6)
    expect(m.diferencaCdGraus).toBeCloseTo(5, 6)
    expect(m.corticalMedialMm).toBeCloseTo(10, 6)
  })
  it('o ângulo não depende da escala; os milímetros dependem', () => {
    const a = medirTranstrocanterica(exemplo(), 25), b = medirTranstrocanterica(exemplo(), 50)
    expect(b.cdGraus).toBeCloseTo(a.cdGraus, 9)
    expect(b.cabecaMm).toBeCloseTo(2 * a.cabecaMm, 9)
  })
  it('esfera com os dois pontos juntos não gera número (o plano é recusado no ensaio)', () => {
    const p = exemplo(); p.calB = p.calA
    expect(Number.isFinite(medirTranstrocanterica(p, 25).cabecaMm)).toBe(false)
  })
  it('os marcos de partida da radiografia real dão valores finitos, com a esfera da imagem', () => {
    const m = medirTranstrocanterica(INICIAL_TT, 25)
    for (const v of Object.values(m)) expect(Number.isFinite(v)).toBe(true)
    expect(m.mmPx).toBeCloseTo(25 / 112, 3)
    // fratura à direita do paciente = à esquerda da imagem
    expect(INICIAL_TT.cabecaA.x).toBeLessThan(INICIAL_TT.cabecaCA.x)
    expect(EXEMPLO_REAL_TT.lado).toBe('Direito')
  })
})

describe('fratura transtrocantérica: exportação sem alvo nem implante', () => {
  const d = dadosTranstrocanterica({ m: medirTranstrocanterica(INICIAL_TT, 25), real: infoExportacao(EXEMPLO_REAL_TT) })
  it('crédito da radiografia real, lado, escala estimada (diâmetro da esfera suposto) e o aviso de que a conduta é do usuário', () => {
    expect(d.regiao).toContain('radiografia real')
    expect(d.lateralidade).toMatch(/^Direito/)
    expect(d.escala.tipo).toBe('estimada')
    expect(d.escala.texto).toMatch(/diâmetro suposto/)
    const rodape = montarRodape(d, new Date(2026, 11, 12)).linhas.join(' ')
    expect(rodape).toContain('Hellerhoff')
    expect(rodape).toContain('CC BY-SA 4.0')
    expect(d.avisos.join(' ')).toMatch(/não tem faixa, alvo nem recomendação/)
    const local = dadosTranstrocanterica({ m: medirTranstrocanterica(INICIAL_TT, 25) })
    expect(local.escala.tipo).toBe('calibrada')
    expect(local.credito).toBeUndefined()
  })
  it('nenhuma linha de medida traz faixa, alvo ou implante', () => {
    const texto = d.grupos.flatMap((g) => g.linhas.map((l) => `${l.nome} ${l.valor} ${l.nota ?? ''}`)).join(' ')
    expect(texto).not.toMatch(/faixa|alvo|ideal|normal|recomend|haste|parafuso|ponta-ápice/i)
  })
})

describe('fratura transtrocantérica: acesso e roteiro do R1', () => {
  it('aparece em Trauma e também em Quadril, com guia próprio e na trilha', () => {
    const m = MODULOS.find((x) => x.rota === 'transtrocanterica')!
    expect(m.regiao).toBe('Trauma'); expect(m.tambemEm).toContain('Quadril'); expect(m.aba).toBe('tt')
    expect(guiaDaRota('transtrocanterica').titulo).toContain('transtrocantérica')
    expect(TRILHA.some((t) => t.rota === 'transtrocanterica')).toBe(true)
  })
  it('cada marco pertence a uma etapa só, e todos têm etapa', () => {
    const todos = ETAPAS_TT.flatMap((e) => e.marcos)
    expect(new Set(todos).size).toBe(todos.length)
    expect([...todos].sort()).toEqual(Object.keys(INICIAL_TT).sort())
  })
})
