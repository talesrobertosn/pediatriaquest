/**
 * Formato dos JSON de laudo (docs/planejador/conteudo/laudo/*.json) e do glossário
 * (docs/planejador/conteudo/termos/termos.json). Molde: DIRETOR, seção 3.4.
 *
 * Cada laudo tem: ferramenta, titulo, versao, revisadoPeloTales, conferir: true, nucleo (arquivo e objeto de
 * referências, ou null), medidas (por id da tela/ajuda: nome, oQueMede, faixas com status e frase, fontes,
 * idNucleo), classificacoes (regra e classes com critério), sintese, conduta (cada item com fonte), termos e fontes
 * (livro, edição, capítulo, pagLivro = página impressa ou null, pagPdf só para achar o trecho).
 * Faixas: "de" fechado, "ate" aberto; null = sem limite.
 */
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const RAIZ = resolve(__dirname, '../..')
const PASTA = resolve(RAIZ, 'docs/planejador/conteudo/laudo')
const TERMOS = JSON.parse(readFileSync(resolve(RAIZ, 'docs/planejador/conteudo/termos/termos.json'), 'utf8'))
const arquivos = readdirSync(PASTA).filter((f) => f.endsWith('.json')).sort()
const laudos = arquivos.map((f) => ({ f, d: JSON.parse(readFileSync(resolve(PASTA, f), 'utf8')) }))

const STATUS = new Set(['normal', 'limitrofe', 'alterado', 'sem-referencia'])
const REGRAS = new Set(['faixa-unica', 'pior-das-medidas', 'todas-as-medidas', 'por-idade', 'escolha-visual'])
// Tom: conduta descrita, nunca ordem (DIRETOR 3.3); regras do site: sem travessão, sem "PDF".
const PROIBIDO = [/\bfaça\b/i, /\bindique\b/i, /\bopere\b/i, /\bdeve-se operar\b/i, /—/, /\bPDF\b/]

function textos(o: unknown, saida: string[] = []): string[] {
  if (typeof o === 'string') saida.push(o)
  else if (Array.isArray(o)) o.forEach((x) => textos(x, saida))
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (k !== 'fontes' && k !== 'nucleo') textos(v, saida)
  return saida
}

describe('glossário de termos', () => {
  it('tem termos com nome e explicação curta', () => {
    const t = TERMOS.termos as Record<string, { nome: string; explicacao: string }>
    expect(Object.keys(t).length).toBeGreaterThan(150)
    for (const [id, v] of Object.entries(t)) {
      expect(id, id).toMatch(/^[a-z0-9-]+$/)
      expect(v.nome, id).toBeTruthy()
      expect(v.explicacao?.length ?? 0, id).toBeGreaterThan(30)
      expect(v.explicacao.length, id).toBeLessThan(420)
    }
  })
})

