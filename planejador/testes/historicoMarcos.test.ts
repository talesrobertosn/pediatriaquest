import { describe, expect, it } from 'vitest'
import { anexoAoDesfazer, anexoAoRefazer, historicoComPostos, historicoMarcos as r, iniciarMarcos, pontosAlterados, type AcaoMarcos, type EstadoMarcos } from '../../src/planejador/nucleo/historicoMarcos'

type S = { a: number }
const rodar = (e: EstadoMarcos<S>, ...as: AcaoMarcos<S>[]) => as.reduce(r, e)

describe('histórico dos marcos com pinça', () => {
  it('desfazer → começar arraste → cancelar com o segundo dedo preserva Refazer e os marcos', () => {
    const e0 = rodar(iniciarMarcos<S>({ a: 0 }), { tipo: 'pegar' }, { tipo: 'mover', p: { a: 5 } }, { tipo: 'soltar' })
    const desfeito = rodar(e0, { tipo: 'desfazer' })
    expect(desfeito.p).toEqual({ a: 0 }); expect(desfeito.futuro).toHaveLength(1)
    const cancelado = rodar(desfeito, { tipo: 'pegar' }, { tipo: 'mover', p: { a: 9 } }, { tipo: 'cancelar' })
    expect(cancelado.p).toEqual({ a: 0 })
    expect(cancelado.futuro).toEqual([{ a: 5 }])
    expect(cancelado.passado).toEqual(desfeito.passado)
    expect(rodar(cancelado, { tipo: 'refazer' }).p).toEqual({ a: 5 })
  })
  it('arraste concluído limpa o Refazer (comportamento normal)', () => {
    const e = rodar(iniciarMarcos<S>({ a: 0 }), { tipo: 'pegar' }, { tipo: 'mover', p: { a: 5 } }, { tipo: 'soltar' }, { tipo: 'desfazer' }, { tipo: 'pegar' }, { tipo: 'mover', p: { a: 2 } }, { tipo: 'soltar' })
    expect(e.futuro).toEqual([]); expect(e.p).toEqual({ a: 2 })
  })
  it('cancelar sem toque em curso ou depois de soltar não muda nada', () => {
    const e = rodar(iniciarMarcos<S>({ a: 1 }), { tipo: 'pegar' }, { tipo: 'mover', p: { a: 3 } }, { tipo: 'soltar' })
    expect(rodar(e, { tipo: 'cancelar' })).toBe(e)
  })
  it('restaurar e o limite de 50 passos', () => {
    let e = iniciarMarcos<S>({ a: 0 })
    for (let i = 1; i <= 60; i++) e = rodar(e, { tipo: 'pegar' }, { tipo: 'mover', p: { a: i } }, { tipo: 'soltar' })
    expect(e.passado).toHaveLength(50)
    e = rodar(e, { tipo: 'restaurar', inicial: { a: 0 } }); expect(e.p).toEqual({ a: 0 })
    expect(rodar(e, { tipo: 'desfazer' }).p).toEqual({ a: 60 })
  })
})

describe('abrir plano salvo', () => {
  it('substituir entra no histórico: desfazer volta ao trabalho anterior', () => {
    const e = rodar(iniciarMarcos<S>({ a: 1 }), { tipo: 'pegar' }, { tipo: 'mover', p: { a: 4 } }, { tipo: 'soltar' }, { tipo: 'substituir', p: { a: 9 } })
    expect(e.p).toEqual({ a: 9 }); expect(rodar(e, { tipo: 'desfazer' }).p).toEqual({ a: 4 })
  })
})

describe('abrir plano: desfazer conjunto, cancelar e falhar', () => {
  const anexo = { antes: { escala: 0.36, filosofia: 'mecanico' }, depois: { escala: 0.42, filosofia: 'anatomico' } }
  it('desfazer a importação devolve marcos e o anexo de antes (escala, parâmetros) no mesmo passo; refazer devolve o depois', () => {
    const e = rodar(iniciarMarcos<S>({ a: 1 }), { tipo: 'substituir', p: { a: 9 }, anexo })
    expect(anexoAoDesfazer(e)).toEqual(anexo.antes)
    const d = rodar(e, { tipo: 'desfazer' })
    expect(d.p).toEqual({ a: 1 }); expect(anexoAoRefazer(d)).toEqual(anexo.depois)
    const r = rodar(d, { tipo: 'refazer' })
    expect(r.p).toEqual({ a: 9 }); expect(anexoAoDesfazer(r)).toEqual(anexo.antes)
  })
  it('passos de arraste não carregam anexo: desfazer um arraste não mexe na escala', () => {
    const e = rodar(iniciarMarcos<S>({ a: 1 }), { tipo: 'substituir', p: { a: 9 }, anexo }, { tipo: 'pegar' }, { tipo: 'mover', p: { a: 5 } }, { tipo: 'soltar' })
    expect(anexoAoDesfazer(e)).toBeUndefined()
    expect(anexoAoDesfazer(rodar(e, { tipo: 'desfazer' }))).toEqual(anexo.antes)
  })
  it('cancelar um toque depois de desfazer a importação preserva o estado e o Refazer com o anexo', () => {
    const e0 = rodar(iniciarMarcos<S>({ a: 1 }), { tipo: 'substituir', p: { a: 9 }, anexo }, { tipo: 'desfazer' })
    const e = rodar(e0, { tipo: 'pegar' }, { tipo: 'mover', p: { a: 3 } }, { tipo: 'cancelar' })
    expect(e).toEqual(e0); expect(anexoAoRefazer(e)).toEqual(anexo.depois)
  })
  it('importação recusada não despacha nada: o estado continua igual (falhar preserva tudo)', () => {
    const e0 = rodar(iniciarMarcos<S>({ a: 1 }), { tipo: 'pegar' }, { tipo: 'mover', p: { a: 2 } }, { tipo: 'soltar' }, { tipo: 'desfazer' })
    expect(e0.futuro).toHaveLength(1) // Refazer disponível, e nada além disso acontece sem despacho
  })
})

