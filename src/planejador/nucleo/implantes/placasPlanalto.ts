import placaL from './catalogo/trauma/traumedica-placa-l.json'
import placaT from './catalogo/trauma/traumedica-placa-t.json'

/** Traumédica, catálogo p. 14, instruções de uso IMP D5_032_22_REV_05 p. 43. */
export const placasTibiais = [placaL, placaT].flatMap(linha =>
  linha.tamanhos.map(t => ({ linha, ...t, rotulo: `${linha.nome} · ${t.lado} · ${t.furos} furos · ${t.comprimentoMm} mm · ${t.codigo}` })))
export type PlacaTibial = typeof placasTibiais[number]

export const placaPorCodigo = (id: number) => placasTibiais.find(t => Number(t.codigo) === id)

/** Exemplo da primeira placa L sem asterisco de venda sob consulta, no lado do caso. */
export function primeiraPlaca(lado: 'Esquerdo' | 'Direito') {
  const p = placasTibiais.find(t => !t.sobConsulta && t.lado === (lado === 'Esquerdo' ? 'esquerda' : 'direita'))
  return p ? Number(p.codigo) : 0
}

export const avisoTrauLocking = 'Forma aproximada. Posições e trajetórias dos parafusos — regra do modelo, sem fonte. Conferir.'
export function linhasPlaca(p?: PlacaTibial) {
  return p ? [
    `${p.linha.fabricante} · ${p.rotulo} · espessura ${p.linha.espessuraMm} mm — referência: catálogo p. ${p.linha.pagina} · instruções de uso p. 43 · Anvisa ${p.linha.anvisa}.`,
    avisoTrauLocking,
  ] : ['Genérico (forma aproximada). Placa e parafusos sem referência comercial — referência: sem fonte cadastrada.']
}

/** Tabela TrauLocking Screw Ø 3,50, T10, p. 54. Não atribui compatibilidade a um furo. */
export const comprimentosTrauLocking35 = [
  10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46,
  48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 85, 90,
]
