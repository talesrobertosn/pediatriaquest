/**
 * Caso real compartilhado: panorâmica em carga com licença aberta (Hellerhoff, Wikimedia Commons, CC BY-SA 3.0),
 * marcos e calibração pela régua da própria imagem.
 * Usado pela aba Panorâmica e pelas abas HTO e Alinhamento ATJ (mesma imagem, mesmos marcos).
 */
import { ativo } from '../ativos'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { f1 } from './ui'
import type { MarcosMembro } from '../nucleo/membro'
import type { NivelOsteotomia } from '../nucleo/osteotomia'

export type ChaveM = 'quadril' | 'joelhoFemur' | 'joelhoTibia' | 'tornozelo' | 'condiloMedial' | 'condiloLateral' | 'planaltoMedial' | 'planaltoLateral'
export type Lado = 'D' | 'E'
export interface Caso {
  id: string; nome: string; arquivo: string; largura: number; altura: number; vista: string
  regua?: { a: Vec; b: Vec; mm: number; texto: string }
  mmPorPxPadrao: number; avisoEscala?: string
  lados: Partial<Record<Lado, Record<ChaveM, Vec>>>
  pos?: { caso: string; nota: string }
  descricao: string
}

export const CASOS: Caso[] = [
  {
    id: 'pan-real-varo', nome: 'Panorâmica em carga, genu varo (radiografia real)', arquivo: ativo('casos/panoramica-real-varo.jpg'), largura: 314, altura: 1116, vista: '0 0 314 1116',
    regua: { a: vec(287, 95), b: vec(287, 995.5), mm: 700, texto: 'régua radiopaca da própria imagem, marcas de 80 cm e 10 cm (700 mm); vale no plano da régua' },
    mmPorPxPadrao: 0.78,
    descricao: 'Radiografia real do membro inferior direito em carga, com genu varo e artrose medial: Hellerhoff, Wikimedia Commons, CC BY-SA 3.0. Imagem de baixa resolução (314 × 1116 px). Os marcos vêm posicionados; arraste para conferir cada um.',
    lados: {
      D: { quadril: vec(203, 75), joelhoFemur: vec(125, 601), joelhoTibia: vec(126, 606), tornozelo: vec(213, 1053), condiloLateral: vec(93, 599), condiloMedial: vec(160, 603), planaltoLateral: vec(82, 609), planaltoMedial: vec(175, 610) },
    },
  },
]

/** Dobradiça e entrada sugeridas a partir dos marcos (o usuário ajusta). */
export function sugerirCortes(m: MarcosMembro, nivel: NivelOsteotomia): { dobradica: Vec; entrada: Vec } {
  const w = dist(m.planaltoMedial, m.planaltoLateral)
  const med = unit(sub(m.planaltoMedial, m.planaltoLateral))
  const desce = unit(sub(m.tornozelo, m.joelhoTibia ?? m.joelhoFemur))
  if (nivel === 'tibia') {
    // cunha de abertura medial: dobradiça ~15% da largura para dentro da cortical lateral, ~20% abaixo
    return {
      dobradica: soma(soma(m.planaltoLateral, esc(med, 0.15 * w)), esc(desce, 0.22 * w)),
      entrada: soma(soma(m.planaltoMedial, esc(med, -0.05 * w)), esc(desce, 0.5 * w)),
    }
  }
  // fêmur distal, cunha de abertura lateral: dobradiça medial acima do côndilo, entrada lateral
  return {
    dobradica: soma(soma(m.condiloMedial, esc(med, -0.12 * w)), esc(desce, -0.75 * w)),
    entrada: soma(soma(m.condiloLateral, esc(med, 0.05 * w)), esc(desce, -0.4 * w)),
  }
}

/** Ressecção negativa = o plano não toca o osso: defeito a preencher (cimento, enxerto, cunha). */
export const res = (v: number) => (v < 0 ? `defeito ${f1(-v)} mm` : `${f1(v)} mm`)
