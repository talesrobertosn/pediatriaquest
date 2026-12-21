import { radianos, vec, type Vec } from './geometria'

/**
 * Biblioteca de implantes do PoC — SOMENTE modelos GENÉRICOS EDUCACIONAIS.
 *
 * Nenhuma dimensão abaixo corresponde a implante comercial. São fórmulas
 * paramétricas plausíveis, escolhidas para exercitar o motor (tamanhos
 * discretos, offset standard/high, comprimentos de colo, compatibilidade
 * cúpula–cabeça). O esquema completo, com rastreabilidade de fabricante,
 * revisão e validação dimensional, está em SURGICAL_PLANNER_IMPLANT_SCHEMA.md.
 *
 * Referencial local de todo componente femoral (mm, para quadril DIREITO,
 * que na AP aparece à esquerda da imagem):
 *   origem = interseção do eixo da haste com a linha de osteotomia nominal
 *   +y = distal ao longo do eixo da haste; +x = medial
 * O quadril esquerdo usa o mesmo desenho espelhado em x.
 */

export interface Procedencia {
  tipo: 'parametrico-educacional' | 'template-fabricante' | 'importado-usuario'
  fabricante: string
  referencia: string
  versao: string
  validacaoDimensional: 'nao-aplicavel' | 'pendente' | 'validado'
  aviso: string
}

export interface VarianteOffset {
  id: 'std' | 'ho'
  rotulo: string
  /** centro da cabeça com colo 0, no referencial local */
  centroCabeca0: Vec
}

export interface TamanhoHaste {
  rotulo: string
  contorno: Vec[]
  ponta: Vec
  /** ponto medial (calcar) onde a osteotomia nominal encontra o contorno */
  calcar: Vec
  variantes: VarianteOffset[]
}

export interface ModeloHaste {
  id: string
  nome: string
  categoria: 'femoral'
  fixacao: 'nao-cimentada' | 'cimentada'
  /** Khanuja et al., 2011 — tipo de geometria da haste não cimentada */
  khanuja?: '1' | '2' | '3A' | '3B' | '3C' | '4' | '5' | '6'
  ccdGraus: number
  /** direção do colo (unitária, aponta para a cabeça), referencial local */
  direcaoColo: Vec
  /** direção da osteotomia nominal (perpendicular ao colo), local */
  direcaoCorte: Vec
  comprimentosColo: { rotulo: string; mm: number }[]
  tamanhos: TamanhoHaste[]
  procedencia: Procedencia
}

export interface TamanhoCupula {
  rotulo: string
  diametroExternoMm: number
  cabecasCompativeisMm: number[]
}

export interface ModeloCupula {
  id: string
  nome: string
  categoria: 'acetabular'
  fixacao: 'nao-cimentada' | 'cimentada'
  espessuraConchaMm: number
  tamanhos: TamanhoCupula[]
  procedencia: Procedencia
}

const PROCEDENCIA_EDU: Procedencia = {
  tipo: 'parametrico-educacional',
  fabricante: 'Genérico (OrtoQuestões, educacional)',
  referencia: 'Fórmulas paramétricas do PoC — não representam produto comercial',
  versao: 'poc-0.1',
  validacaoDimensional: 'nao-aplicavel',
  aviso: 'MODELO GENÉRICO EDUCACIONAL. Não usar para escolher implante real.',
}

