import { describe, expect, it } from 'vitest'
import {
  AAOS, CAMPBELL, avaliar, avaliarCriterio, casoVazio, conferirComparaveis, encurtamentoRelativo, escalaDe, faixaDe, medir, propagar, resumir,
  sigmaDoRaio, textoProntuario, transferirEscala, vereditoDaFaixa, Z95, type CasoReducao, type IdPonto, type PontoMarcado,
} from '../../src/planejador/nucleo/reducaoRadio'
import { tiltVolar, inclinacaoRadial, varianciaUlnar } from '../../src/planejador/nucleo/radioDistal'

const ok = (x: number, y: number): PontoMarcado => ({ p: { x, y }, estado: 'ok' })
/** Perfil com eixo vertical (proximal embaixo) e bordas com inclinação `graus` (positivo = volar, dorsal à esquerda). */
function perfil(graus: number, extra: Partial<Record<IdPonto, PontoMarcado>> = {}): Partial<Record<IdPonto, PontoMarcado>> {
  const r = (graus * Math.PI) / 180
  // volar à direita (x = 300); dorsal à esquerda, 100 px de distância; dorsal mais distal (y menor) quando volar positivo
  return { eixoLA: ok(200, 900), eixoLB: ok(200, 600), bordaVolar: ok(300, 500), bordaDorsal: ok(200, 500 - 100 * Math.tan(r)), ...extra }
}
function pa(extra: Partial<Record<IdPonto, PontoMarcado>> = {}): Partial<Record<IdPonto, PontoMarcado>> {
  // eixo vertical; canto ulnar à esquerda (x 100, y 500); estiloide à direita, 22° mais distal; ulna 1 mm (10 px) mais proximal
  const t = Math.tan((22 * Math.PI) / 180)
  return { calA: ok(50, 950), calB: ok(300, 950), eixoA: ok(200, 900), eixoB: ok(200, 600), cantoUlnar: ok(100, 500), estiloide: ok(300, 500 - 200 * t),
    cabecaUlna: ok(60, 510), degA: ok(180, 480), degB: ok(190, 495), ...extra }
}
function caso(f: (c: CasoReducao) => void): CasoReducao { const c = casoVazio(); f(c); return c }

describe('medidas: as mesmas funções do núcleo do rádio distal', () => {
  it('tilt e inclinação batem com radioDistal.ts', () => {
    const c = caso((c) => { c.imagens['depois-perfil'] = { tem: true, pontos: perfil(8), escala: { tipo: 'nenhuma' } }; c.imagens['depois-PA'] = { tem: true, pontos: pa(), escala: { tipo: 'regua', mm: 25 } } })
    const p = c.imagens['depois-perfil'].pontos
    expect(medir(c, 'depois', 'tilt').valor).toBeCloseTo(tiltVolar({ prox: p.eixoLA!.p!, dist: p.eixoLB!.p! }, p.bordaVolar!.p!, p.bordaDorsal!.p!), 9)
    expect(medir(c, 'depois', 'tilt').valor).toBeCloseTo(8, 6)
    const q = c.imagens['depois-PA'].pontos
    expect(medir(c, 'depois', 'inclinacao').valor).toBeCloseTo(inclinacaoRadial({ prox: q.eixoA!.p!, dist: q.eixoB!.p! }, q.cantoUlnar!.p!, q.estiloide!.p!), 9)
    expect(medir(c, 'depois', 'inclinacao').valor).toBeCloseTo(22, 6)
    // 25 mm em 250 px = 0,1 mm/px; ulna 10 px mais proximal = −1 mm
    expect(medir(c, 'depois', 'variancia').valor).toBeCloseTo(varianciaUlnar({ prox: q.eixoA!.p!, dist: q.eixoB!.p! }, q.cantoUlnar!.p!, q.cabecaUlna!.p!, 0.1).mm, 9)
    expect(medir(c, 'depois', 'variancia').valor).toBeCloseTo(-1, 6)
  })
  it('milímetro sem escala não é calculado; ângulo é', () => {
    const c = caso((c) => { c.imagens['antes-PA'] = { tem: true, pontos: pa(), escala: { tipo: 'nenhuma' } } })
    expect(medir(c, 'antes', 'altura').situacao).toBe('semEscala')
    expect(medir(c, 'antes', 'inclinacao').situacao).toBe('ok')
  })
  it('vista ausente: sem vista, com o motivo', () => {
    const r = medir(casoVazio(), 'depois', 'tilt')
    expect(r.situacao).toBe('semVista')
    expect(r.motivo).toMatch(/perfil do depois/)
  })
})

