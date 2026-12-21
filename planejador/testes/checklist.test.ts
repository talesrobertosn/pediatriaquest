import { describe, expect, it } from 'vitest'
import { planoVazio, type Plano } from '../../src/planejador/nucleo/plano'
import { CATALOGO } from '../../src/planejador/nucleo/implantes'
import { placasTibiais } from '../../src/planejador/nucleo/implantes/placasPlanalto'
import { checklistAtq } from '../../src/planejador/v2/checklist/atq'
import { checklistFratura } from '../../src/planejador/v2/checklist/fratura'
import { checklistPlaca } from '../../src/planejador/v2/checklist/placa'
import { desenharChecklist } from '../../src/planejador/v2/checklist/pdf'
import { conflitoLado, pendente } from '../../src/planejador/v2/checklist/plano'

const sigilo = 'INFORMAÇÃO PRIVADA'
const plano: Plano = {
  ...planoVazio(sigilo, sigilo), observacoes: sigilo,
  cupula: { modelo: CATALOGO.cupulas[0].id, tamanho: '52 mm', centro: {x:0, y:0}, inclinacao: 0 },
  haste: { modelo: CATALOGO.hastes[0].id, tamanho: CATALOGO.hastes[0].tamanhos[0].rotulo, cabecaMm: 36, variante: 'std', colo: 0,
    origem: {x:0,y:0}, angulo: 0 },
}

describe('Checklist pré-operatório', () => {
  it('só permite cúpula de reserva compatível com a cabeça e respeita o fim do catálogo', () => {
    const r = checklistAtq(plano, true)
    expect(r.materiais[0].reservas).toEqual(['54 mm'])
    expect(r.materiais[1].reservas).toHaveLength(1)
    expect(r.materiais[2].reservas).toEqual(['32 mm'])
    expect(JSON.stringify(r)).not.toContain(sigilo)
  })
  it('protege também a compatibilidade entre duas reservas', () => {
    const r = checklistAtq({ ...plano, haste: { ...plano.haste!, cabecaMm: 32 } }, true)
    expect(r.materiais[0].reservas).toContain('50 mm')
    expect(r.materiais[2].reservas).not.toContain('36 mm')
  })
  it('sem escala medida, omite dimensões, códigos e tamanhos de reserva', () => {
    for (const p of [checklistAtq(plano, false), checklistPlaca(false, 'Direito', placasTibiais[0], [32])]) {
      for (const m of p.materiais) expect(m).toMatchObject({ tamanho: pendente, reservas: [] })
      expect(JSON.stringify(p)).not.toMatch(/\d/)
    }
  })
  it('recusa modelo de haste desconhecido', () => {
    const r = checklistAtq({ ...plano, haste: { ...plano.haste!, modelo: sigilo } }, true)
    expect(r.materiais[1].tamanho).toBe(pendente)
    expect(JSON.stringify(r)).not.toContain(sigilo)
  })
  it('preserva a linha e o lado da placa e agrupa parafusos por comprimento', () => {
    const p = placasTibiais.find(t => t.lado === 'esquerda')!
    const r = checklistPlaca(true, undefined, p, [32,32,36])
    expect(r.materiais[0].reservas.length).toBeGreaterThan(0)
    expect(r.materiais[0].reservas.every(t => t.includes('esquerda') && t.includes(p.linha.nome))).toBe(true)
    expect(r.materiais[1].tamanho).toBe('2 × 32 mm · 1 × 36 mm')
    expect(conflitoLado(r, '')).toBe(true)
    expect(conflitoLado(r, 'D')).toBe(true)
    expect(conflitoLado(r, 'E')).toBe(false)
  })
  it('usa o parafuso escolhido na tabela e exclui a estimativa AP', () => {
    const r = checklistFratura('transtrocanterica', true, 'D', [
      { rot: sigilo, tamanho: 'catalogo-comprimento', val: '100', un: 'mm' },
      { rot: sigilo, tamanho: 'catalogo-parafuso', val: '80', un: 'mm' },
      { rot: sigilo, tamanho: 'tt-estimativa', val: '73', un: 'mm' },
    ], { modeloTT: 50204, tipo: 1, cefalicoMm: 80 })
    expect(r.materiais).toHaveLength(2)
    expect(r.materiais[0].tamanho).toContain('50204')
    expect(r.materiais[1].referencia).toContain('Traumédica')
    expect(r.materiais[1].reservas).toEqual(['75 mm','85 mm'])
    expect(JSON.stringify(r)).not.toContain(sigilo)
  })
  it('não imprime valores textuais não reconhecidos ou de prontuário', () => {
    const r = checklistFratura('colo', true, '', [{ rot: sigilo, val: sigilo, nota: sigilo, tamanho: 'colo-comprimentos', un: 'mm' }], {})
    expect(r.materiais[0].tamanho).toBe(pendente)
    expect(JSON.stringify(r)).not.toContain(sigilo)
  })
  it('imprime apenas reservas confirmadas, preparo, fontes e rodapé dentro da página', () => {
    const linhas: string[] = []
    const c = { fillRect() {}, strokeRect() {}, measureText: (t: string) => ({ width: t.length * 12 }),
      fillText: (t: string, _x: number, y: number) => { expect(y).toBeLessThan(1754); linhas.push(t) } } as unknown as CanvasRenderingContext2D
    const p = checklistAtq(plano, true)
    desenharChecklist(c, 'Quadril', p, { lado: 'D', reservas: [['54 mm']], preparo: { Mesa: 'Convencional' } })
    const t = linhas.join(' ')
    for (const s of ['54 mm', 'Posicionamento', 'Convencional', 'Fluoroscopia', 'Enxerto', 'referência:', '1 / 1']) expect(t).toContain(s)
    expect(t).not.toContain('32 mm')
    expect(t).not.toContain(sigilo)
  })
})
