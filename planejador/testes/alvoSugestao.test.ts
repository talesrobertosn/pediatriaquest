import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { historicoComPostos, iniciarMarcos } from '../../src/planejador/nucleo/historicoMarcos'
import { aceitarSugestoes, estadoDosPontos, etapaSeguinte, etapaSugerida, idsAltas, pontoDoToque, pontoParaAceitar, posicoesExibidas, semPosicaoDoExemplo, textoContagem, type Sugestao } from '../../src/planejador/v2/fraturas/alvoSugestao'
import { marcosDesenhados } from '../../src/planejador/v2/fraturas/coresMarcar'

// transtrocantérica na radiografia própria: a cabeça (2 pontos), o colo (2) e a diáfise (2)
const etapas = [{ marcos: ['cabA', 'cabB'] }, { marcos: ['coloA', 'coloB'] }, { marcos: ['diaA', 'diaB'] }]
const exemplo: Record<string, Vec> = { cabA: vec(100, 100), cabB: vec(120, 140), coloA: vec(150, 160), coloB: vec(170, 180), diaA: vec(200, 300), diaB: vec(210, 400) }
const sug = new Map<string, Sugestao>([
  ['cabA', { p: vec(300, 220), nivel: 'alta' }], // a cabeça de verdade, longe da asa do ilíaco do exemplo
  ['coloA', { p: vec(330, 260), nivel: 'moderada' }],
  ['diaA', { p: vec(360, 500), nivel: 'alta' }],
])
const nenhum = new Set<string>()

describe('alvo do passo Marcar segue a sugestão (radiografia própria)', () => {
  it('com sugestão, o alvo vai para a posição sugerida, com o nível de confiança', () => {
    const est = estadoDosPontos(etapas[0].marcos, nenhum, sug)
    expect(est[0]).toEqual({ k: 'cabA', modo: 'sugestao', p: vec(300, 220), nivel: 'alta' })
    const pv = posicoesExibidas(exemplo, nenhum, sug)
    expect(pv.cabA).toEqual(vec(300, 220))
    expect(pv.cabA).not.toEqual(exemplo.cabA)
    // o ponto que a pessoa já pôs fica onde ela pôs, mesmo com sugestão
    expect(posicoesExibidas({ ...exemplo, cabA: vec(1, 2) }, new Set(['cabA']), sug).cabA).toEqual(vec(1, 2))
    expect(pontoParaAceitar(etapas[0].marcos, nenhum, sug)).toBe('cabA')
  })

  it('sem sugestão, não há alvo na imagem: o ponto do exemplo não é desenhado e o toque põe esse ponto', () => {
    const desenhados = marcosDesenhados(new Set(Object.keys(exemplo)), etapas, 0, nenhum, true)
    expect([...desenhados].sort()).toEqual(['cabA', 'cabB'])
    const naImagem = semPosicaoDoExemplo(desenhados, nenhum, sug)
    expect(naImagem.has('cabB')).toBe(false)
    expect(naImagem.has('cabA')).toBe(true)
    expect(estadoDosPontos(['cabB'], nenhum, sug)[0].modo).toBe('marque')
    expect(pontoDoToque(etapas[0].marcos, nenhum, sug)).toBe('cabB')
    // sem rodar o Medir sozinho: nada da etapa aparece na posição do exemplo
    expect(semPosicaoDoExemplo(desenhados, nenhum, new Map()).size).toBe(0)
    // depois de posto pela pessoa, aparece
    expect(semPosicaoDoExemplo(desenhados, new Set(['cabB']), new Map()).has('cabB')).toBe(true)
  })

  it('as sugestões das outras etapas ficam escondidas (uma medida de cada vez)', () => {
    const desenhados = marcosDesenhados(new Set(Object.keys(exemplo)), etapas, 0, nenhum, true)
    const naImagem = semPosicaoDoExemplo(desenhados, nenhum, sug)
    expect(naImagem.has('coloA') || naImagem.has('diaA')).toBe(false)
  })

  it('aceitar conta como ponto posto pela pessoa, na posição sugerida, num passo só de desfazer', () => {
    const novos = aceitarSugestoes(['cabA', 'cabB'], nenhum, sug)
    expect(novos).toEqual({ cabA: vec(300, 220) }) // o sem sugestão não entra
    const h0 = iniciarMarcos({ pontos: exemplo, postos: new Set<string>() as ReadonlySet<string> })
    const h1 = historicoComPostos(h0, { tipo: 'substituir', p: { ...exemplo, ...novos }, confirmar: Object.keys(novos) })
    expect(h1.p.postos.has('cabA')).toBe(true)
    expect(h1.p.pontos.cabA).toEqual(vec(300, 220))
    expect(h1.passado).toHaveLength(1)
    // aceitar a mesma posição de antes também confirma (o redutor confirma pelos ids, não pela mudança)
    const h2 = historicoComPostos(h0, { tipo: 'substituir', p: exemplo, confirmar: ['cabB'] })
    expect(h2.p.postos.has('cabB')).toBe(true)
    // já posto: aceitar não muda nada
    expect(aceitarSugestoes(['cabA'], new Set(['cabA']), sug)).toEqual({})
  })

  it('"Aceitar todas as altas" pega só as altas que faltam; depois segue para o próximo ponto que falta', () => {
    expect(idsAltas(nenhum, sug).sort()).toEqual(['cabA', 'diaA'])
    expect(idsAltas(new Set(['cabA']), sug)).toEqual(['diaA'])
    expect(idsAltas(nenhum, sug, new Set(['cabA']))).toEqual(['cabA'])
    // na etapa 0 ainda falta cabB: fica
    expect(etapaSeguinte(etapas, 0, new Set(['cabA', 'diaA']))).toBe(0)
    // etapa 0 completa: vai à 1
    expect(etapaSeguinte(etapas, 0, new Set(['cabA', 'cabB']))).toBe(1)
    // a 1 já feita: pula para a 2
    expect(etapaSeguinte(etapas, 0, new Set(['cabA', 'cabB', 'coloA', 'coloB']))).toBe(2)
    // última completa: volta à primeira que falta
    expect(etapaSeguinte(etapas, 2, new Set(['cabA', 'cabB', 'diaA', 'diaB']))).toBe(1)
    // tudo posto: fica
    expect(etapaSeguinte(etapas, 1, new Set(Object.keys(exemplo)))).toBe(1)
  })

  it('o contador do painel', () => {
    expect(textoContagem(11, 19, 2)).toBe('Sugeri 11 de 19; 2 nesta etapa.')
    expect(textoContagem(11, 19, 0)).toBe('Sugeri 11 de 19; nenhum nesta etapa.')
  })
})

