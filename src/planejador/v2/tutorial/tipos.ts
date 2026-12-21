/**
 * Tutorial "Como marcar" (DIRETOR, seção 4): o que cada ferramenta entrega ao tutorial. Sempre a radiografia real do
 * caso pronto e os marcos que o próprio caso já tem (o "gabarito" é a marcação do exemplo, não verdade absoluta).
 */
import type { Vec } from '../../nucleo/geometria'
import type { Medida } from '../Tela'
import type { Regiao } from '../VisorSvg'

/**
 * Pontos em que o lugar exato ao longo de uma linha não importa: o meio de uma diáfise (qualquer altura serve,
 * dentro do trecho) ou a borda de uma cabeça (qualquer ponto do contorno). A distância conta só o que importa.
 */
export type Livre = { tipo: 'reta'; a: Vec; b: Vec } | { tipo: 'circulo'; c: Vec; r: number }

export interface PontoTut {
  id: string
  /** nome curto do ponto ("1º metatarso, base") */
  nome: string
  /** UMA frase de como achar o ponto (até ~12 palavras) */
  frase: string
  /** posição no caso pronto */
  p: Vec
  /** Projeção declarada pela etapa, independente da ordem dos arquivos. */
  vista?: string
  /** região da radiografia mostrada enquanto se acha este ponto (a da etapa) */
  regiao: Regiao
  /** etapa em que o ponto é marcado (agrupa no "Ver") */
  grupo: string
  livre?: Livre
  /** esquema que ilustra o ponto (rádio distal, perfil: gota de lágrima e bordas) */
  figura?: 'gota' | 'bordas'
}

export interface FonteTutorial {
  /** chave do "já vi" (`oq-tutorial-visto:<ferramenta>`) */
  ferramenta: string
  titulo: string
  imagens: { url: string; x: number; w: number; h: number }[]
  largura: number
  altura: number
  pontos: PontoTut[]
  /** todos os marcos do caso (os pontos do tutorial e os outros), para refazer as medidas na conferência */
  gabarito: Record<string, Vec>
  /** mm por pixel do caso; sem ela, as distâncias saem em % da imagem */
  mmPorPx?: number
  /** a escala do caso é de exemplo, não medida (os mm são aproximados) */
  escalaExemplo?: boolean
  /** as medidas da ferramenta com estes marcos (as mesmas funções da tela; nada recalculado aqui) */
  medidas?: (p: Record<string, Vec>) => Medida[]
  /** retas do gabarito desenhadas no "Ver" (pares de ids) */
  linhas?: [string, string][]
  credito?: string
  /** a imagem e os pontos foram espelhados na horizontal (guia com a radiografia do outro lado) */
  espelho?: boolean
  /** siglas e epônimos da ferramenta que viram termo tocável nas frases */
  termos?: string[]
}
