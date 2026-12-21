import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { vec, dist } from '../../src/planejador/nucleo/geometria'
import { reduzirDiafise, type MarcosDiafise } from '../../src/planejador/nucleo/autoFraturas'
import { diametroIstmoMm } from '../../src/planejador/nucleo/diafise'
import { CFG_R10 } from '../../src/planejador/v2/fraturas/diafiseUmero'
import { ConfiabilidadeDiafise } from '../../src/planejador/v2/fraturas/ConfiabilidadeDiafise'
import { valoresDiafise } from '../../src/planejador/v2/laudo/criteriosDiafise'
import { avaliarCriterios, criteriosDe } from '../../src/planejador/v2/laudo/criterios'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const femur = CFG_R10.diafise
const p = {
  ...femur.inicial, proxA: vec(0, 0), proxB: vec(0, 100), distA: vec(30, 120), distB: vec(105, 220),
  ist1a: vec(0, 10), ist1b: vec(13, 10), ist2a: vec(0, 30), ist2b: vec(10, 30), ist3a: vec(0, 50), ist3b: vec(12, 50),
} as MarcosDiafise
const ler = (pontos: MarcosDiafise, istmoDistal = 0) =>
  femur.medidas(pontos, 1, true, { lat: 1, istmoDistal }).find(c => c.rot === 'Canal no istmo')!.val

describe('Diáfises · literatura e marcação', () => {
  it('o eixo do canal pertence ao fragmento escolhido, independe do outro fragmento', () => {
    expect(ler(p)).toBe('10,0')
    expect(ler({ ...p, distB: vec(1000, 1000) })).toBe(ler(p))
    expect(ler(p, 1)).toBe('8,0')
  })
  it('a redução preserva o diâmetro do fragmento distal e não move o istmo proximal', () => {
    const d = reduzirDiafise(p, 1, true).p
    expect(dist(d.ist2a, p.ist2a)).toBeGreaterThan(0)
    expect(ler(d, 1)).toBe(ler(p, 1))
    expect(reduzirDiafise(p, 1).p.ist2a).toEqual(p.ist2a)
  })
  it('um par degenerado não vira o menor canal', () => {
    expect(diametroIstmoMm([[p.ist1a, p.ist1a], [p.ist2a, p.ist2b]], p.proxA, p.proxB, 1)).toEqual({ indice: 1, mm: 10 })
    expect(diametroIstmoMm([[p.proxA, p.proxB]], p.proxA, p.proxB, 1).mm).toBeNaN()
  })
  it('os estudos pós-haste adotam limites distintos para a igualdade', () => {
    const comparar = (osso: string, v: number) => avaliarCriterios(criteriosDe(osso)!, { 'desvio-ap': v }).tendencia
    expect(comparar('diafise', 5)).toBe('dentro')
    expect(comparar('diafise', 5.01)).toBe('fora')
    expect(comparar('diafise:tibia', 5)).toBe('fora')
    expect(comparar('diafise:tibia', 4.99)).toBe('dentro')
  })
  it('sem quatro centros confirmados, eixo válido e AP não compara ângulo', () => {
    const s = new Set(['proxA', 'proxB', 'distA', 'distB'])
    expect(valoresDiafise(p, s, true)['desvio-ap']).toBeCloseTo(36.8699, 3)
    expect(valoresDiafise(p, s, false)).toEqual({})
    expect(valoresDiafise({ ...p, distA: p.distB }, s, true)).toEqual({})
    s.delete('distB')
    expect(valoresDiafise(p, s, true)).toEqual({})
  })
  it('não aplica os limites de encurtamento ósseo à projeção do molde', () => {
    const ms = CFG_R10['diafise:tibia'].medidas(CFG_R10['diafise:tibia'].inicial, 0.1, true, { lat: 1, contra: 400 })
    const diferenca = ms.find(m => m.rot === 'Diferença entrada-alvo')
    expect(diferenca).toBeDefined()
    expect(diferenca?.atencao).toBeUndefined()
  })
  it('orienta todos os marcos e limita o viés de Walsh ao fêmur', () => {
    for (const cfg of [femur, CFG_R10['diafise:tibia']]) {
      for (const id of cfg.etapas.flatMap(e => e.marcos)) expect(fraseEspecifica(cfg.rota, id), id).toBeTruthy()
    }
    const texto = (tibia: boolean) => renderToStaticMarkup(createElement(ConfiabilidadeDiafise, { tibia }))
    expect(texto(false)).toContain('2,4 ± 1,26 mm')
    expect(texto(false)).toContain('PMC9192442')
    expect(texto(true)).not.toContain('Walsh')
    expect(texto(true)).toContain('PMC11616516')
  })
})

describe('Integração da medida do istmo com o molde', () => {
  const impl = femur.implante!
  const cartoes = (opcoes: Record<string, number>) => impl.medidas(
    { ...p, ...impl.inicial, bpA: vec(0, 0), bpB: vec(40, 0), bdA: vec(0, 100), bdB: vec(60, 100) },
    1, { ...impl.opcoes, ...opcoes },
  )
  it('distingue a medida no fragmento distal da sugestão baseada no lado são', () => {
    const medidas = cartoes({ istmoDistal: 1, contra: 400, istmoSao: 12 })
    expect(medidas.find(m => m.rot === 'Canal no istmo')?.val).toBe('8,0')
    expect(medidas.find(m => m.rot === 'Haste sugerida')?.mais).toContain('12,0 mm, do lado são')
    expect(medidas.find(m => m.rot === 'Haste × istmo')?.nota).not.toMatch(/fresar|fresagem/i)
  })
  it('na retrógrada duplica o bloqueio junto à entrada apenas se solicitado', () => {
    const medidas = cartoes({ via: 1, distais: 2 })
    expect(medidas.find(m => m.rot === 'Parafusos de bloqueio')?.val).toBe('40 · 40 · 60')
    expect(medidas.find(m => m.rot === 'Ponta × alvo')?.nota).toContain('alvo proximal')
    const dois = cartoes({ via: 1, distais: 1 })
    expect(dois.find(m => m.rot === 'Bloqueios sugeridos')?.val.split(' · ')).toHaveLength(2)
    expect(dois.find(m => m.rot === 'Parafusos de bloqueio')?.val).toBe('40 · 60')
  })
})
