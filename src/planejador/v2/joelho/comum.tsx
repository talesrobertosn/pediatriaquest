import { esc, soma, sub, unit, type Vec } from '../../nucleo/geometria'
import type { MarcosMembro } from '../../nucleo/membro'
import type { Caso } from '../../modulos/casoPanoramica'
import { escalarPontos, type RxPropria } from '../arquivo'
import type { Ferramenta } from '../Tela'
import { Traco, type Regiao } from '../VisorSvg'
import { ITEM_MEDIR_TREINO } from '../motor/MedirTreino'

/** Cores das marcas sobre a radiografia, iguais em todos os módulos da v2. */
export const COR = { marco: '#f4cf7c', eixo: '#5fd0c0', carga: '#ffffff', articular: '#8fd3ff', corte: '#ff6b7d', molde: '#8fd3ff', calib: '#7fd3ff', traco: '#ff6b7d' }

export const CREDITO = 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 3.0'

export const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',').replace(/^-/, '−') : '—')
export const fs = (x: number, c: number) => (Number.isFinite(x) ? x.toFixed(c).replace('.', ',') : '—')

/** Explicações curtas dos termos (definições; nenhum alvo ou faixa novos). */
export const DICA_J = {
  hka: 'Ângulo quadril-joelho-tornozelo: 180° é o membro reto; menos é varo, mais é valgo.',
  mad: 'Distância do centro do joelho até a linha de carga (do quadril ao tornozelo).',
  wbl: 'Onde a linha de carga cruza o planalto: 0% na borda medial, 100% na lateral.',
  ldfa: 'Ângulo entre o eixo mecânico do fêmur e a linha dos côndilos, do lado lateral.',
  mpta: 'Ângulo entre o eixo mecânico da tíbia e a linha do planalto, do lado medial.',
  jlca: 'Ângulo entre a linha dos côndilos e a do planalto: abertura da articulação.',
  cpak: 'Classificação do fenótipo do joelho pela soma e diferença dos ângulos do fêmur e da tíbia.',
  dobradica: 'Ponto que não abre: a cortical oposta, onde a cunha gira.',
  alvo: 'Ponto do planalto por onde a nova linha de carga deve passar. É decisão do cirurgião.',
  cunha: 'Abertura na entrada da osteotomia, medida na radiografia.',
}

export const ferramentasMarcar: (Ferramenta | '|')[] = [
  { id: 'mover', rot: 'Arrastar', icone: 'mao' },
  '|',
  ITEM_MEDIR_TREINO,
]

export function focoJoelho(m: MarcosMembro): Regiao {
  const j = m.joelhoTibia ?? m.joelhoFemur
  const xs = [m.planaltoLateral.x, m.planaltoMedial.x, m.condiloLateral.x, m.condiloMedial.x]
  const larg = Math.max(1, Math.max(...xs) - Math.min(...xs))
  return { x: Math.min(...xs) - larg * 0.9, y: j.y - larg * 1.5, w: larg * 2.8, h: larg * 3 }
}

export function linhaLonga(p: Vec, q: Vec, ext: number, k: number, cor: string) {
  const d = unit(sub(q, p))
  return <Traco a={soma(p, esc(d, -ext))} b={soma(q, esc(d, ext))} k={k} cor={cor} larg={1.6} />
}

/**
 * A panorâmica de exemplo levada à radiografia do usuário: pontos proporcionais; sem a régua do exemplo, a escala
 * vem do DICOM ou fica estimada (os ângulos não dependem dela).
 */
export function casoProprio(c: Caso, rx: RxPropria): Caso {
  const sx = rx.w / c.largura, sy = rx.h / c.altura
  return { ...c, id: 'propria', nome: 'Sua radiografia', arquivo: rx.url, largura: rx.w, altura: rx.h, vista: `0 0 ${rx.w} ${rx.h}`, regua: undefined,
    mmPorPxPadrao: rx.mmPorPx ?? c.mmPorPxPadrao / Math.sqrt(sx * sy), lados: escalarPontos(c.lados, sx, sy), pos: undefined }
}

/** Enquadra o par ativo sem perder a referência articular ou cortar as extremidades do eixo. */
export function focoMedida(m: MarcosMembro, pontos: readonly Vec[]): Regiao {
  const r = focoJoelho(m)
  const margem = r.w / 4
  const x = Math.min(r.x, ...pontos.map(p => p.x - margem))
  const y = Math.min(r.y, ...pontos.map(p => p.y - margem))
  return { x, y, w: Math.max(r.x + r.w, ...pontos.map(p => p.x + margem)) - x,
    h: Math.max(r.y + r.h, ...pontos.map(p => p.y + margem)) - y }
}
