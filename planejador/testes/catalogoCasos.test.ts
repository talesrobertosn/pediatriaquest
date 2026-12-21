import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CASOS, CASOS_PRONTOS, CASOS_VITRINE, FERRAMENTAS, casoDe, chaveBusca, filtrar, sequencia, sugerir, vizinho } from '../../src/planejador/v2/catalogo/casos'

const CASCA = readFileSync(resolve(__dirname, '../../src/planejador/v2/Casca.tsx'), 'utf8')

describe('catálogo único de casos (P1)', () => {
  it('cada caso pronto tem radiografia real que existe; "sua radiografia" não tem miniatura', () => {
    for (const c of CASOS) {
      if (c.tipo === 'sua-radiografia') expect(c.miniatura, c.id).toBe('')
      else expect(existsSync(resolve(__dirname, '../public', c.miniatura.replace(/^.*?casos\//, 'casos/'))), c.id).toBe(true)
    }
  })
  it('ids únicos e toda rota tem tela na casca', () => {
    expect(new Set(CASOS.map((c) => c.id)).size).toBe(CASOS.length)
    for (const f of FERRAMENTAS) expect(CASCA.includes(`'${f.rota}'`), f.rota).toBe(true)
  })
  it('caso sem parâmetro é o principal da ferramenta', () => {
    expect(casoDe('quadril')?.caso).toBe('pelve-1')
    expect(casoDe('pe-trauma')?.titulo).toBe('Lisfranc')
    expect(casoDe('pe', 'cavo')?.titulo).toBe('Pé cavo')
  })
  it('setas: percorrem a região e dão a volta', () => {
    const cavo = casoDe('pe', 'cavo')!
    const s = sequencia(cavo)
    expect(s.every((c) => c.regiao === 'tornozelo-pe' && c.tipo !== 'sua-radiografia')).toBe(true)
    expect(vizinho(s[s.length - 1], 1)?.id).toBe(s[0].id)
    expect(vizinho(s[0], -1)?.id).toBe(s[s.length - 1].id)
  })
  it('busca acha por nome e por sigla', () => {
    expect(filtrar(CASOS, 'displasia', chaveBusca)[0].rota).toBe('quadril-infantil')
    expect(filtrar(CASOS, 'IMA', chaveBusca)[0].id).toBe('pe')
    expect(filtrar(CASOS, 'weber', chaveBusca)[0].id).toBe('tornozelo')
  })
  it('sugere pela pista do nome do arquivo e pela última região', () => {
    expect(sugerir('tornozelo-paciente.jpg')[0].id).toBe('tornozelo')
    expect(sugerir('IMG_0001.jpg', 'joelho').every((c) => c.regiao === 'joelho')).toBe(true)
    expect(sugerir('IMG_0001.jpg')).toEqual([])
  })
  it('vitrine começa pelos destaques e tem todos os prontos', () => {
    expect(CASOS_VITRINE.length).toBe(CASOS_PRONTOS.length)
    expect(CASOS_VITRINE[0].id).toBe('pe')
  })
})
