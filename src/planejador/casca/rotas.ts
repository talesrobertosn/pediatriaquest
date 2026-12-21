import type { Aba } from '../modulos/Modulos'

/** Estágio de cada módulo, mostrado ao lado do nome. Só o que existe e funciona entra aqui. */
export type Estagio = 'pronto' | 'beta' | 'experimental'
export const NOME_ESTAGIO: Record<Estagio, string> = { pronto: 'Funcional', beta: 'Beta', experimental: 'Experimental' }

export interface Modulo {
  rota: string
  titulo: string
  regiao: 'Quadril' | 'Joelho' | 'Trauma' | 'Deformidade' | '3D' | 'Implantes' | 'Ensino'
  resumo: string
  estagio: Estagio
  captura: string
  /** aba da bancada de módulos (as rotas sem aba têm página própria) */
  aba?: Aba
  /** outras regiões em que o módulo também aparece na tela inicial */
  tambemEm?: Modulo['regiao'][]
}

export const MODULOS: Modulo[] = [
  { rota: 'quadril', titulo: 'Artroplastia total do quadril', regiao: 'Quadril', estagio: 'beta', captura: 'quadril.webp',
    resumo: 'Calibração, centro de rotação, offset, discrepância de membros, componentes acetabular e femoral, redução virtual e planos A, B e C.' },
  { rota: 'joelho', aba: 'pan', titulo: 'Eixo do membro, osteotomia e ATJ', regiao: 'Joelho', estagio: 'beta', captura: 'panoramica.webp',
    resumo: 'Panorâmica real: HKA, MAD, mLDFA, mMPTA, JLCA, CPAK; osteotomia de abertura com dobradiça arrastável; cortes da ATJ por filosofia.' },
  { rota: 'joelho-curto', aba: 'rx', titulo: 'Joelho em radiografia curta', regiao: 'Joelho', estagio: 'beta', captura: 'joelho-curto.webp',
    resumo: 'Ângulos locais do joelho. Sem quadril e tornozelo na imagem, HKA e mLDFA aparecem como estimativa, nunca como medida.' },
  { rota: 'joelho-perfil', aba: 'perfil', titulo: 'Joelho em perfil: altura patelar e slope', regiao: 'Joelho', estagio: 'beta', captura: 'joelho-perfil.webp',
    resumo: 'Radiografia real em perfil: Insall-Salvati, Caton-Deschamps, Blackburne-Peel e slope tibial posterior, com marcos arrastáveis. Índices são razões (sem calibração); faixas só com fonte citada.' },
  { rota: 'trauma', aba: 'fx', titulo: 'Redução de fratura no RX', regiao: 'Trauma', estagio: 'experimental', captura: 'fratura.webp',
    resumo: 'Radiografia real do planalto lateral com afundamento: escala pela largura do planalto, degrau articular, inclinação do fragmento, alargamento e comprimento dos parafusos de uma placa de suporte genérica.' },
  { rota: 'placa', aba: 'schatzker', titulo: 'Placa e parafusos', regiao: 'Trauma', estagio: 'beta', captura: 'placa.webp',
    resumo: 'Dois casos reais de fratura do planalto tibial lateral (Schatzker II com pós-operatório para comparar, e afundamento lateral): passo a passo com medidas, placa anatômica convencional x bloqueada, comprimento dos parafusos e lista de materiais.' },
  { rota: 'transtrocanterica', aba: 'tt', titulo: 'Fratura transtrocantérica', regiao: 'Trauma', tambemEm: ['Quadril'], estagio: 'experimental', captura: 'transtrocanterica.webp',
    resumo: 'Exemplo guiado em radiografia real da pelve (fratura à direita, fonte aberta): calibração pela esfera, cabeça, colo, diáfise, cortical medial e traço marcados à mão; ângulo colo-diáfise comparado ao outro lado. Sem classificação, alvo ou implante.' },
  { rota: 'tornozelo', aba: 'tz', titulo: 'Fratura do tornozelo', regiao: 'Trauma', estagio: 'experimental', captura: 'tornozelo.webp',
    resumo: 'Exemplo guiado em radiografia real de tornozelo direito (AP, fonte aberta): escala estimada, plafond, cúpula do tálus, espaço medial, espaço tibiofibular e traço da fíbula marcados à mão. Sem classificação, valor de referência ou implante.' },
  { rota: 'radio-distal', aba: 'rd', titulo: 'Fratura do rádio distal', regiao: 'Trauma', estagio: 'experimental', captura: 'radio-distal.webp',
    resumo: 'Exemplo guiado em radiografia real de punho esquerdo (PA e perfil, fonte aberta): escala estimada, eixo do rádio, estiloide, canto ulnar, cabeça da ulna e bordas volar e dorsal marcados à mão. Sem classificação, valor de referência ou implante.' },
  { rota: 'hto', aba: 'hto', titulo: 'Osteotomia tibial alta', regiao: 'Deformidade', estagio: 'beta', captura: 'hto.webp',
    resumo: 'Miniaci sobre a panorâmica real em carga: alvo na linha de carga, dobradiça arrastável, a tíbia distal gira de verdade e a cunha aberta aparece; ângulo e altura da cunha (estimada, sem marcador de escala).' },
  { rota: 'alinhamento', aba: 'atj', titulo: 'Filosofias de alinhamento da ATJ', regiao: 'Joelho', estagio: 'beta', captura: 'atj.webp',
    resumo: 'Mecânico, anatômico, cinemático e restrito sobre a panorâmica real: linhas de corte femoral e tibial e a espessura de cada ressecção.' },
  { rota: 'hexapode', aba: 'hex', titulo: 'Fixador hexápode', regiao: 'Deformidade', estagio: 'experimental', captura: 'hexapode.webp',
    resumo: 'Deformidade em seis graus de liberdade, comprimento das seis hastes e progressão. Não gera prescrição.' },
  { rota: 'atlas-3d', aba: '3d', titulo: 'Ossos 3D', regiao: '3D', estagio: 'experimental', captura: 'ossos-3d.webp',
    resumo: 'Malhas do atlas: cortes da ATJ com volume ressecado e redução de Schatzker por marcos e ICP. Fratura sintética, rotulada.' },
  { rota: 'implantes', titulo: 'Estúdio de implantes', regiao: 'Implantes', estagio: 'experimental', captura: 'estudio.webp',
    resumo: 'Lê as tabelas de um catálogo em PDF no próprio aparelho e monta o modelo do componente, com conferência de coerência.' },
  { rota: 'aprender', titulo: 'Aprender a planejar a ATQ', regiao: 'Ensino', estagio: 'pronto', captura: 'aprender.webp',
    resumo: 'Doze lições curtas com a conta feita, as armadilhas e um exercício com correção na hora.' },
]

