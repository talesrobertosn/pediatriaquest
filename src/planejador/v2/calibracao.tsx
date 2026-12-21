/**
 * Ideia 9 da inspiração (rodada 2): a calibração mostra o erro provável e avisa quando falta margem na imagem.
 * O erro vem do PRÓPRIO núcleo (`incertezaRelativa` de nucleo/calibracao.ts: meio pixel em cada ponta na distância
 * conhecida; resíduo do ajuste + meio pixel na esfera). Nada de fórmula nova: só mostrar o que o núcleo já calcula.
 * A margem é uma regra de desenho do modelo educacional, sem fonte: um marco perto demais da borda pode estar cortado.
 */
import { calibrarPorDistancia } from '../nucleo/calibracao'
import type { Vec } from '../nucleo/geometria'
import type { Medida } from './Tela'

const pct = (x: number) => (x * 100).toFixed(x < 0.001 ? 2 : 1).replace('.', ',')
const mm1 = (x: number) => x.toFixed(x < 0.1 ? 2 : 1).replace('.', ',')

/** incerteza relativa da calibração por duas pontas, como o núcleo a calcula (NaN se a distância não vale) */
export function incertezaDuasPontas(a: Vec, b: Vec, mmReal: number): number {
  try { return calibrarPorDistancia(a, b, mmReal).origem.incertezaRelativa as number } catch { return NaN }
}

/** cartão "Erro provável" (± % da escala e o que isso dá em 100 mm) */
export function cartaoErro(incerteza: number, como = 'meio pixel em cada ponta'): Medida {
  if (!Number.isFinite(incerteza)) return { rot: 'Erro provável', val: '—', nota: 'sem calibração medida' }
  return { rot: 'Erro provável', val: `±${pct(incerteza)}`, un: '%', nota: `em 100 mm: ±${mm1(100 * incerteza)} mm · ${como}` }
}

/** aviso quando a incerteza passa de 2% (o mesmo limite que o núcleo usa para "baixa" confiança na esfera) */
export function avisoErro(incerteza: number): string | null {
  return Number.isFinite(incerteza) && incerteza >= 0.025
    ? `Erro provável de ±${pct(incerteza)}%: o objeto de referência ocupa poucos pixels. Use um maior (ou a régua inteira).` : null
}

export interface MarcoMargem { nome: string; p: Vec; /** quanto de osso costuma existir além do marco (mm), p. ex. o raio da cabeça */ alemMm: number }
/**
 * Falta de margem: algum marco está mais perto da borda da imagem do que o osso que existe além dele (ex.: centro do
 * quadril a 12 mm da borda com cabeça de ~25 mm de raio ⇒ cabeça cortada). Regra do modelo educacional, sem fonte.
 */
export function avisoMargem(marcos: MarcoMargem[], largura: number, altura: number, mmPx: number): string | null {
  const curtos = marcos.map((m) => {
    const lados: [string, number][] = [['de cima', m.p.y], ['de baixo', altura - m.p.y], ['da esquerda', m.p.x], ['da direita', largura - m.p.x]]
    const [lado, px] = lados.reduce((a, b) => (b[1] < a[1] ? b : a))
    return { ...m, lado, mm: px * mmPx }
  }).filter((m) => m.mm < m.alemMm)
  if (!curtos.length) return null
  return `Falta margem: ${curtos.map((m) => `${m.nome} a ${Math.max(0, Math.round(m.mm))} mm da borda ${m.lado}`).join('; ')}. Se a imagem cortou o osso, o marco e as medidas que dependem dele saem erradas.`
}
