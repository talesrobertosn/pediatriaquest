import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { lerMarcos } from '../../src/planejador/modulos/ui'
import { vec } from '../../src/planejador/nucleo/geometria'

const loja = new Map<string, string>()
beforeEach(() => {
  loja.clear()
  ;(globalThis as { sessionStorage?: unknown }).sessionStorage = {
    getItem: (k: string) => loja.get(k) ?? null, setItem: (k: string, v: string) => void loja.set(k, String(v)),
    removeItem: (k: string) => void loja.delete(k), clear: () => loja.clear(), key: () => null, length: 0,
  }
})
afterEach(() => { delete (globalThis as { sessionStorage?: unknown }).sessionStorage })

const exemplo = { a: vec(1, 2), b: vec(3, 4) }

describe('marcos guardados na sessão', () => {
  it('sem nada guardado devolve o exemplo', () => {
    expect(lerMarcos('pan:caso1:D', exemplo)).toEqual(exemplo)
  })
  it('devolve o que foi guardado para a mesma chave', () => {
    loja.set('oq-sp-marcos:pan:caso1:D', JSON.stringify({ a: { x: 10, y: 20 }, b: { x: 30, y: 40 } }))
    expect(lerMarcos('pan:caso1:D', exemplo)).toEqual({ a: vec(10, 20), b: vec(30, 40) })
  })
  it('outro caso ou outro lado não herda os marcos', () => {
    loja.set('oq-sp-marcos:pan:caso1:D', JSON.stringify({ a: { x: 10, y: 20 } }))
    expect(lerMarcos('pan:caso2:D', exemplo)).toEqual(exemplo)
    expect(lerMarcos('pan:caso1:E', exemplo)).toEqual(exemplo)
  })
  it('ignora chaves estranhas, valores inválidos e JSON quebrado', () => {
    loja.set('oq-sp-marcos:x', JSON.stringify({ a: { x: 'nada', y: 2 }, intruso: { x: 1, y: 1 }, b: { x: 5, y: 6 } }))
    const r = lerMarcos('x', exemplo)
    expect(r).toEqual({ a: vec(1, 2), b: vec(5, 6) })
    expect(Object.keys(r)).toEqual(['a', 'b'])
    loja.set('oq-sp-marcos:y', '{quebrado')
    expect(lerMarcos('y', exemplo)).toEqual(exemplo)
  })
})