export const moduloDaRota = (rota: string) => MODULOS.find((m) => m.rota === rota)
export const moduloDaAba = (aba: Aba) => MODULOS.find((m) => m.aba === aba)

/**
 * Trilha do R1: a ordem sugerida para percorrer o planejador, do mais básico ao mais específico.
 * Liga os módulos uns aos outros (início, Ajuda e fim do passo a passo da ATQ).
 */
export const TRILHA: { rota: string; aprende: string }[] = [
  { rota: 'aprender', aprende: 'as contas da ATQ, uma por vez, com exercício' },
  { rota: 'quadril', aprende: 'calibrar, marcar, pôr cúpula e haste e comparar planos' },
  { rota: 'joelho', aprende: 'o eixo do membro na panorâmica e os cortes da ATJ' },
  { rota: 'alinhamento', aprende: 'como cada filosofia muda os cortes da ATJ' },
  { rota: 'hto', aprende: 'a osteotomia tibial alta pela linha de carga' },
  { rota: 'joelho-perfil', aprende: 'altura patelar e inclinação da tíbia no perfil' },
  { rota: 'trauma', aprende: 'medir o degrau e o alargamento do planalto e o comprimento dos parafusos' },
  { rota: 'placa', aprende: 'placa, parafusos e lista de materiais' },
  { rota: 'transtrocanterica', aprende: 'a calibrar e marcar uma fratura do fêmur proximal, comparando com o outro lado' },
  { rota: 'tornozelo', aprende: 'a calibrar e marcar a AP do tornozelo: plafond, tálus e espaços' },
  { rota: 'radio-distal', aprende: 'a marcar o rádio distal na PA e no perfil, sempre contra o eixo do rádio' },
]
const CHAVE_TRILHA = 'oq-sp-trilha-vistos'
export const lerVistos = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CHAVE_TRILHA) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] } }
export const marcarVisto = (rota: string) => {
  if (!TRILHA.some((t) => t.rota === rota)) return
  try { const v = lerVistos(); if (!v.includes(rota)) localStorage.setItem(CHAVE_TRILHA, JSON.stringify([...v, rota])) } catch { /* sem armazenamento */ }
}
export const proximoNaTrilha = (rota: string) => {
  const i = TRILHA.findIndex((t) => t.rota === rota)
  const t = i >= 0 && i < TRILHA.length - 1 ? TRILHA[i + 1] : i < 0 ? TRILHA[1] : undefined
  const m = t && moduloDaRota(t.rota)
  return t && m ? { rota: t.rota, titulo: m.titulo, posicao: TRILHA.indexOf(t) + 1 } : undefined
}
