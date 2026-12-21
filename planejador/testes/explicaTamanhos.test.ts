/**
 * Todo tamanho calculado de implante que o planejador mostra tem a frase que explica o número (pedido do Tales,
 * 15/12/2026): o que é, como foi calculado e quanto confiar. Textos em v2/ensino/explicaTamanhos.ts.
 */
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { escalaTamanhoFratura, confiancaTamanho, EXPLICACOES, explicaTamanho, maiorNumero, type IdTamanho } from '../../src/planejador/v2/ensino/explicaTamanhos'

const RAIZ = join(__dirname, '../../src/planejador/v2')
const arquivos: string[] = []
const anda = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? anda(p) : /\.tsx?$/.test(n) && arquivos.push(p) } }
anda(RAIZ)
const fontes = arquivos.map((a) => ({ a: a.slice(RAIZ.length + 1), s: readFileSync(a, 'utf8') }))
const ids = Object.keys(EXPLICACOES) as IdTamanho[]

describe('frase que explica cada tamanho', () => {
  it('toda explicação diz o que é, como foi calculado e termina pedindo a conferência', () => {
    for (const id of ids) {
      const t = EXPLICACOES[id]
      expect(t.oQue.length, id).toBeGreaterThan(15)
      expect(t.como.length, id).toBeGreaterThan(20)
      for (const ctx of [{ estado: 'medida' as const, incertezaRel: 0.02 }, { estado: 'exemplo' as const }, { estado: 'desconhecida' as const }])
        expect(explicaTamanho(id, ctx, '85').endsWith('Confirme com o intensificador e a régua do fabricante.'), id).toBe(true)
    }
  })

  it('escala medida dá ±mm; escala de exemplo diz que é só ilustrativo', () => {
    expect(confiancaTamanho({ estado: 'medida', incertezaRel: 0.02 }, true, '85')).toBe('Escala medida: ±1,7 mm.')
    expect(confiancaTamanho({ estado: 'medida', incertezaRel: 0.02 }, true, '300 · 12')).toBe('Escala medida: ±6,0 mm.')
    expect(confiancaTamanho({ estado: 'medida' }, true, '85')).toBe('Escala medida na radiografia.')
    expect(confiancaTamanho({ estado: 'exemplo' }, true, '85')).toBe('≈ só ilustrativo: calibre a escala para valer.')
    expect(confiancaTamanho({ estado: 'medida', incertezaRel: 0.02 }, false, '180')).not.toMatch(/±/)
    expect(maiorNumero('85 · 70')).toBe(85)
    expect(maiorNumero('—')).toBeNaN()
  })

  it('a incerteza em milímetros só usa cartões em milímetros, sem contar furos ou números de catálogo', () => {
    const ctx = escalaTamanhoFratura(true, false, 0.02)
    expect(explicaTamanho('tz-placa', ctx, '7', 'furos')).not.toContain('±')
    expect(explicaTamanho('atq-cupula-haste', ctx, '52 · 11', '')).not.toContain('±')
    expect(explicaTamanho('tz-parafusos', ctx, '30 · 20', 'mm')).toContain('±0,6 mm')
  })

  it('distingue as dimensões de catálogo das estimativas por imagem', () => {
    const ctx = escalaTamanhoFratura(true, false, 0.02)
    for (const id of ['catalogo-comprimento', 'catalogo-parafuso', 'catalogo-diametro', 'clav-placa', 'rd-placa'] as const)
      expect(explicaTamanho(id, ctx, '40', 'mm')).not.toMatch(/±|genérico/)
    expect(explicaTamanho('atj-inserto', ctx, '10', 'mm')).not.toContain('±')
    expect(explicaTamanho('atj-inserto')).toContain('malha')
    expect(explicaTamanho('rd-placa')).toContain('Medartis APTUS')
    expect(explicaTamanho('tt-estimativa', ctx, '85', 'mm')).toContain('±1,7 mm')
    expect(explicaTamanho('rd-distais', ctx, '20', 'mm')).toContain('±0,4 mm')
  })

  it('o diâmetro real do parafuso transforma diâmetros em escala medida', () => {
    expect(escalaTamanhoFratura(false, false).estado).toBe('exemplo')
    expect(escalaTamanhoFratura(false, true).estado).toBe('diametros')
    const ctx = escalaTamanhoFratura(true, true, 0.02)
    expect(ctx.estado).toBe('medida')
    expect(explicaTamanho('tt-cefalico', ctx, '85', 'mm')).toContain('±1,7 mm')
  })

  it('os números dos textos vêm das constantes do núcleo (o texto não inventa regra)', () => {
    expect(explicaTamanho('tt-cefalico')).toMatch(/8 mm do ápice/)
    expect(explicaTamanho('tt-cefalico')).toMatch(/5 em 5 mm/)
    expect(explicaTamanho('colo-comprimentos')).toMatch(/30 a 150 mm/)
    expect(explicaTamanho('tt-haste-diam')).toMatch(/10 mm/)
    expect(explicaTamanho('haste-conjunto')).not.toMatch(/fresar|fresagem/i)
    expect(explicaTamanho('banda-fios')).toMatch(/folga de 3 mm/)
  })

  it('todo id é usado em alguma tela e todo id usado existe', () => {
    const usados = new Set<string>()
    for (const { s } of fontes) for (const m of s.matchAll(/(?:tamanho: |<ExplicaTamanho id=\{?)['"]([a-z-]+)['"]/g)) usados.add(m[1])
    for (const id of usados) expect(ids, `id usado sem texto: ${id}`).toContain(id)
    for (const id of ids) expect(usados.has(id), `texto sem uso: ${id}`).toBe(true)
  })

  // Medidas da imagem que NÃO são tamanho de implante (distâncias entre marcas, diferenças, ossos): ficam sem frase.
  const NAO_E_TAMANHO: [string, string][] = [
    ['fraturas/cora.tsx', 'Cunha'], // Altura geométrica da osteotomia na entrada do corte.
    ['deformidade/Ossos3D.tsx', 'Cunha lateral'], ['ensino/Estudio.tsx', 'Comprimento × largura × espessura'],
    ['fraturas/Fratura.tsx', 'Cabeça'], ['fraturas/Fratura.tsx', 'Comprimento da fíbula'],
    ['fraturas/diafiseUmero.tsx', 'Comprimento entrada-alvo'], ['fraturas/diafiseUmero.tsx', 'Haste × istmo'], ['fraturas/diafiseUmero.tsx', 'Bloqueio ao traço'],
    ['fraturas/diafiseUmero.tsx', 'Cabeça-tubérculo'], ['fraturas/diafiseUmero.tsx', 'Placa × tubérculo maior'], ['fraturas/diafiseUmero.tsx', 'Cabeça: ponta mais perto'],
    ['fraturas/mao.tsx', 'Comprimento'], ['fraturas/r12b.tsx', 'Furo ao traço'], ['fraturas/r12b.tsx', 'Furo à cortical posterior'], ['fraturas/r12b.tsx', 'Parafusos'],
  ]
  it('nenhum cartão de tamanho de implante fica sem a frase', () => {
    const TAM = /^(Haste|Parafuso|Placa|Fio|Cúpula|Cunha|Comprimento|Elemento|Bloqueio|Distais|Diáfise|Terço|Sindesmose|Cabeça|Furo|Canulado|Pino|Banda|Tamanho)/i
    const sem: string[] = []
    for (const { a, s } of fontes) for (const m of s.matchAll(/\{ rot: (?:'([^']+)'|<Termo t="([^"]+)")/g)) {
      const rot = (m[1] ?? m[2])!
      const resto = s.slice(m.index, m.index! + 700), fim = resto.indexOf('{ rot:', 10), ch = fim > 0 ? resto.slice(0, fim) : resto
      if (!/un: '(mm|furos)'/.test(ch) || !TAM.test(rot) || /tamanho: /.test(ch.slice(0, 200)) || /escolhido por você/.test(ch)) continue
      if (!NAO_E_TAMANHO.some(([f, r]) => f === a && r === rot)) sem.push(`${a}: ${rot}`)
    }
    expect(sem).toEqual([])
  })
})
