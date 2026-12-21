import { describe, expect, it } from 'vitest'
import { comprimentoComercial } from '../../src/planejador/nucleo/comercial'
import { cruz, dist, esc, soma, sub, unit, type Vec } from '../../src/planejador/nucleo/geometria'
import { FORMA_ANATOMICA, espessuraDaPlaca, montarPlacaAnatomica, parafusosDaPlaca, anatomicaForaDoCampo } from '../../src/planejador/nucleo/placaAnatomica'
import { COMPRIMENTOS_GENERICOS, sugerirComprimento } from '../../src/planejador/nucleo/placas'
import { dentro } from '../../src/planejador/nucleo/fragmentos'
import { distanciaSubcondral } from '../../src/planejador/nucleo/planaltoTibial'
import { CASO_KITCHEN, escalaPlanalto, afundamentoMm, alargamentoMm } from '../../src/planejador/modulos/casoSchatzkerReal'
import { CASO_AFUNDAMENTO, CREDITO_AFUNDAMENTO } from '../../src/planejador/modulos/casoPlanaltoAfundamento'
import { dadosSchatzker } from '../../src/planejador/ui/dadosExportacao'

function distPolilinha(p: Vec, l: Vec[]) {
  let m = Infinity
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], ab = sub(l[i], a), c = ab.x * ab.x + ab.y * ab.y
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / c))
    m = Math.min(m, dist(p, soma(a, esc(ab, t))))
  }
  return m
}

for (const C of [CASO_KITCHEN, CASO_AFUNDAMENTO]) {
  describe(`placa anatômica no caso ${C.id}`, () => {
    const { pl, pm } = C.marcos
    const mmPx = escalaPlanalto(pm, pl, 77)
    const montar = (bloqueada = true) => montarPlacaAnatomica({
      cortical: C.corticalLateral, ladoDoOsso: pm, mmPx, topoY: pl.y + 9 / mmPx, direcaoCabeca: unit(sub(pm, pl)), bloqueada,
    })
    const placa = montar()

    it('no AP a placa é uma faixa fina de perfil por fora da cortical, acompanhando a curva', () => {
      const visiveis = placa.bordaDentro.filter((p) => p.y < C.img.altura)
      expect(visiveis.length).toBeGreaterThan(20)
      // face interna encostada na cortical; externa a uma espessura (poucos mm) para fora, fora do osso
      for (const p of visiveis) expect(distPolilinha(p, C.corticalLateral) * mmPx).toBeLessThan(1.2)
      placa.bordaFora.forEach((p, i) => {
        if (p.y >= C.img.altura - 5 || i < 3 || i > placa.bordaFora.length - 4) return
        const e = dist(p, placa.bordaDentro[i]) * mmPx
        expect(e).toBeGreaterThan(3.3); expect(e).toBeLessThan(3.7)
        expect(dentro(p, C.osso)).toBe(false)
      })
      // curva: o eixo do topo e o do fim da parte visível diferem
      const a = unit(sub(visiveis[8], visiveis[0])), b = unit(sub(visiveis[visiveis.length - 1], visiveis[visiveis.length - 9]))
      expect(Math.abs(cruz(a, b))).toBeGreaterThan(0.05)
    })

    it('espessura de perfil: bloqueada 3,5 mm e convencional 2,5 mm (nunca a largura da placa)', () => {
      expect(espessuraDaPlaca(true)).toBe(FORMA_ANATOMICA.espessuraBloqueadaMm)
      expect(espessuraDaPlaca(false)).toBe(FORMA_ANATOMICA.espessuraConvencionalMm)
      expect(montar(false).espessuraMm).toBe(2.5)
    })

    it('orifícios na face externa; o parafuso cruza a espessura e entra na cortical', () => {
      // só os orifícios dentro da imagem (a cortical lida acaba na borda)
      for (const h of placa.furos.filter((x) => x.centro.y < C.img.altura - 30)) {
        expect(dentro(h.centro, C.osso)).toBe(false)
        expect(distPolilinha(h.interno, C.corticalLateral) * mmPx).toBeLessThan(1.5)
        expect(dentro(soma(h.interno, esc(h.direcao, 2 / mmPx)), C.osso)).toBe(true)
      }
    })

    it('corpo perpendicular ao eixo da diáfise e sem cruzar a jangada (D1 abaixo de C4)', () => {
      const corpo = placa.furos.filter((h) => !h.cabeca)
      for (const h of corpo) expect(h.direcao).toEqual(corpo[0].direcao)
      const r = parafusosDaPlaca(placa, { tipo: 'bloqueada', osso: C.osso, mmPx, margemMm: 2, alturaImg: C.img.altura })
      expect(r.alertas.filter((a) => a.texto.includes('Cruza'))).toEqual([])
      const { pm: m, pl: l } = C.marcos
      const c4 = r.geos.find((x) => x.s.id === 'C4')!, d1 = r.geos.find((x) => x.s.id === 'D1')!
      expect(distanciaSubcondral(m, l, d1.g.entrada, d1.g.ponta, mmPx).mm).toBeGreaterThan(distanciaSubcondral(m, l, c4.g.entrada, c4.g.ponta, mmPx).mm + 5)
    })

    it('parafusos da cabeça paralelos à linha do planalto e separados na projeção (jangada)', () => {
      const cab = placa.furos.filter((h) => h.cabeca)
      expect(cab.map((h) => h.id)).toEqual(['C1', 'C2', 'C3', 'C4'])
      const d = unit(sub(pm, pl))
      for (const h of cab) expect(Math.abs(cruz(h.direcao, d))).toBeLessThan(1e-9)
      const alturas = cab.map((h) => cruz(d, h.centro) * mmPx).sort((x, y) => x - y)
      for (let i = 1; i < alturas.length; i++) expect(alturas[i] - alturas[i - 1]).toBeGreaterThan(3.9)
    })

    it('comprimentos com as mesmas regras de antes (medida até a cortical oposta, margem, regra da cabeça)', () => {
      const margem = 2
      const r = parafusosDaPlaca(placa, { tipo: 'bloqueada', osso: C.osso, mmPx, margemMm: margem, alturaImg: C.img.altura })
      expect(r.geos.length).toBeGreaterThanOrEqual(6)
      for (const x of r.geos) {
        const h = placa.furos.find((f) => f.id === x.s.id)!
        const sug = sugerirComprimento(soma(h.centro, esc(h.direcao, 0.5)), h.direcao, C.osso, mmPx, margem)!
        expect(sug).not.toBeNull()
        const esperado = x.cabeca ? Math.max(30, sug.sugeridoMm - 5 - margem) : sug.sugeridoMm
        // AB-07: o comprimento comercial (2 em 2 até 60, 5 em 5 depois), nunca 64 ou 68
        expect(x.s.comprimentoMm).toBe(comprimentoComercial(esperado, 'usual', 'baixo'))
        expect(COMPRIMENTOS_GENERICOS).toContain(x.s.comprimentoMm)
        expect(x.s.tipo).toBe('bloqueado')
        expect(x.g.entrada).toEqual(h.centro)
      }
      expect(r.bom.some((b) => b.descricao.startsWith('Placa:') && b.descricao.includes('genérica educacional'))).toBe(true)
      const conv = parafusosDaPlaca(montar(false), { tipo: 'convencional', osso: C.osso, mmPx, margemMm: margem, alturaImg: C.img.altura })
      // jangada de 3,5 mm nos dois tipos (6,5 mm a cada 4 mm se sobreporia)
      expect(conv.geos.filter((x) => x.cabeca).every((x) => x.s.tipo === 'cortical' && x.s.diametroMm === 3.5)).toBe(true)
      // o corpo da diáfise dá comprimento bicortical plausível (antes, com os orifícios dentro do osso, saía 26 a 30 mm)
      expect(Math.min(...r.geos.filter((x) => !x.cabeca).map((x) => x.s.comprimentoMm))).toBeGreaterThanOrEqual(32)
    })

    it('mede o trecho além da borda do RX sem desenhar osso', () => {
      const f = anatomicaForaDoCampo(placa.contorno, mmPx, C.img.altura)
      expect(f === null || f.mm > 0).toBe(true)
      expect(anatomicaForaDoCampo(placa.contorno, mmPx, 1e6)).toBeNull()
    })
  })
}

