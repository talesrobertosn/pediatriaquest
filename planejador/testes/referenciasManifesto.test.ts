/**
 * Manifestos das radiografias de REFERÊNCIA do Medir sozinho (docs/planejador/referencias/*.json): só lê os JSON.
 * As imagens ficam fora do git (~/oq-ia/referencias); o conferidor completo, com o sha256 das cópias, é
 * scripts/planejador/ia/validar_referencias.py.
 */
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PASTA = resolve(__dirname, '../../docs/planejador/referencias')

// ids do app (src/planejador/v2/fraturas/Fratura.tsx, marcos do motor sem calibração, degrau e implante)
const IDS: Record<string, string[]> = {
  'joelho-ap': ['quadril', 'joelhoFemur', 'joelhoTibia', 'tornozelo'],
  'radio-distal@PA': ['eixoA', 'eixoB', 'estiloide', 'cantoUlnar', 'cabecaUlna'],
  'radio-distal@perfil': ['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal', 'corVol', 'corDor', 'gotaBase', 'gotaPonta'],
  tornozelo: ['plafondA', 'plafondB', 'domoA', 'domoB', 'cecA', 'cecB', 'tfA', 'tfB', 'tracoA', 'tracoB', 'tubAnt', 'fibLat', 'fibMed', 'malLat', 'malMed', 'procLat', 'fibLatP', 'tibMed'],
  // pé AP: os eixos do motor do hálux (nucleo/motor/halux.ts)
  pe: ['m1A', 'm1B', 'f1A', 'f1B', 'm2A', 'm2B', 'm4A', 'm4B', 'm5A', 'm5B'],
}
/** Mínimo de registros por ferramenta (o pé começou com 18, 15/12/2026) */
const MINIMO: Record<string, number> = { pe: 18 }
/**
 * Ferramentas em que o Tales liberou radiografia sem conferir licença (pé, 15/12/2026: "de qualquer fonte", com a URL
 * de origem anotada e sem nome, data ou registro visível): a licença só precisa estar escrita.
 */
const LICENCA_LIVRE = new Set(['pe', 'joelho-ap'])
const LICENCA = /^(CC0( 1\.0)?|CC BY(-SA)? [1-4]\.0( [a-z]{2})?|Public domain|Domínio público)$/i

interface Marco { id: string; p: { x: number; y: number } | null; confianca: number; incertezaPx?: number }
interface Registro {
  formato: string; versao: number; ferramenta: string
  imagem: { arquivo: string; largura: number; altura: number; sha256: string; licenca: string; autor: string; fonte: string; paciente?: string | null; sha1Commons?: string }
  marcos: Marco[]
}
interface Manifesto { formato: string; versao: number; ferramenta: string; esquema: string[]; registros: Registro[] }

const arquivos = readdirSync(PASTA).filter((f) => f.endsWith('.json'))

describe('referências do Medir sozinho', () => {
  it('há manifestos', () => expect(arquivos.length).toBeGreaterThan(0))

  for (const nome of arquivos) {
    const man = JSON.parse(readFileSync(resolve(PASTA, nome), 'utf8')) as Manifesto
    describe(nome, () => {
      it('formato, ferramenta e esquema com os ids do app', () => {
        expect(man.formato).toBe('ortoquestoes.referencias')
        expect(man.versao).toBe(1)
        expect(nome).toBe(`${man.ferramenta}.json`)
        expect(man.esquema).toEqual(IDS[man.ferramenta])
        expect(man.registros.length).toBeGreaterThanOrEqual(MINIMO[man.ferramenta] ?? 30)
      })

      it('cada registro: marcos v1, ids válidos, pontos dentro da imagem, incerteza e licença aberta', () => {
        const ids = new Set(IDS[man.ferramenta])
        for (const r of man.registros) {
          const ctx = r.imagem.arquivo
          expect(r.formato, ctx).toBe('ortoquestoes.marcos')
          expect(r.versao, ctx).toBe(1)
          expect(r.ferramenta, ctx).toBe(man.ferramenta)
          expect(r.imagem.sha256, ctx).toMatch(/^[0-9a-f]{64}$/)
          if (LICENCA_LIVRE.has(man.ferramenta)) expect(r.imagem.licenca.trim(), ctx).not.toBe('')
          else expect(r.imagem.licenca, ctx).toMatch(LICENCA)
          expect(r.imagem.autor.trim(), ctx).not.toBe('')
          expect(r.imagem.fonte.trim(), ctx).not.toBe('')
          expect(new Set(r.marcos.map((m) => m.id)), ctx).toEqual(ids)
          for (const m of r.marcos) {
            if (!m.p) continue
            expect(m.id.startsWith('traco'), `${ctx} ${m.id}`).toBe(false)
            expect(m.p.x, `${ctx} ${m.id}`).toBeGreaterThanOrEqual(0)
            expect(m.p.y, `${ctx} ${m.id}`).toBeGreaterThanOrEqual(0)
            expect(m.p.x, `${ctx} ${m.id}`).toBeLessThanOrEqual(r.imagem.largura)
            expect(m.p.y, `${ctx} ${m.id}`).toBeLessThanOrEqual(r.imagem.altura)
            expect(m.incertezaPx, `${ctx} ${m.id}`).toBeGreaterThan(0)
          }
        }
      })

      it('sem imagem nem paciente repetido', () => {
        for (const campo of ['sha256', 'sha1Commons', 'paciente', 'arquivo'] as const) {
          const v = man.registros.map((r) => r.imagem[campo]).filter((x): x is string => !!x)
          expect(new Set(v).size, campo).toBe(v.length)
        }
      })
    })
  }
})
