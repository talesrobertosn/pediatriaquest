import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { parafusosVolar, type FuroTZ } from '../../src/planejador/nucleo/autoFraturas'
import { parafusosPorAltura } from '../../src/planejador/v2/fraturas/tornozeloPlano'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { cartoesVolar } from '../../src/planejador/v2/fraturas/radioVolar'
import { enquadrarImagem } from '../../src/planejador/v2/enquadramento'
import { semMarcos } from '../../src/planejador/v2/sugestao'

describe('apresentação do plano de trauma', () => {
  function furo(y: number, comprimentoMm: number, sindesmose = false): FuroTZ {
    return { c: vec(10, y), a: vec(10, y), b: vec(20, y), medidaMm: 12, comprimentoMm, sindesmose, unicortical: false, distal: false }
  }
  it('mostra de cima para baixo sem alterar o molde e identifica a sindesmose com o comprimento próprio', () => {
    const furos = [furo(50, 14), furo(30, 18, true), furo(10, 10)]
    const m = parafusosPorAltura(furos, 48)
    expect(m.serie).toEqual(['10 mm', 'Sindesmose · 48 mm', '14 mm'])
    expect(m.tamanho).toBe('tz-parafusos')
    expect(m.val).toBe('10 mm, Sindesmose · 48 mm, 14 mm')
    expect(furos[0].c.y).toBe(50)
    expect(semMarcos([m])[0].serie).toBeUndefined()
  })
  it('não inventa comprimentos nem repete a sindesmose quando o parafuso fica fora da placa', () => {
    expect(parafusosPorAltura([furo(15, NaN)], 48).serie).toEqual(['conferir'])
    expect(parafusosPorAltura([furo(30, 18, true)]).serie).toEqual(['Sindesmose · conferir'])
  })
  it('mantém a explicação do cálculo de cada parafuso da placa volar no detalhe', () => {
    const q = {
      eixoA: vec(0, 0), eixoB: vec(0, 0), estiloide: vec(0, 0), cantoUlnar: vec(0, 0), cabecaUlna: vec(0, 0),
      eixoLA: vec(500, 1500), eixoLB: vec(500, 900), bordaVolar: vec(580, 600), bordaDorsal: vec(380, 565),
      corVol: vec(580, 1000), corDor: vec(420, 1000),
    }
    const [distal, diafise] = cartoesVolar(parafusosVolar(q, vec(580, 630), vec(580, 1000), 0.1, 5))
    expect([distal.tamanho, diafise.tamanho]).toEqual(['rd-distais', 'rd-diafise'])
    expect(distal.mais).toContain('menos 2 mm de folga')
    expect(diafise.mais).toContain('mais 2 mm além da cortical')
    expect(diafise.mais).toContain('Furo 5')
    expect(diafise.destaque).toBe(true)
    expect(diafise.nota).not.toContain('+ 2')
  })
  it('exige orientação confirmada antes de classificar o sinal da inclinação posterior', () => {
    const c = CFG['colo-femur']
    const medidas = (ant: number) => c.medidas(c.inicial, 0.3, false, { ant })
    const axial = (ant: number) => medidas(ant).find(m => m.ajuda?.id === '2.4-tilt-posterior')
    expect(axial(0)?.val).toBe('—')
    expect(axial(1)?.val).toMatch(/[0-9]/)
    expect(medidas(0)[0].nota).not.toContain('limites a conferir')
  })
  it.each([[960, 790], [390, 540]])('reserva o lado direito para a barra de zoom em %i px', (w, h) => {
    const v = enquadrarImagem(2150, 1100, w, h, 78, 56)
    expect((2150 - v.x) * w / v.w).toBeLessThanOrEqual(w - 56)
    expect(v.x).toBeLessThanOrEqual(0)
    expect(v.w / v.h).toBeCloseTo(w / h)
  })
})
