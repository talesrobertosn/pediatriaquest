import { parafusoBicortical } from './autoFraturas'
import { dist, ponto, sub, unit, type Vec } from './geometria'
import { LIMITES_LADO_SAO } from './contralateral'
import { PLACAS_CLAVICULA } from './implantes/catalogo/medartisClavicula'
import { PLACAS_VOLARES } from './implantes/catalogo/medartisVolar'
import { modelosTT } from './implantes/catalogo/transtrocanterica'
import { placasOlecrano } from './implantes/placasOlecrano'
import { placasTibiais } from './implantes/placasPlanalto'
import { PHILOS, FONTE_PHILOS } from './philos'

export interface Candidata {
  codigo: string
  mm: number
  furos?: number
  centros?: readonly number[]
  faixa: string
  fonte: string
  descricao: string
}

/** A família, a técnica e o lado vêm do seletor, nunca da orientação da radiografia. */
export function placasDaLinha(rota: string, o: Record<string, number>): Candidata[] {
  switch (rota) {
    case 'clavicula': {
      const atual = PLACAS_CLAVICULA.find(p => p.id === o.placaClav)
      return PLACAS_CLAVICULA.filter(p => p.lado === atual?.lado).map(p => ({
        faixa: 'aptus-clavicula', codigo: 'A-4851.' + p.id, mm: p.comprimentoMm, furos: p.furos, fonte: 'Medartis APTUS, p. 108',
        descricao: p.lado + (p.curva ? ' · curva ' + p.curva : ''),
        centros: p.centros.map(x => o.inverterClav ? p.comprimentoMm - x : x),
      }))
    }
    case 'radio-distal':
      return PLACAS_VOLARES.filter(p => p.id === o.placaV).map(p => ({
        faixa: p.codigoD === 106 ? 'aptus-adaptive' : 'aptus-fpl', codigo: 'A-4750.' + p.id, mm: p.comprimentoMm, descricao: p.modelo + ' · ' + p.lado,
        fonte: 'Medartis APTUS, p. ' + p.pagina,
      }))
    case 'umero-proximal':
      return PHILOS.some(p => p.id === o.philos) ? PHILOS.map(p => ({
        faixa: p.linha.includes('Long') ? 'philos-long' : 'philos', codigo: p.codigo, mm: p.comprimento, furos: p.furos, descricao: p.linha, fonte: FONTE_PHILOS,
      })) : []
    case 'olecrano': {
      const atual = placasOlecrano.find(p => p.id === o.placaOleId)
      return o.tipo === 1 ? placasOlecrano.filter(p => p.lado === atual?.lado && p.modelo === atual.modelo).map(p => ({
        faixa: p.codigo, codigo: p.codigo, mm: p.comprimento, furos: p.furos, descricao: p.modelo + ' · ' + p.lado,
        fonte: 'Medartis APTUS, p. ' + p.pagina,
      })) : []
    }
    case 'planalto-tibial': {
      const atual = placasTibiais.find(p => Number(p.codigo) === o.placa)
      return placasTibiais.filter(p => p.lado === atual?.lado && p.linha === atual.linha).map(p => ({
        faixa: 'traulocking-' + p.codigo, codigo: p.codigo, mm: p.comprimentoMm, furos: p.furos, fonte: 'Traumédica, p. ' + p.linha.pagina,
        descricao: p.linha.nome + ' · ' + p.lado + (p.sobConsulta ? ' · sob consulta' : ''),
      }))
    }
    case 'tornozelo':
      return o.modeloFibula === 51 || o.modeloFibula === 52 ? [{
        faixa: 'aptus-fibula', codigo: 'A-4954.' + o.modeloFibula, mm: 93, furos: 14,
        descricao: 'TriLock lateral com aba · ' + (o.modeloFibula === 51 ? 'Esquerda' : 'Direita'),
        fonte: 'Medartis APTUS, p. 132',
      }] : []
    case 'transtrocanterica':
      return o.tipo === 1 && modelosTT.some(p => p.tipo === 1 && p.id === o.modeloTT)
        ? modelosTT.flatMap(p => p.tipo === 1 ? [{ faixa: 'dhs-502', codigo: String(p.id), mm: p.comprimentoMm, furos: p.furos,
          descricao: p.linha + (p.tamanho.includes('encomenda') ? ' · sob encomenda' : ''), fonte: 'Traumédica DHS, p. 5' }] : []) : []
    default: return []
  }
}

export interface IntervaloPlaca {
  calA: Vec; calB: Vec; calMm: number
  inicio: Vec; traco: Vec; minimo: Vec; limite: Vec
}

/** Compara dimensões. Quem planeja define as duas extremidades e a cobertura mínima.
 * Não deduz estabilidade, indicação, lateralidade ou mínimo de furos por fragmento. */
export function compararPlacas(p: IntervaloPlaca, lista: Candidata[]) {
  const d = dist(p.calA, p.calB)
  const mmPx = p.calMm / d
  const [min, max] = LIMITES_LADO_SAO.escalaMmPorPx
  if (!(d > 1 && Number.isFinite(d) && mmPx >= min && mmPx <= max)) return null
  const limite = dist(p.inicio, p.limite) * mmPx
  if (!(limite > 0 && Number.isFinite(limite))) return null
  const eixo = unit(sub(p.limite, p.inicio))
  const projetar = (q: Vec) => ponto(sub(q, p.inicio), eixo) * mmPx
  const traco = projetar(p.traco), minimo = projetar(p.minimo)
  if (!(traco > 0 && minimo > traco && minimo <= limite + 1e-9)) return null
  const candidatas = lista.filter(c => c.mm >= minimo - 1e-9 && c.mm <= limite + 1e-9)
    .sort((a, b) => a.mm - b.mm).map(c => {
      const antes = c.centros?.filter(x => x < traco - 1e-9).length
      const depois = c.centros?.filter(x => x > traco + 1e-9).length
      return { ...c, antes, depois }
    })
  return { mmPx, minimo, limite, traco, candidatas }
}

/** As posições são os níveis bicorticais escolhidos por quem mede.
 * A tabela não certifica compatibilidade, orientação ou ocupação de um furo. */
export function porFuro(ids: readonly number[], larguras: readonly number[], catalogo: readonly number[]) {
  if (!ids.length || ids.length !== larguras.length || new Set(ids).size !== ids.length ||
    ids.some(i => !Number.isSafeInteger(i) || i < 1) || larguras.some(x => !(x > 0 && Number.isFinite(x)))) return []
  return ids.map((id, i) => {
    const largura = larguras[i]
    const mm = parafusoBicortical(largura, undefined, catalogo)
    return { id, largura, mm: Number.isFinite(mm) ? mm : null }
  })
}