describe('ordem da superfície articular do punho em PA', () => {
  const ids = ['estiloide', 'cantoUlnar']
  const s = new Map<string, Sugestao>(ids.map(id => [id, { p: vec(30, 50), nivel: 'moderada' }]))
  const tres = new Set(['estiloide'])
  it('com proposta para o estiloide, não coloca o canto por engano no primeiro toque', () => {
    const parcial = new Map([['estiloide', s.get('estiloide')!]])
    expect(pontoDoToque(ids, nenhum, parcial)).toBeUndefined()
    expect(pontoDoToque(ids, tres, parcial)).toBe('cantoUlnar')
  })
  it('só desenha e aceita o alvo 4 depois de conferir o 3', () => {
    const parcial = new Map([['cantoUlnar', s.get('cantoUlnar')!]])
    expect(pontoParaAceitar(ids, nenhum, parcial)).toBeUndefined()
    expect(pontoParaAceitar(ids, tres, parcial)).toBe('cantoUlnar')
    expect([...semPosicaoDoExemplo(new Set(ids), nenhum, s)]).toEqual(['estiloide'])
    expect(Object.keys(aceitarSugestoes(ids, nenhum, s))).toEqual(['estiloide'])
    expect(Object.keys(aceitarSugestoes(ids, tres, s))).toEqual(['cantoUlnar'])
  })
})

it('revisa primeiro as sugestões da PA e depois as do perfil, deixando lacunas manuais para o fim', () => {
  const passos = ['estiloide', 'cantoUlnar', 'degrau', 'eixoLA', 'bordaDorsal'].map(id => ({ marcos: [id] }))
  const mapa = new Map(['estiloide', 'cantoUlnar', 'eixoLA'].map(id => [id, sug.get('cabA')!]))
  const postos = new Set<string>()
  for (const i of [0, 1, 3]) {
    expect(etapaSugerida(passos, postos, mapa)).toBe(i)
    postos.add(passos[i].marcos[0])
  }
  expect(etapaSugerida(passos, postos, mapa)).toBeUndefined()
  mapa.delete('estiloide')
  expect(etapaSugerida(passos, nenhum, mapa)).toBe(3)
})
