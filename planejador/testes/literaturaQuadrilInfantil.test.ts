import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { diferencaKlein, linhaDeKlein, REFERENCIAS_QUADRIL_INFANTIL as R } from '../../src/planejador/nucleo/quadrilInfantil'
import { CFG, cfgPropria } from '../../src/planejador/v2/fraturas/Fratura'
import { VISTAS_EPIFISE } from '../../src/planejador/v2/fraturas/quadrilInfantil'
import { alertaMigracao, AVISO_KLEIN, AVISO_PERFIL } from '../../src/planejador/v2/laudo/criteriosQuadrilInfantil'
import { avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS, laudoDe } from '../../src/planejador/v2/laudo/dados'
import { lerCartoes } from '../../src/planejador/v2/laudo/Laudo'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const rota = 'quadril-infantil'
const ddh = CFG[rota]
const epifise = CFG[rota + ':epifisiolise']
const rx = { url: 'blob:teste', w: 1000, h: 800, nome: 'teste.jpg', incidencia: 'ap' as const }
const ap = cfgPropria(epifise, rx)
const laudo = LAUDOS[rota]

describe('Quadril infantil, limites da AP', () => {
  it('o ponto médio da metáfise dá um quadrante, nunca o percentual de Reimers', () => {
    const m = ddh.medidas(ddh.inicial, NaN, false, ddh.opcoes!)
    expect(m.find(x => x.rot === 'Reimers direito')?.val).toBe('—')
    expect(m.find(x => x.rot === 'Quadrante direito (ponto H)')?.nota).toMatch(/metáfise/)
    expect(m.find(x => x.rot === 'Reimers esquerdo')?.val).not.toBe('—')
    expect(avaliarLaudo(laudo, lerCartoes(m)).sintese.frase).not.toMatch(/luxado|displasia/i)
  })
  it('a imagem própria exige confirmação separada dos núcleos', () => {
    const c = cfgPropria(ddh, rx)
    expect(c.opcoes).toMatchObject({ nucleoD: 0, nucleoE: 0, pc: 0 })
    const valores = c.medidas(c.inicial, NaN, false, { ...c.opcoes, nucleoD: 1 })
    expect(valores.find(x => x.rot === 'Reimers direito')?.val).not.toBe('—')
    expect(valores.find(x => x.rot === 'Reimers esquerdo')?.val).toBe('—')
  })
  it('o encaminhamento por migração na paralisia cerebral usa > 30%, sem estender a outros contextos', () => {
    expect(alertaMigracao(30, true)).toBe(false)
    expect(alertaMigracao(30.1, true)).toBe(true)
    expect(alertaMigracao(90, false)).toBe(false)
    expect(alertaMigracao(NaN, true)).toBe(false)
    expect(R.indiceAcetabularGraus.faixas.map(x => x.media)).toEqual([27.5, 23.5, 20])
  })
})

describe('Epifisiólise, uma incidência por vez', () => {
  it('o perfil isolado nunca exibe Klein, distância em mm ou grau de Southwick', () => {
    const m = epifise.medidas(epifise.inicial, 0.1, true, {})
    expect(m.map(x => x.un)).toEqual(['°'])
    expect(m[0].val).not.toBe('—')
    expect(avaliarLaudo(laudo, lerCartoes(m)).sintese.frase).toContain('Sem graduação')
    expect(AVISO_PERFIL).toMatch(/evite a posição de rã/)
    expect(VISTAS_EPIFISE.map(v => v.v)).toEqual(['ap', 'perfil'])
  })
  it('afasta as condutas de displasia das aulas de Perthes e epifisiólise', () => {
    expect(laudoDe(rota + ':perthes')?.conduta).toEqual({})
    expect(Object.keys(laudoDe(rota + ':epifisiolise')!.conduta)).toEqual(['epifisiolise'])
    expect(laudoDe(rota)?.conduta.epifisiolise).toBeUndefined()
    expect(laudoDe(rota + ':epifisiolise')?.classificacoes).toEqual([])
  })
  it('a AP usa as duas tangentes, só calcula mm com escala real e não carrega marcos do perfil', () => {
    expect(ap.inicial.fiseA).toBeUndefined()
    expect(ap.etapas.slice(1, -1).every(x => x.vista === 'AP')).toBe(true)
    const p = {
      coloAD: vec(10, 100), coloBD: vec(160, 100), dentroD: vec(120, 130), epifD: vec(10, 65),
      coloAE: vec(400, 100), coloBE: vec(250, 100), dentroE: vec(270, 130), epifE: vec(400, 85),
    }
    expect(ap.medidas(p, 0.1, false, {})[2].val).toBe('—')
    const m = ap.medidas(p, 0.1, true, {})
    expect(m.map(x => x.val)).toEqual(['corta', 'corta', '2,0'])
    expect(avaliarLaudo(laudo, lerCartoes(m)).sintese.frase).toContain('AP bilateral')
    expect(AVISO_KLEIN).toContain('±2,16 mm')
    expect(cfgPropria(epifise, { ...rx, incidencia: 'perfil' }).inicial.coloAD).toBeUndefined()
  })
  it('a distância do lado sem interseção não é somada à largura contralateral', () => {
    expect(diferencaKlein(-8, 3)).toBe(3)
    expect(diferencaKlein(-1, -2)).toBe(0)
    expect(diferencaKlein(NaN, 0)).toBeNaN()
    expect(linhaDeKlein(vec(0, 0), vec(5, 0), vec(3, 5), vec(3, -1), -1).mm).toBeNaN()
  })
  it('cada ponto tem instrução e as projeções degeneradas não lançam exceção ao desenhar', () => {
    for (const c of [ddh, CFG[rota + ':perthes'], epifise, ap]) {
      for (const id of c.etapas.slice(1, -1).flatMap(e => e.marcos)) expect(fraseEspecifica(rota, id), id).toBeTruthy()
      const nulos = Object.fromEntries(Object.keys(c.inicial).map(id => [id, vec(0, 0)]))
      expect(() => c.extras?.(nulos, NaN, 1, 'conferir', '', false, {})).not.toThrow()
    }
  })
})