describe('propagação da incerteza', () => {
  it('função linear: o desvio é exato', () => {
    // g = 2x + 3y, σ = 1 em cada coordenada: σg = √(4 + 9)
    const r = propagar([{ chave: 'a', p: { x: 1, y: 1 }, sigma: 1 }], (m) => 2 * m.get('a')!.x + 3 * m.get('a')!.y)
    expect(r.valor).toBe(5)
    expect(r.sigma).toBeCloseTo(Math.sqrt(13), 6)
  })
  it('sem ponto incerto, a faixa é o próprio valor', () => {
    const c = caso((c) => { c.imagens['depois-perfil'] = { tem: true, pontos: perfil(5), escala: { tipo: 'nenhuma' } } })
    const v = medir(c, 'depois', 'tilt')
    expect(v.sigma).toBe(0)
    expect(faixaDe(v)).toEqual({ valor: v.valor, min: v.valor, max: v.valor })
  })
  it('borda dorsal incerta: σ do tilt ≈ σ do ponto / comprimento da linha, em graus', () => {
    const raio = 10
    const c = caso((c) => { c.imagens['depois-perfil'] = { tem: true, pontos: perfil(0, { bordaDorsal: { p: { x: 200, y: 500 }, estado: 'incerto', raio } }), escala: { tipo: 'nenhuma' } } })
    const v = medir(c, 'depois', 'tilt')
    // linha de 100 px: só o deslocamento ao longo do eixo muda o ângulo (d/dy = 1/100 rad por px)
    expect(v.sigma).toBeCloseTo((sigmaDoRaio(raio) / 100) * (180 / Math.PI), 3)
    expect(v.incertos).toEqual(['bordaDorsal'])
  })
  it('a dúvida da régua entra nos milímetros', () => {
    const c = caso((c) => { c.imagens['depois-PA'] = { tem: true, pontos: pa({ calB: { p: { x: 300, y: 950 }, estado: 'incerto', raio: 5 } }), escala: { tipo: 'regua', mm: 25 } } })
    expect(medir(c, 'depois', 'variancia').sigma).toBeGreaterThan(0)
    expect(medir(c, 'depois', 'inclinacao').sigma).toBe(0)
  })
})

describe('quatro vereditos', () => {
  const c = { min: { v: -10, inclusivo: true } }
  it('dentro, fora, não dá para afirmar', () => {
    expect(vereditoDaFaixa({ valor: 5, min: 2, max: 8 }, c)).toBe('dentro')
    expect(vereditoDaFaixa({ valor: -20, min: -24, max: -16 }, c)).toBe('fora')
    expect(vereditoDaFaixa({ valor: -9, min: -13, max: -5 }, c)).toBe('incerto')
    expect(vereditoDaFaixa({ valor: -11, min: -13, max: -9 }, c)).toBe('incerto')
  })
  it('igualdade no limite inclusivo atende; no limite estrito, não', () => {
    expect(vereditoDaFaixa({ valor: -10, min: -10, max: -10 }, c)).toBe('dentro')
    expect(vereditoDaFaixa({ valor: 5, min: 5, max: 5 }, { max: { v: 5, inclusivo: false } })).toBe('fora')
  })
  it('intervalo de dois lados (Campbell: 15° dorsal a 20° volar)', () => {
    const t = CAMPBELL.criterios.find((x) => x.id === 'tilt')!
    expect(vereditoDaFaixa({ valor: 0, min: -3, max: 3 }, t)).toBe('dentro')
    expect(vereditoDaFaixa({ valor: 25, min: 22, max: 28 }, t)).toBe('fora')
    expect(vereditoDaFaixa({ valor: -16, min: -18, max: -14 }, t)).toBe('incerto')
  })
  it('a dúvida do ponto vira "não dá para afirmar" quando a faixa cruza o limite', () => {
    // tilt de −9° (dorsal), limite AAOS de 10° dorsal: sem dúvida, dentro; com dúvida grande, não dá para afirmar
    const base = (raio?: number) => caso((c) => {
      c.conjunto = 'aaos'
      const p = perfil(-9)
      if (raio) p.bordaDorsal = { ...p.bordaDorsal!, estado: 'incerto', raio }
      c.imagens['depois-perfil'] = { tem: true, pontos: p, escala: { tipo: 'nenhuma' } }
    })
    const tilt = AAOS.criterios.find((x) => x.id === 'tilt')!
    expect(avaliarCriterio(base(), tilt).veredito).toBe('dentro')
    expect(avaliarCriterio(base(12), tilt).veredito).toBe('incerto')
  })
  it('tilt dorsal de 25° fica fora', () => {
    const cc = caso((c) => { c.imagens['depois-perfil'] = { tem: true, pontos: perfil(-25), escala: { tipo: 'nenhuma' } } })
    expect(avaliarCriterio(cc, CAMPBELL.criterios.find((x) => x.id === 'tilt')!).veredito).toBe('fora')
  })
})