describe('confirmações e posições no mesmo histórico', () => {
  const inicial = iniciarMarcos({ pontos: { a: 0, b: 0 }, postos: new Set<string>() as ReadonlySet<string> })
  const aplicar = historicoComPostos<{ a: number; b: number }, string>
  it('desfaz e refaz as confirmações de uma aplicação, junto com as coordenadas', () => {
    const feito = aplicar(inicial, { tipo: 'substituir', p: { a: 5, b: 9 }, confirmar: ['a', 'b'] })
    expect([...feito.p.postos]).toEqual(['a', 'b'])
    const antes = aplicar(feito, { tipo: 'desfazer' })
    expect(antes.p).toEqual(inicial.p)
    expect(aplicar(antes, { tipo: 'refazer' }).p).toEqual(feito.p)
  })
  it('a pinça cancela só a confirmação do segundo marco e preserva a primeira', () => {
    const um = aplicar(aplicar(inicial, { tipo: 'pegar', confirmar: ['a'] }), { tipo: 'soltar' })
    const dois = aplicar(um, { tipo: 'pegar', confirmar: ['b'] })
    const volta = aplicar(aplicar(dois, { tipo: 'mover', p: { a: 0, b: 3 } }), { tipo: 'cancelar' })
    expect(volta).toEqual(um)
    expect([...volta.p.postos]).toEqual(['a'])
    expect(aplicar(volta, { tipo: 'desfazer' }).p).toEqual(inicial.p)
  })
})

describe('voltar ponto e remarcar (marcos com postos)', () => {
  type P = Record<'a' | 'b', { x: number; y: number }>
  const p0: P = { a: { x: 1, y: 1 }, b: { x: 2, y: 2 } }
  const ini = () => iniciarMarcos({ pontos: p0, postos: new Set<'a' | 'b'>(['a']) as ReadonlySet<'a' | 'b'> })
  type A = AcaoMarcos<P> & { confirmar?: readonly ('a' | 'b')[]; desconfirmar?: readonly ('a' | 'b')[] }
  const hr = (e: ReturnType<typeof ini>, ...as: A[]) => as.reduce((x, y) => historicoComPostos(x, y), e)

  it('pontosAlterados devolve o ponto que o último passo mexeu (posição ou posto)', () => {
    const e = hr(ini(), { tipo: 'substituir', p: { ...p0, b: { x: 9, y: 9 } }, confirmar: ['b'] })
    expect(pontosAlterados(e.passado[e.passado.length - 1], e.p)).toEqual(['b'])
    const e2 = hr(e, { tipo: 'substituir', p: e.p.pontos, desconfirmar: ['a'] })
    expect(pontosAlterados(e2.passado[e2.passado.length - 1], e2.p)).toEqual(['a'])
  })
  it('remarcar tira o ponto dos postos num passo só, e desfazer devolve', () => {
    const e = hr(ini(), { tipo: 'substituir', p: p0, desconfirmar: ['a'] })
    expect(e.p.postos.has('a')).toBe(false); expect(e.p.pontos).toEqual(p0)
    const d = hr(e, { tipo: 'desfazer' }); expect(d.p.postos.has('a')).toBe(true)
  })
  it('voltar ponto: pôr um ponto e desfazer o devolve a "não posto"; refazer o põe de novo', () => {
    const e = hr(ini(), { tipo: 'substituir', p: { ...p0, b: { x: 7, y: 7 } }, confirmar: ['b'] })
    expect(e.p.postos.has('b')).toBe(true)
    const d = hr(e, { tipo: 'desfazer' })
    expect(d.p.postos.has('b')).toBe(false); expect(d.p.pontos.b).toEqual({ x: 2, y: 2 })
    expect(hr(d, { tipo: 'refazer' }).p.pontos.b).toEqual({ x: 7, y: 7 })
  })
  it('pegar e soltar sem mexer não vira passo (Voltar ponto não fica "parado") e preserva o Refazer', () => {
    const mexido = hr(ini(), { tipo: 'pegar' }, { tipo: 'mover', p: { ...p0, a: { x: 5, y: 5 } } }, { tipo: 'soltar' })
    const desfeito = hr(mexido, { tipo: 'desfazer' })
    const clique = hr(desfeito, { tipo: 'pegar', confirmar: ['a'] }, { tipo: 'soltar' })
    expect(clique.passado).toHaveLength(0); expect(clique.futuro).toHaveLength(1)
  })
  it('tocar num ponto ainda sugerido o confirma: isso é um passo (e Voltar ponto o devolve a sugestão)', () => {
    const e = hr(ini(), { tipo: 'pegar', confirmar: ['b'] }, { tipo: 'soltar' })
    expect(e.p.postos.has('b')).toBe(true); expect(e.passado).toHaveLength(1)
    expect(hr(e, { tipo: 'desfazer' }).p.postos.has('b')).toBe(false)
  })
})
