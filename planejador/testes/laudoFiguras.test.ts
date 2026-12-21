/** Figuras das classes (15/12/2026): cada figura aponta para uma classe que existe nos JSON do laudo e cada recorte do livro existe em disco. */
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chavesDeFiguras } from '../../src/planejador/v2/laudo/figuras'
import { ROTAS } from '../../src/planejador/v2/areas'
import { carregarLaudos, LAUDOS } from '../../src/planejador/v2/laudo/dados'

describe('figuras das classes', () => {
  it('toda figura tem classe correspondente', async () => {
    await Promise.all(Object.keys(ROTAS).map(carregarLaudos))
    const existentes = new Set(Object.values(LAUDOS).flatMap((d) => d.classificacoes.flatMap((c) => c.classes.map((k) => `${c.id}/${k.id}`))))
    for (const { chave } of chavesDeFiguras()) expect(existentes.has(chave), chave).toBe(true)
  })
  it('todo recorte do livro existe em planejador/public', () => {
    for (const { arquivo } of chavesDeFiguras()) if (arquivo) expect(existsSync(`planejador/public/${arquivo}`), arquivo).toBe(true)
  })
})