describe.each(laudos)('laudo $f', ({ f, d }) => {
  it('cabeçalho e selo conferir', () => {
    expect(d.ferramenta).toBe(f.replace(/\.json$/, ''))
    expect(d.titulo).toBeTruthy()
    expect(d.versao).toBeGreaterThanOrEqual(1)
    expect(d.revisadoPeloTales).toBe(false)
    expect(d.conferir).toBe(true)
    expect(Object.keys(d.medidas ?? {}).length).toBeGreaterThan(0)
  })

  it('fontes completas e todas citadas existem', () => {
    const fontes = d.fontes as Record<string, Record<string, unknown>>
    for (const [id, fo] of Object.entries(fontes)) {
      expect(fo.livro, id).toBeTruthy()
      expect(fo.edicao, id).toBeTruthy()
      expect(fo.capitulo, id).toBeTruthy()
      expect('pagLivro' in fo, id).toBe(true)
      expect(typeof fo.pagPdf === 'number' || fo.pagPdf === null, id).toBe(true)
      expect(fo.conferir, id).toBe(true)
    }
    const citadas: string[] = []
    for (const m of Object.values(d.medidas) as any[]) {
      citadas.push(...(m.fontes ?? []))
      if (m.erroMedida?.fonte) citadas.push(m.erroMedida.fonte)
    }
    for (const c of d.classificacoes ?? []) citadas.push(...(c.fontes ?? []))
    for (const itens of Object.values(d.conduta ?? {}) as any[]) for (const it of itens) citadas.push(it.fonte)
    for (const c of citadas) expect(fontes[c], `fonte "${c}" não definida`).toBeTruthy()
  })

  it('medidas: nome, o que mede, faixas ordenadas com frase', () => {
    for (const [id, m] of Object.entries(d.medidas) as [string, any][]) {
      expect(m.nome, id).toBeTruthy()
      expect(m.oQueMede?.length ?? 0, id).toBeGreaterThan(20)
      expect(m.conferir, id).toBe(true)
      expect('idNucleo' in m, id).toBe(true)
      expect(Array.isArray(m.faixas) && m.faixas.length > 0, id).toBe(true)
      let anterior = -Infinity
      for (const fx of m.faixas) {
        expect(STATUS.has(fx.status), `${id}: status ${fx.status}`).toBe(true)
        expect(fx.texto, id).toBeTruthy()
        expect(fx.frase, id).toBeTruthy()
        const de = fx.de ?? -Infinity
        expect(de >= anterior, `${id}: faixas fora de ordem`).toBe(true)
        if (fx.ate !== null && fx.ate !== undefined) {
          expect(fx.ate > de, `${id}: faixa vazia`).toBe(true)
          anterior = fx.ate
        }
      }
      // sem fonte local precisa dizer isso; com fonte, ao menos uma
      if (!m.semFonteLocal) expect((m.fontes ?? []).length, `${id} sem fonte`).toBeGreaterThan(0)
    }
  })

  it('ids do núcleo existem', async () => {
    if (!d.nucleo) return
    const arq = resolve(RAIZ, d.nucleo.arquivo)
    expect(existsSync(arq), arq).toBe(true)
    const mod = await import(arq)
    const refs = mod[d.nucleo.referencias]
    expect(refs, d.nucleo.referencias).toBeTruthy()
    for (const [id, m] of Object.entries(d.medidas) as [string, any][]) {
      if (m.idNucleo) expect(Object.keys(refs), `${id} -> ${m.idNucleo}`).toContain(m.idNucleo)
    }
  })

  it('ids da ajuda existem quando o laudo aponta um arquivo de ajuda', () => {
    if (!d.ajuda) return
    const ajuda = JSON.parse(readFileSync(resolve(RAIZ, 'docs/planejador/conteudo/ajuda', d.ajuda), 'utf8')) as { id: string }[]
    const ids = new Set(ajuda.map((a) => a.id))
    for (const [id, m] of Object.entries(d.medidas) as [string, any][]) if (!m.foraDaAjuda) expect(ids.has(id), `${id} não está em ${d.ajuda}`).toBe(true)
  })

  it('classificações com regra conhecida e critério explícito', () => {
    for (const c of d.classificacoes ?? []) {
      expect(REGRAS.has(c.regra), `${c.id}: regra ${c.regra}`).toBe(true)
      expect(c.nome, c.id).toBeTruthy()
      expect(c.conferir, c.id).toBe(true)
      for (const k of c.classes) expect(k.criterio, `${c.id}/${k.id}`).toBeTruthy()
      for (const m of c.medidas ?? []) expect(d.medidas[m], `${c.id} usa ${m}`).toBeTruthy()
    }
  })

  it('conduta: frases curtas, com fonte, sem tom de ordem', () => {
    for (const [classe, itens] of Object.entries(d.conduta ?? {}) as [string, any[]][]) {
      for (const it of itens) {
        expect(it.fonte, classe).toBeTruthy()
        expect(it.texto.split(/\s+/).length, `${classe}: ${it.texto}`).toBeLessThanOrEqual(40)
      }
    }
    for (const t of textos(d)) for (const p of PROIBIDO) expect(p.test(t), `"${t}" bate em ${p}`).toBe(false)
  })

  it('pós-operatório: casos, medidas e condutas com fonte', () => {
    const p = d.posOperatorio
    if (!p) return
    expect(p.casos.length, 'casos').toBeGreaterThan(0)
    for (const m of p.medidas) expect(d.medidas[m], `pós usa ${m}`).toBeTruthy()
    for (const it of p.conduta) {
      expect(d.fontes[it.fonte], `fonte "${it.fonte}" não definida`).toBeTruthy()
      expect(it.texto.split(/\s+/).length, it.texto).toBeLessThanOrEqual(40)
      if (it.se) expect(d.medidas[it.se.split(/[<>=]/)[0]], `condição ${it.se}`).toBeTruthy()
    }
    for (const r of p.sintese) expect(r.frase ?? r.acrescenta, JSON.stringify(r)).toBeTruthy()
  })

  it('termos do laudo existem no glossário', () => {
    for (const t of d.termos ?? []) expect(TERMOS.termos[t], `termo "${t}" fora de termos.json`).toBeTruthy()
  })
})