describe('ponto invisível pela tala nunca vira normal', () => {
  it('a medida não é calculada e o veredito é "não avaliável com a tala"', () => {
    const cc = caso((c) => { c.imagens['depois-perfil'] = { tem: true, pontos: perfil(5, { bordaDorsal: { estado: 'invisivel' } }), escala: { tipo: 'nenhuma' } } })
    const v = medir(cc, 'depois', 'tilt')
    expect(v.situacao).toBe('invisivel')
    expect(v.valor).toBeUndefined()
    const l = avaliarCriterio(cc, CAMPBELL.criterios.find((x) => x.id === 'tilt')!)
    expect(l.veredito).toBe('tala')
    expect(l.faixaDepois).toBeNull()
  })
  it('mesmo com outro ponto marcado depois, continua não avaliável', () => {
    const cc = caso((c) => { c.imagens['depois-PA'] = { tem: true, pontos: pa({ degA: { estado: 'invisivel' } }), escala: { tipo: 'regua', mm: 25 } } })
    for (const id of ['degrau', 'afastamento'] as const) expect(avaliarCriterio(cc, CAMPBELL.criterios.find((x) => x.id === id)!).veredito).toBe('tala')
    expect(avaliar(cc).resumo).toMatch(/não avaliáveis com a tala/)
    // só a inclinação radial (sem ponto escondido) conta como atendida
    expect(avaliar(cc).resumo).toMatch(/^1 de 5 critérios atendidos/)
  })
  it('uma ponta da régua invisível deixa os milímetros sem valor, nunca com a escala de antes', () => {
    const cc = caso((c) => { c.imagens['depois-PA'] = { tem: true, pontos: pa({ calB: { estado: 'invisivel' } }), escala: { tipo: 'regua', mm: 25 } } })
    expect(medir(cc, 'depois', 'variancia').situacao).toBe('invisivel')
    expect(medir(cc, 'depois', 'inclinacao').situacao).toBe('ok')
  })
})

describe('transferência de escala pela largura da diáfise', () => {
  it('conta direta', () => {
    // antes: 0,1 mm/px e diáfise de 200 px (20 mm); depois: a mesma diáfise com 250 px → 0,08 mm/px
    expect(transferirEscala(0.1, 200, 250)).toBeCloseTo(0.08, 12)
    expect(transferirEscala(NaN, 200, 250)).toBeNaN()
    expect(transferirEscala(0.1, 0, 250)).toBeNaN()
  })
  it('no caso: o depois sem régua herda a escala do antes, marcada como estimativa', () => {
    const cc = caso((c) => {
      c.imagens['antes-PA'] = { tem: true, pontos: pa({ larA: ok(150, 700), larB: ok(250, 700) }), escala: { tipo: 'regua', mm: 25 } }
      // depois ampliado 1,25×: a mesma diáfise com 125 px
      c.imagens['depois-PA'] = { tem: true, pontos: pa({ larA: ok(140, 700), larB: ok(265, 700), calA: undefined, calB: undefined }), escala: { tipo: 'transferir' } }
    })
    const e = escalaDe(cc, 'depois', 'PA')
    expect(e.tipo).toBe('transferir')
    expect(e.estimada).toBe(true)
    expect(e.calcular((s, v, id) => cc.imagens[`${s}-${v}`].pontos[id]?.p)).toBeCloseTo(0.08, 9)
    const v = medir(cc, 'depois', 'variancia')
    expect(v.escalaEstimada).toBe(true)
    expect(v.valor).toBeCloseTo(-10 * 0.08, 9)
    expect(conferirComparaveis(cc).some((a) => /transferida/.test(a))).toBe(true)
  })
  it('sem régua no antes, não transfere (nunca em cadeia)', () => {
    const cc = caso((c) => {
      c.imagens['antes-PA'] = { tem: true, pontos: pa({ larA: ok(150, 700), larB: ok(250, 700) }), escala: { tipo: 'transferir' } }
      c.imagens['depois-PA'] = { tem: true, pontos: pa({ larA: ok(150, 700), larB: ok(250, 700) }), escala: { tipo: 'transferir' } }
    })
    expect(escalaDe(cc, 'depois', 'PA').tipo).toBe('nenhuma')
    expect(medir(cc, 'depois', 'altura').situacao).toBe('semEscala')
  })
})

