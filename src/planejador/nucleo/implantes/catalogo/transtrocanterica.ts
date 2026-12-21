import aco from './trauma/traumedica-hpf2.json'
import titanio from './trauma/traumedica-hpf2-titanio.json'

const pdf = (id: string) => `https://drive.google.com/file/d/${id}/view`
/** Traumédica, Placa Tubo DHS 135° modelo 1. Catálogo, pp. 5 e 7–9, e IFUs. */
export const DHS = {
  catalogo: pdf('1EXCRXh-D5jBxyE8Lib-KX0xzBNY44t-b'),
  placa: pdf('1k_5hfQxVSa7mVLsat-Z8B-uRVrJf2Q9r'), // 80057410017 p. 9 §1.4.3
  larguraMm: 19, espessuraMm: 7, passoFurosMm: 19, corticalMm: 4.5,
  parafuso: pdf('1I3K4XgillKMYtMDpf0LWF0ioy7XzuoEu'), // 80057410015 p. 1
  corpoMm: 8, roscaDiamMm: 12.7, passoRoscaMm: 3.25,
}
const placas = [
  [2, 62], [3, 81], [4, 100], [5, 119], [6, 138], [8, 176], [10, 214],
  [12, 252], [14, 290], [16, 328], [18, 366], [20, 404], [22, 442],
].map(([furos, comprimentoMm]) => ({
  tipo: 1 as const, id: 50200 + furos, fabricante: 'Traumédica', linha: 'Placa tubo DHS 135° · modelo 1',
  tamanho: `${furos} furos · ${comprimentoMm} mm${furos === 2 || furos >= 12 ? ' · sob encomenda' : ''}`,
  angulo: 135, furos, comprimentoMm, url: DHS.catalogo, diametroParafusoMm: DHS.roscaDiamMm,
  parafusos: [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105],
}))
const hastes = [aco, titanio].flatMap(c => c.hastes.map(h => ({
  tipo: 0 as const, id: Number(h.codigo), fabricante: c.fabricante, linha: `${c.nome} · ${c.anguloGraus}°`,
  tamanho: `Ø ${h.diametroMm} × ${h.comprimentoMm} mm`,
  angulo: c.anguloGraus, diametroMm: h.diametroMm, comprimentoMm: h.comprimentoMm, url: c.url,
  diametroParafusoMm: c.diametroParafusoMm, roscaMm: c.roscaMm, parafusos: c.parafusos.map(p => p.comprimentoMm),
})))
export const modelosTT = [...hastes, ...placas]
export const modeloTT = (id?: number) => modelosTT.find(i => i.id === id)
export const padraoTT = (tipo: number) => tipo === 1 ? 50204 : 450111170

export function trocarModeloTT(o: Record<string, number>, id: number): Record<string, number> {
  const m = modeloTT(id)
  if (!m) return o
  const novo = { ...o }
  for (const chave of ['hasteProxMm', 'hasteDistMm', 'hasteCurtaMm', 'cefalicoMm', 'furos', 'folga', 'folgaSao']) delete novo[chave]
  return {
    ...novo, modeloTT: m.id, tipo: m.tipo, angulo: m.angulo, roscaTT: m.tipo === 0 ? m.roscaMm : 20,
    ...(m.tipo === 1 ? { furos: m.furos } : { hasteDistMm: m.diametroMm, hasteCurtaMm: m.comprimentoMm }),
  }
}

/** Só o passo é cotado. Centralização da última perfuração a meio passo da ponta é convenção gráfica. */
export function centrosPlacaTT(m: typeof placas[number]) {
  return Array.from({ length: m.furos }, (_, i) => m.comprimentoMm - (m.furos - i - 0.5) * DHS.passoFurosMm)
}
export function avisoTT(o: Record<string, number>) {
  const m = modeloTT(o.modeloTT)
  if (!m) return
  return `${m.fabricante} ${m.linha} · ${m.tamanho} · cód. ${m.id} · catálogo p. 5. ${m.tipo === 0
    ? 'Curvatura, segmento proximal e posição dos furos'
    : 'Tubo e posição inicial dos furos'} em molde genérico (forma aproximada). Conferir no gabarito oficial.`
}
