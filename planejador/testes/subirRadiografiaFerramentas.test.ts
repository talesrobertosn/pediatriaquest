import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { FERRAMENTAS, ferramentasDaLista, hrefCaso, hrefFerramenta } from '../../src/planejador/v2/catalogo/casos'
import { entregarArquivo, incidenciaDoArquivo, tomarArquivo } from '../../src/planejador/v2/catalogo/entrega'

const CASCA = readFileSync(resolve(__dirname, '../../src/planejador/v2/Casca.tsx'), 'utf8')
const SUBIR = readFileSync(resolve(__dirname, '../../src/planejador/v2/inicio/SubirRadiografia.tsx'), 'utf8')

/** UX-01 (auditoria de 15/12/2026): depois de subir a radiografia, nenhuma ferramenta da lista pode abrir um caso de exemplo. */
describe('Subir radiografia: toda ferramenta da lista abre a imagem enviada', () => {
  const lista = ferramentasDaLista()

  it('a lista cobre todas as ferramentas que têm caso', () => {
    expect(lista.length).toBeGreaterThanOrEqual(30)
    for (const c of lista) expect(FERRAMENTAS.some((f) => f.rota === c.rota), c.rota).toBe(true)
  })

  it('o endereço de cada ferramenta vai sem ?caso= (o exemplo nunca toma o lugar da imagem)', () => {
    for (const c of lista) {
      const href = hrefFerramenta(c)
      expect(href, c.rota).toBe(`#/${c.rota}`)
      expect(href, c.rota).not.toContain('caso=')
      expect(CASCA.includes(`'${c.rota}'`), c.rota).toBe(true)
    }
  })

  it('o caso de exemplo continua com o ?caso= na vitrine (só o envio da própria imagem o ignora)', () => {
    expect(hrefCaso({ rota: 'quadril', caso: 'pelve-1' })).toBe('#/quadril?caso=pelve-1')
  })

  it('a imagem enviada chega a cada ferramenta: o arquivo entregue é o mesmo, uma única vez', () => {
    for (const c of lista) {
      const arq = new File([new Uint8Array([1, 2, 3])], `minha-${c.rota}.jpg`, { type: 'image/jpeg' })
      entregarArquivo(arq, 'ap')
      expect(incidenciaDoArquivo(arq), c.rota).toBe('ap')
      expect(tomarArquivo(), c.rota).toBe(arq)
      expect(tomarArquivo(), c.rota).toBeNull()
    }
  })

  it('a folha usa o endereço sem caso em toda escolha (lista e sugestões; a leitura da imagem só filtra a região)', () => {
    expect(SUBIR).toContain('hrefFerramenta(c)')
    expect(SUBIR).not.toContain('hrefCaso')
    // um único caminho de escolha: todos os botões chamam ir()
    expect((SUBIR.match(/onClick=\{\(\) => ir\(c\)\}/g) ?? []).length).toBe(2)
  })
})