describe('caso real 2: planalto lateral com afundamento (Wikimedia Commons)', () => {
  const C = CASO_AFUNDAMENTO
  it('marcos dentro da imagem, escala e medidas plausíveis', () => {
    for (const p of Object.values(C.marcos)) {
      expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(C.img.largura)
      expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(C.img.altura)
    }
    const mmPx = escalaPlanalto(C.marcos.pm, C.marcos.pl, 77)
    expect(mmPx).toBeGreaterThan(0.1); expect(mmPx).toBeLessThan(0.16)
    const a = afundamentoMm(C.marcos.nivel, C.marcos.af, mmPx)
    expect(a).toBeGreaterThan(1); expect(a).toBeLessThan(6)
    expect(Math.abs(alargamentoMm(C.marcos.pm, C.marcos.pl, C.marcos.fm, C.marcos.fl, mmPx))).toBeLessThan(10)
  })
  it('lado pelo marcador da imagem, sem pós-operatório, crédito CC BY-SA no PNG e no relatório', () => {
    expect(C.lateralidade).toBe('Esquerdo'); expect(C.ladoInferido).toBe(false)
    expect(C.imgPos).toBeUndefined()
    const d = dadosSchatzker({
      tipo: 'bloqueada', larguraPlanaltoMm: 77, mmPx: 0.13, elevar: 1, afundamentoMm: 2.5, aberturaMm: 0, descidaMm: 0, margemMm: 2,
      parafusos: [], alertas: [], materiais: [], lateralidade: 'Esquerdo',
      real: { alargamentoMm: 0, credito: CREDITO_AFUNDAMENTO, nome: C.nome, chave: 'placa-e-parafusos-planalto-lateral-afundamento' },
    })
    expect(d.credito).toContain('CC BY-SA 4.0'); expect(d.credito).toContain('LottieLattes')
    expect(d.modulo).toContain('real'); expect(d.modulo).not.toContain('Schatzker II')
    expect(d.chave).not.toBe('placa-e-parafusos-caso-real')
  })
})