function hasteGenerica(ccd: number, id: string, nome: string): ModeloHaste {
  // direção do colo: o eixo distal (0,1) girado de `ccd` graus para medial
  const a = radianos(ccd)
  const u = vec(Math.sin(a), Math.cos(a))
  const corte = vec(-u.y, u.x) // perpendicular ao colo, aponta medial-distal
  const tamanhos: TamanhoHaste[] = []
  for (let s = 1; s <= 10; s++) {
    const L = 115 + 5 * s
    const wl = 9 + 0.4 * s
    const cx = 12 + 0.6 * s
    const calcar = vec(cx, (cx / corte.x) * corte.y)
    const ponta = vec(0, L)
    const contorno: Vec[] = [
      vec(-wl, -16),
      vec(3, -21),
      vec(calcar.x - 2.5, calcar.y - 11),
      calcar,
      vec(6 + 0.3 * s, 60),
      vec(3 + 0.2 * s, L - 6),
      ponta,
      vec(-(3 + 0.2 * s), L - 6),
      vec(-(wl - 1), 40),
    ]
    const h0 = vec(32 + 1.0 * s, -(26 + 0.4 * s))
    tamanhos.push({
      rotulo: String(s),
      contorno,
      ponta,
      calcar,
      variantes: [
        { id: 'std', rotulo: 'Standard', centroCabeca0: h0 },
        { id: 'ho', rotulo: 'High offset (+6 mm lateral)', centroCabeca0: vec(h0.x + 6, h0.y) },
      ],
    })
  }
  return {
    id,
    nome,
    categoria: 'femoral',
    fixacao: 'nao-cimentada',
    khanuja: '3A',
    ccdGraus: ccd,
    direcaoColo: u,
    direcaoCorte: corte,
    comprimentosColo: [
      { rotulo: 'P (−3,5)', mm: -3.5 },
      { rotulo: 'M (+0)', mm: 0 },
      { rotulo: 'L (+3,5)', mm: 3.5 },
      { rotulo: 'XL (+7)', mm: 7 },
    ],
    tamanhos,
    procedencia: PROCEDENCIA_EDU,
  }
}

export const HASTE_EDU_132 = hasteGenerica(132, 'edu-haste-conica-132', 'Haste cônica genérica 132° (educacional)')
export const HASTE_EDU_127 = hasteGenerica(127, 'edu-haste-conica-127', 'Haste cônica genérica 127° (educacional)')

export const CUPULA_EDU: ModeloCupula = {
  id: 'edu-cupula-hemisferica',
  nome: 'Cúpula hemisférica genérica (educacional)',
  categoria: 'acetabular',
  fixacao: 'nao-cimentada',
  espessuraConchaMm: 4,
  tamanhos: Array.from({ length: 12 }, (_, i) => {
    const d = 44 + 2 * i
    return {
      rotulo: `${d} mm`,
      diametroExternoMm: d,
      cabecasCompativeisMm: d <= 46 ? [28] : d <= 50 ? [28, 32] : [28, 32, 36],
    }
  }),
  procedencia: PROCEDENCIA_EDU,
}

export const CATALOGO = {
  hastes: [HASTE_EDU_132, HASTE_EDU_127],
  cupulas: [CUPULA_EDU],
  cabecasMm: [28, 32, 36],
}

export function haste(id: string): ModeloHaste {
  const h = CATALOGO.hastes.find((x) => x.id === id)
  if (!h) throw new Error(`Haste desconhecida: ${id}`)
  return h
}

export function cupula(id: string): ModeloCupula {
  const c = CATALOGO.cupulas.find((x) => x.id === id)
  if (!c) throw new Error(`Cúpula desconhecida: ${id}`)
  return c
}

/** Troca de tamanho só entre tamanhos do catálogo — nunca redimensiona livremente. */
export function tamanhoVizinho<T extends { rotulo: string }>(lista: T[], atual: string, passo: number): string {
  const i = lista.findIndex((t) => t.rotulo === atual)
  if (i < 0) throw new Error(`Tamanho ${atual} não existe no catálogo`)
  const j = Math.max(0, Math.min(lista.length - 1, i + passo))
  return lista[j].rotulo
}

export function cabecaCompativel(cup: ModeloCupula, tamanhoCupula: string, cabecaMm: number): boolean {
  const t = cup.tamanhos.find((x) => x.rotulo === tamanhoCupula)
  return !!t && t.cabecasCompativeisMm.includes(cabecaMm)
}
