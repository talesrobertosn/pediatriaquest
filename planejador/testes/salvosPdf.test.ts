import { describe, expect, it, vi } from 'vitest'
import { fotografarSessao, restaurarSessao, reabrir } from '../../src/planejador/v2/salvos'
import { pdfComJpeg } from '../../src/planejador/v2/exportar'

/** Storage de mentira (o vitest roda em node, sem sessionStorage). */
function armazem(ini: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(ini))
  return {
    get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(),
  }
}

describe('planejamento salvo no aparelho', () => {
  it('não troca de tela nem deixa uma cópia parcial quando a sessão enche', () => {
    const antes = { 'oq-sp-marcos:a': 'antes', 'oq-sp-marcos:b': 'outro' }
    const s = armazem(antes), gravar = s.setItem
    s.setItem = (k, v) => { if (v === 'grande') throw Error('quota'); gravar(k, v) }
    vi.stubGlobal('sessionStorage', s)
    vi.stubGlobal('location', { hash: '#/' })
    try {
      const plano = { id: '1', area: '', titulo: 'Teste', hash: '/joelho', em: 0, dados: { 'oq-sp-marcos:a': 'novo', 'oq-sp-marcos:c': 'grande' } }
      expect(reabrir(plano)).toBe(false)
      expect(location.hash).toBe('#/')
      expect(fotografarSessao(s)).toEqual(antes)
      expect(reabrir({ ...plano, dados: antes })).toBe(true)
      expect(location.hash).toBe('#/joelho')
    } finally { vi.unstubAllGlobals() }
  })
  it('fotografa só as chaves do planejador', () => {
    const s = armazem({ 'oq-sp-marcos:v2:radio-distal:marcos': '{"a":{"x":1,"y":2}}', 'oq-sp-v2:atq:pelve-1': '[1]', 'outra-coisa': 'x' })
    expect(Object.keys(fotografarSessao(s)).sort()).toEqual(['oq-sp-marcos:v2:radio-distal:marcos', 'oq-sp-v2:atq:pelve-1'])
  })
  it('restaurar deixa a sessão igual ao salvo e não mexe no resto', () => {
    const s = armazem({ 'oq-sp-marcos:velho': '1', 'oq-sp-marcos:a': 'antes', 'outra-coisa': 'x' })
    restaurarSessao({ 'oq-sp-marcos:a': 'depois', 'oq-sp-marcos:b': '2', 'fora-do-prefixo': 'nao' }, s)
    expect(fotografarSessao(s)).toEqual({ 'oq-sp-marcos:a': 'depois', 'oq-sp-marcos:b': '2' })
    expect(s.getItem('outra-coisa')).toBe('x')
    expect(s.getItem('fora-do-prefixo')).toBeNull()
  })
})

describe('PDF de uma página', () => {
  // JPEG mínimo de mentira: só os bytes; o PDF não decodifica a imagem ao montar
  const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`
  const pdf = pdfComJpeg(jpeg, 1240, 1754)
  const texto = Buffer.from(pdf).toString('latin1')
  it('tem cabeçalho, imagem e fim', () => {
    expect(texto.startsWith('%PDF-1.4')).toBe(true)
    expect(texto).toContain('/Width 1240 /Height 1754')
    expect(texto).toContain('/Filter /DCTDecode /Length 4')
    expect(texto.trimEnd().endsWith('%%EOF')).toBe(true)
  })
  it('a tabela xref aponta para cada objeto', () => {
    const xref = Number(/startxref\n(\d+)/.exec(texto)![1])
    expect(texto.slice(xref, xref + 4)).toBe('xref')
    const ofs = [...texto.slice(xref).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]))
    expect(ofs).toHaveLength(5)
    ofs.forEach((o, i) => expect(texto.slice(o, o + 7)).toBe(`${i + 1} 0 obj`))
  })
})