describe('encurtamento relativo e resumo', () => {
  it('sem o outro punho: sem dado; com ele: variância menos a do outro lado', () => {
    const cc = caso((c) => { c.imagens['depois-PA'] = { tem: true, pontos: pa({ cabecaUlna: ok(60, 440) }), escala: { tipo: 'regua', mm: 25 } } })
    const cr = CAMPBELL.criterios.find((x) => x.id === 'encurtamento')!
    expect(avaliarCriterio(cc, cr).veredito).toBe('falta')
    cc.varianciaOutroLadoMm = -1
    // ulna 60 px mais distal que o canto = +6 mm; menos (−1) = 7 mm de encurtamento → fora (< 5 mm)
    const l = avaliarCriterio(cc, cr)
    expect(l.faixaDepois!.valor).toBeCloseTo(encurtamentoRelativo(6, -1), 6)
    expect(l.veredito).toBe('fora')
  })
  it('frase de resumo', () => {
    const cc = caso((c) => {
      c.imagens['depois-PA'] = { tem: true, pontos: pa(), escala: { tipo: 'regua', mm: 25 } }
      c.imagens['depois-perfil'] = { tem: true, pontos: perfil(-12.2), escala: { tipo: 'nenhuma' } }
      c.varianciaOutroLadoMm = -1
      c.conjunto = 'aaos'
    })
    const r = avaliar(cc)
    expect(r.resumo).toMatch(/^3 de 4 critérios atendidos; a inclinação no perfil continua dorsal em 12°/)
    expect(r.resumo).toMatch(/Faltou: PA do antes, perfil do antes/)
    expect(resumir([])).toBe('0 de 0 critérios atendidos.')
    expect(textoProntuario(cc)).toMatch(/Critérios radiográficos, sem indicação de conduta/)
  })
  it('a faixa de 95% usa 1,96 desvios', () => { expect(Z95).toBe(1.96) })
})

describe('imagens comparáveis', () => {
  it('avisa quando a incidência mudou', () => {
    const cc = caso((c) => {
      c.imagens['antes-perfil'] = { tem: true, pontos: perfil(-20), escala: { tipo: 'nenhuma' }, incidencia: 'sim' }
      c.imagens['depois-perfil'] = { tem: true, pontos: perfil(5), escala: { tipo: 'nenhuma' }, incidencia: 'nao' }
    })
    expect(conferirComparaveis(cc)[0]).toMatch(/incidência mudou/)
  })
  it('avisa quando a diáfise mede diferente com escala própria nas duas', () => {
    const cc = caso((c) => {
      c.imagens['antes-PA'] = { tem: true, pontos: pa({ larA: ok(150, 700), larB: ok(250, 700) }), escala: { tipo: 'regua', mm: 25 } }
      c.imagens['depois-PA'] = { tem: true, pontos: pa({ larA: ok(150, 700), larB: ok(280, 700) }), escala: { tipo: 'regua', mm: 25 } }
    })
    expect(conferirComparaveis(cc).some((a) => /diáfise mede/.test(a))).toBe(true)
  })
})
