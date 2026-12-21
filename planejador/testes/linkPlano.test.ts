import { describe, expect, it } from 'vitest'
import { CFG, pontosIniciaisFratura } from '../../src/planejador/v2/fraturas/Fratura'
import { bloqueioMoldeFratura } from '../../src/planejador/v2/escala'
import { planoCompativel, incidenciaAoReabrir, chavesDaRota, codificar, decodificar, deFracao, emFracao, postosDoLink } from '../../src/planejador/v2/link'

const loja = (o: Record<string, string>) => { const k = Object.keys(o); return { length: k.length, key: (i: number) => k[i] ?? null, getItem: (x: string) => o[x] ?? null } }

describe('link do plano', () => {
  it('leva só as chaves do módulo, nunca outro módulo nem imagem', () => {
    const s = loja({
      'oq-sp-marcos:v2:olecrano:marcos:r12b': '{"a":{"x":1,"y":2}}', 'oq-sp-v2:olecrano:escolhas:r12b:opc': '{}',
      'oq-sp-marcos:v2:placa:real:marcos': '{}', 'oq-v2-janela': '{}', 'oq-sp-v2:olecrano:x': 'data:image/png;base64,AAAA',
    })
    expect(Object.keys(chavesDaRota('olecrano', s)).sort()).toEqual(['marcos:v2:olecrano:marcos:r12b', 'v2:olecrano:escolhas:r12b:opc'])
    expect(Object.keys(chavesDaRota('quadril', loja({ 'oq-sp-v2:atq:pelve-1': '[]' })))).toEqual(['v2:atq:pelve-1'])
  })
  it('codifica e decodifica sem perder nada (texto curto, seguro no endereço)', async () => {
    const d = { 'v2:olecrano:escolhas:r12b:opc': '{"com":0,"inst":1}', 'marcos:v2:olecrano:marcos:r12b': JSON.stringify({ calA: { x: 60, y: 1540 }, supA: { x: 385.5, y: 1010 } }) }
    const t = await codificar(d)
    expect(t).toMatch(/^[zj][A-Za-z0-9_-]+$/)
    expect(await decodificar(t)).toEqual(d)
    expect(await decodificar('zlixo!!')).toBeNull()
  })
  it('marcos em fração da imagem voltam ao lugar em outra resolução', () => {
    const f = emFracao({ a: { x: 250, y: 400 } }, 1000, 800)
    expect(deFracao(f, 2000, 1600).a).toEqual({ x: 500, y: 800 })
  })
})

describe('confirmações na radiografia própria', () => {
  const m = emFracao({ a: { x: 10, y: 20 }, b: { x: 50, y: 40 }, molde: { x: 70, y: 50 } }, 100, 100)
  it.each(['radio-distal', 'tornozelo'])('restaura o outro lado de %s sem confirmar o espelho', async (chave) => {
    const c = CFG[chave]
    const base = c.outroLado!.chaves[0], id = base + 'C'
    const espelho = { x: c.largura - c.inicial[base].x, y: c.inicial[base].y }
    const marcado = { x: c.largura / 4, y: c.altura / 2 }
    const plano = { m: { [id]: { x: 0.25, y: 0.5 }, alheioC: { x: 0.1, y: 0.1 } }, postos: [id] }
    const volta = await decodificar(await codificar({ plano: JSON.stringify(plano) }))
    const link = JSON.parse(volta!.plano)
    const pontos = pontosIniciaisFratura(c, link)
    expect(postosDoLink(link)).toEqual([id])
    expect(pontos[id]).toEqual(marcado)
    expect(pontos).not.toHaveProperty('alheioC')
    expect(pontosIniciaisFratura(c, { m: {} })[id]).toEqual(espelho)
    expect(pontosIniciaisFratura(c)[id]).toEqual(espelho)
  })
  it.each([[], ['a'], ['a', 'b']].map((postos) => ({ postos })))('preserva a lista $postos sem confirmar sugestões', async ({ postos }) => {
    const volta = await decodificar(await codificar({ plano: JSON.stringify({ m, postos }) }))
    const link = JSON.parse(volta!.plano)
    expect(postosDoLink(link)).toEqual(postos)
    expect(link.m.molde).toEqual(m.molde)
  })
  it('mantém links antigos e listas inválidas em revisão, ignorando coordenadas rejeitadas', () => {
    expect(postosDoLink({ m })).toEqual([])
    expect(postosDoLink({ m, postos: 'a' })).toEqual([])
    expect(postosDoLink({ m, postos: ['a', 'ausente'] })).toEqual(['a'])
  })
})

describe('reabertura e impressão de radiografia própria', () => {
  it('mantém a incidência declarada quando o menu não pergunta a vista', () => {
    const plano = { incidencia: 'ap', postos: ['calA', 'calB'], med: 1, mm: 25 }
    expect(planoCompativel('perfil', plano)).toBeNull()
    expect(planoCompativel('ap-perfil', plano)).toBeNull()
    expect(planoCompativel('perfil', { ...plano, incidencia: 'nao-sei' })).toBeNull()
    expect(planoCompativel('ap', plano)).toBe(plano)
    expect(planoCompativel('nao-sei', plano)).toBe(plano)
    expect(incidenciaAoReabrir('nao-sei', 'ap')).toBe('ap')
    expect(incidenciaAoReabrir(undefined, 'perfil')).toBe('perfil')
    expect(incidenciaAoReabrir('ap-perfil', 'perfil')).toBe('ap-perfil')
    expect(incidenciaAoReabrir(undefined, 'inválida')).toBe('nao-sei')
  })
  it('bloqueia o molde sem marcos, incidência, calibração ou escala válida', () => {
    expect(bloqueioMoldeFratura(false, 1, true, true)).toBeTruthy()
    expect(bloqueioMoldeFratura(true, 1, true, false)).toBeTruthy()
    for (const mm of [0, -1, NaN, Infinity]) expect(bloqueioMoldeFratura(true, mm, true, true)).toBeTruthy()
    expect(bloqueioMoldeFratura(true, 1, true, true)).toBeUndefined()
    expect(bloqueioMoldeFratura(true, 1, false, false)).toBeUndefined()
  })
  it('leva as escolhas do joelho e o alvo da osteotomia só no respectivo plano', async () => {
    const s = loja({ 'oq-sp-v2:joelho:caso:D:cortes': '{"fil":"anatomico","espF":10,"espT":12}', 'oq-sp-v2:hto:caso:D:alvo': '{"pct":58}' })
    expect(await decodificar(await codificar(chavesDaRota('joelho', s)))).toEqual({ 'v2:joelho:caso:D:cortes': '{"fil":"anatomico","espF":10,"espT":12}' })
    expect(await decodificar(await codificar(chavesDaRota('osteotomia', s)))).toEqual({ 'v2:hto:caso:D:alvo': '{"pct":58}' })
  })
})
