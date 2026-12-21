import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { referenciaMedida } from '../../src/planejador/v2/laudo/referencias'
import { medidasEmTexto } from '../../src/planejador/v2/laudo/Laudo'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { aproximarMm } from '../../src/planejador/v2/escalaExemplo'
import { explicaTamanho } from '../../src/planejador/v2/ensino/explicaTamanhos'
import { cartaoLarguras } from '../../src/planejador/v2/contralateral/Larguras'

describe('lado são com escala independente e catálogo de placas', () => {
  it.each(['umero-proximal', 'olecrano'])('mantém os níveis da segunda imagem em mm e o catálogo em %s', chave => {
    const c = CFG[chave], impl = c.implante!
    const opcoes = { ...impl.opcoes, tipo: 1, larguraSao1: 20.01, larguraSao2: 24 }
    const ms = aproximarMm(impl.medidas({ ...c.inicial, ...impl.inicial }, 1, opcoes), true)
    expect(ms.some(m => m.tamanho === 'catalogo-comprimento')).toBe(true)
    const m = ms.find(m => m.tamanho === 'larguras-sao')!
    expect(m.val).toBe('24 · 26')
    expect(m.un).toBe('mm')
    expect(m.nota).toContain('segunda imagem')
    const ref = referenciaMedida(chave, m, true)
    expect(ref.fonte).toContain('sem fonte')
    expect(ref.aviso).not.toMatch(/calibre/i)
    expect(ref.estado).toBeUndefined()
    expect(referenciaMedida(chave, { ...m, un: '°' }).fonte).toBeUndefined()
    expect(medidasEmTexto(chave, [m], true)[0]).toMatch(/24 · 26 mm.*segunda imagem.*regra do modelo, sem fonte/)
    const frase = explicaTamanho(m.tamanho!, { estado: 'medida', incertezaRel: 0.1 }, m.val, m.un)
    expect(frase).toContain('Escala da segunda imagem')
    expect(frase).not.toContain('±')
  })
  it('não desloca o segundo valor para o primeiro nível se faltar uma largura', () => {
    expect(cartaoLarguras({ larguraSao2: 15 }, 2)).toEqual([])
  })
})
