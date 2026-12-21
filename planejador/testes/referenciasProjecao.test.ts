import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { textoReferencia } from '../../src/planejador/v2/laudo/referencias'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { referenciaDoCartao } from '../../src/planejador/v2/Tela'

describe('referências de acordo com a medida e a projeção', () => {
  it('usa o talocrural para comparação entre os lados, sem classificar a medida isolada', () => {
    const c = CFG.tornozelo
    const m = c.medidas(c.inicial, 1, true, {}).find(x => x.rot === 'Talocrural')!
    expect(textoReferencia('tornozelo', m)).toContain('Compare os lados')
    expect(textoReferencia('tornozelo', m)).toContain('78,5°')
    expect(m.atencao).toBeFalsy()
    expect(m.status).toBeUndefined()
  })
  it('sem incidência e calibração confirmadas, evita alertas de estresse e de projeção', () => {
    const c = CFG.tornozelo
    const ms = c.medidas(c.inicial, 1, false, {})
    for (const rot of ['Espaço claro medial', 'Tibiofibular', 'Sobreposição', 'Inclinação do tálus']) {
      const m = ms.find(x => x.rot === rot)!
      expect(m.atencao).toBeFalsy()
      expect(m.status).toBeUndefined()
    }
    expect(ms.find(x => x.rot === 'Sobreposição')?.nota).toContain('AP e mortise')
  })
  it('só compara a soma de AP e perfil com o limite em milímetros após calibração', () => {
    const c = CFG['transtrocanterica:dhs-pos']
    const [soma, ap, perfil] = c.medidas(c.inicial, 1, true, {})
    expect(textoReferencia('transtrocanterica', soma)).toContain('25 mm')
    for (const m of [ap, perfil, c.medidas(c.inicial, 1, false, {})[0]]) {
      expect(textoReferencia('transtrocanterica', m)).not.toContain('25 mm')
      expect(m.atencao).toBeFalsy()
    }
  })
  it('não aplica o limite da TAD medida ao perfil simulado', () => {
    const c = CFG.transtrocanterica, impl = c.implante!
    const plano = impl.planejar!({ ...c.inicial, ...impl.inicial }, 0.2, impl.opcoes, { medido: true, propria: false, escolha: {} })!
    const m = plano.resumo.find(x => x.rot === 'TAD estimada')!
    expect(textoReferencia('transtrocanterica', m)).toContain('Perfil simulado')
    expect(textoReferencia('transtrocanterica', m)).not.toContain('25 mm')
    expect(m.atencao).toBeFalsy()
    const ponta = plano.escolhas.find(x => x.rot === 'Ponta')!
    expect(ponta.regra).toContain('regra do modelo, sem fonte')
    expect(JSON.stringify([ponta, plano.escolhas.find(x => x.rot === 'TAD estimada')])).not.toMatch(/25 mm|abaixo de 25/)
  })
  it('descreve a cortical medial sem inferir a direção do desvio', () => {
    const c = CFG.transtrocanterica
    const m = c.medidas(c.inicial, 1, true, {}).find(x => x.rot === 'Cortical medial')!
    expect(textoReferencia('transtrocanterica', m)).toMatch(/sem direção.*Mao et al.*figuras 1 e 2/)
    expect(m.atencao).toBeFalsy()
  })
  it.each([0, 901])('distingue a posição da placa da altura da cabeça umeral, modelo %i', philos => {
    const c = CFG['umero-proximal'], impl = c.implante!
    const m = impl.medidas({ ...c.inicial, ...impl.inicial }, 0.2, { ...impl.opcoes, philos }).find(x => x.rot === 'Placa × tubérculo maior')!
    expect(m.ref).toContain('abaixo do topo do tubérculo maior')
    expect(m.ajuda).toBeUndefined()
  })
  it('não atribui fonte a uma regra de modelo sem fonte', () => {
    expect(referenciaDoCartao({}, '', 'até 5 mm, regra do modelo, sem fonte')).toContain('sem fonte')
  })
})

describe('Mortalha e sindesmose', () => {
  it('mantém a medida descritiva e a fonte sem inferir estabilidade nem aplicar o corte de estresse', async () => {
    const { avaliarLaudo } = await import('../../src/planejador/v2/laudo/avaliar')
    const { LAUDOS } = await import('../../src/planejador/v2/laudo/dados')
    const { referenciaLinha } = await import('../../src/planejador/v2/laudo/prontuario')
    const r = avaliarLaudo(LAUDOS.tornozelo, [
      { rot: 'Espaço claro medial', id: '2.1-espaco-medial', val: '7', un: 'mm' },
      { rot: 'Sobreposição', id: '2.4-sobreposicao-tibiofibular', val: '2', un: 'mm' },
      { rot: 'Comprimento da fíbula', id: '2.7-comprimento-fibula', val: '3', un: 'mm' },
      { rot: 'Tibiofibular', id: '2.3-espaco-tibiofibular', val: '4', un: 'mm' },
    ])
    const [medial, sobre, comprimento] = ['2.1-espaco-medial', '2.4-sobreposicao-tibiofibular', '2.7-comprimento-fibula']
      .map(id => r.linhas.find(l => l.id === id)!)
    for (const l of [medial, sobre, comprimento]) expect(l.status).toBe('sem-referencia')
    expect(referenciaLinha('tornozelo', medial)).toMatch(/carga.*Guild/)
    expect(referenciaLinha('tornozelo', medial)).not.toMatch(/[45] mm/)
    expect(referenciaLinha('tornozelo', sobre)).toMatch(/AP.*42%.*mortalha.*1 mm.*Harper.*156/)
    expect(referenciaLinha('tornozelo', comprimento)).toMatch(/2,57 mm.*Panchbhavi.*91/)
    expect(r.classificacoes.find(c => c.def.id === 'estabilidade')?.sugerida).toBeNull()
  })

  it('suspende o veredito do espaço tibiofibular quando os pontos estão fora do nível', async () => {
    const { lerCartoes } = await import('../../src/planejador/v2/laudo/Laudo')
    const { lerLinhas } = await import('../../src/planejador/v2/laudo/avaliar')
    const { LAUDOS } = await import('../../src/planejador/v2/laudo/dados')
    const { referenciaLinha, podeCompararLinha } = await import('../../src/planejador/v2/laudo/prontuario')
    const c = CFG.tornozelo
    const m = c.medidas(c.inicial, 1, true, {}).find(x => x.rot === 'Tibiofibular')!
    expect(m.faixa).toBe('tibiofibular-nivel-pendente')
    expect(m.atencao).toBeFalsy()
    const [l] = lerLinhas(LAUDOS.tornozelo, lerCartoes([m]))
    expect(l.status).toBe('sem-referencia')
    expect(podeCompararLinha('tornozelo', l)).toBe(false)
    expect(referenciaLinha('tornozelo', l)).toMatch(/nível de 10 mm.*3314.*regra do modelo/)
  })
})
