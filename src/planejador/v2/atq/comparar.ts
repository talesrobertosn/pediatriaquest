/**
 * Conferir da ATQ: as comparações que ocupam o visor (cortina A × B e o pós-operatório real) e o quadro
 * "planejado × realizado". Só lógica pura: a tela (Atq.tsx) desenha; os números vêm de `avaliar()` do núcleo.
 */
import type { Avaliacao, Plano } from '../../nucleo/plano'
import { escalaMedida } from './calibrarAtq'
export { escalaDeExemplo } from './calibrarAtq'

/** O pós real no visor: só o plano, a cortina plano × pós, o pós sozinho ou os dois lado a lado (mesma escala em mm). */
export type ModoPos = 'nao' | 'cortina' | 'pos' | 'lado'
export interface EstadoComparar { cortinaAB: boolean; posModo: ModoPos }

/** Liga ou desliga a cortina A × B; ligar desliga o pós real (os dois modos se excluem). */
export function alternarAB(e: EstadoComparar): EstadoComparar {
  return e.cortinaAB ? { ...e, cortinaAB: false } : { cortinaAB: true, posModo: 'nao' }
}
/** Escolhe o modo do pós real; qualquer modo que mostre o pós desliga a cortina A × B. */
export function escolherPos(e: EstadoComparar, m: ModoPos): EstadoComparar {
  return { cortinaAB: m === 'nao' ? e.cortinaAB : false, posModo: m }
}
/** Qual cortina aparece (no máximo uma): a do pós, a dos planos A × B ou nenhuma. */
export function cortinaAtiva(e: EstadoComparar, temPos: boolean, temParAB: boolean): 'pos' | 'ab' | null {
  if (temPos && e.posModo === 'cortina') return 'pos'
  if (e.cortinaAB && temParAB && (!temPos || e.posModo === 'nao')) return 'ab'
  return null
}

export interface LinhaComparacao { rot: string; plano: string; pos: string; nota?: string; incomparavel?: boolean; fonte: [autor: string, pmid: number] }
const num = (x: number | undefined, d = 1, sinal = false) => x === undefined || !Number.isFinite(x) ? '—'
  : `${sinal && x >= 0.05 ? '+' : ''}${(Math.abs(x) < 0.05 ? 0 : x).toFixed(d).replace('.', ',').replace('-', '−')}`

const mm = (v: number | undefined, sinal = false) => Number.isFinite(v) ? `${num(v, 1, sinal)} mm` : '—'
const referencia = (a: Avaliacao) => a.discrepanciaReferencia === 'trocanter-menor' ? 'trocânter menor'
  : a.discrepanciaReferencia === 'centro-cabeca' ? 'centro da cabeça' : 'sem referência'
const mesmaLagrima = (p: Plano, q: Plano) => {
  const k = p.lado === 'D' ? 'lagrimaMedialD' : 'lagrimaMedialE'
  return !!p.marcos[k] === !!q.marcos[k]
}

/** Evita comparar pixels com milímetros e a prótese de um lado com o outro quadril. */
export function bloqueioComparacao(plano: Plano, pos: Plano) {
  if (plano.lado !== pos.lado) return 'Confira o lado operado. O plano e o pós indicam lados diferentes.'
  if (plano.catalogoAtq || pos.catalogoAtq) return 'O catálogo não fornece todas as cotas para comparar a reconstrução com o pós.'
  if (!escalaMedida(plano.calibracao) || !escalaMedida(pos.calibracao)) {
    return 'Confira a calibração de cada radiografia antes de comparar o plano com o pós.'
  }
}

export function compararPlanoPos(plano: Plano, av: Avaliacao, pos: Plano, avPos: Avaliacao, usado?: { cupula: string; haste: string }, notas?: { anteversao: string; cabeca: string }): LinhaComparacao[] {
  if (bloqueioComparacao(plano, pos) || !av.calibrada || !avPos.calibrada) return []
  const lo = plano.lado, lc = lo === 'D' ? 'E' : 'D'
  const op = avPos.pre[lo], ct = avPos.pre[lc], ref = av.pre[lc]
  const controle = (a?: number, b?: number) => !Number.isFinite(a) || !Number.isFinite(b) ? 'Sem par contralateral.' : `lado ${lc === 'E' ? 'esquerdo' : 'direito'} no pré e no pós · ${mm(a)} e ${mm(b)}`
  const notaLagrima = mesmaLagrima(plano, pos) ? '' : 'Referências da lágrima diferentes. Não compare diretamente. '
  return [
    { fonte: ['Holzer, tab. 2', 30523444], rot: 'Cúpula', plano: plano.cupula ? `${plano.cupula.tamanho} (molde)` : '—', pos: usado?.cupula ?? pos.cupula?.tamanho ?? '—', nota: 'Compare o diâmetro externo. Fresagem não confirma o diâmetro implantado.' },
    { fonte: ['Abdel, fig. 1', 26150264], rot: 'Inclinação da cúpula', plano: plano.cupula ? `${num(plano.cupula.inclinacao, 1)}°` : '—', pos: pos.cupula ? `${num(pos.cupula.inclinacao, 1)}°` : '—', nota: 'face da abertura em relação à linha das lágrimas' },
    { fonte: ['Abdel, fig. 1', 26150264], rot: 'Anteversão', incomparavel: true, plano: 'Não medida na AP', pos: notas?.anteversao ?? '—', nota: 'A elipse estima a magnitude. A AP não distingue anteversão de retroversão.' },
    { fonte: ['Holzer, tab. 2', 30523444], rot: 'Haste', incomparavel: true, plano: plano.haste ? `genérica tam. ${plano.haste.tamanho}` : '—', pos: usado?.haste ?? '—', nota: 'A numeração de linhas diferentes não é comparável.' },
    { fonte: ['Archibeck, fig. 1', 26797909], rot: 'Cabeça', plano: plano.haste ? `${plano.haste.cabecaMm} mm` : '—', pos: notas?.cabeca ?? (op.raioMm ? `≈ ${num(op.raioMm * 2, 0)} mm` : '—') },
    { fonte: ['Pierchon, p. 281–284', 8159842], rot: 'Centro acima das lágrimas', plano: mm(av.cupula?.alturaCentroMm), pos: mm(op.alturaCentroMm), nota: controle(ref.alturaCentroMm, ct.alturaCentroMm) },
    { fonte: ['Mahmood, fig. 1', 26471772], rot: 'Centro até a lágrima', incomparavel: !!notaLagrima, plano: mm(av.cupula?.distanciaLagrimaMm), pos: mm(op.offsetAcetabularMm), nota: notaLagrima + controle(ref.offsetAcetabularMm, ct.offsetAcetabularMm) },
    { fonte: ['Liechti, tab. I', 36222112], rot: 'Offset femoral', plano: mm(av.reducao?.offsetFemoralMm), pos: mm(op.offsetFemoralMm), nota: controle(ref.offsetFemoralMm, ct.offsetFemoralMm) },
    { fonte: ['Mahmood, fig. 1', 26471772], rot: 'Offset global', incomparavel: !!notaLagrima, plano: mm(av.reducao?.offsetGlobalMm), pos: mm(op.offsetGlobalMm), nota: notaLagrima + controle(ref.offsetGlobalMm, ct.offsetGlobalMm) },
    { fonte: ['Meermans, tab. 2', 20878559], rot: 'Discrepância', incomparavel: !av.discrepanciaReferencia || av.discrepanciaReferencia !== avPos.discrepanciaReferencia, plano: mm(av.reducao?.discrepanciaResidualMm, true), pos: mm(avPos.discrepanciaPreMm, true), nota: `Antes da cirurgia, ${mm(av.discrepanciaPreMm, true)}. Negativo indica operado mais curto. Pré por ${referencia(av)}, pós por ${referencia(avPos)}.` },
    { fonte: ['Schneider, p. 636–641', 29716401], rot: 'Corte até o trocânter menor', plano: mm(av.haste?.distanciaCorteTrocanterMm, true), pos: '—', nota: 'Pelo eixo femoral, positivo proximal. Sem medida do corte real.' },
  ]
}

/** Diferenças observadas, sem transformar limiares do modelo em tolerâncias clínicas. */
export function sinteseComparacao(av: Avaliacao, avPos: Avaliacao, plano: Plano, pos: Plano): { bate: string[]; difere: string[] } {
  const bate: string[] = [], difere: string[] = []
  if (bloqueioComparacao(plano, pos) || !av.calibrada || !avPos.calibrada) return { bate, difere }
  const op = avPos.pre[plano.lado]
  if (plano.cupula && pos.cupula && plano.cupula.tamanho === pos.cupula.tamanho && /^\d+([.,]\d+)? mm$/.test(pos.cupula.tamanho))
    bate.push(`diâmetro da cúpula (${plano.cupula.tamanho})`)
  const cmp = (nome: string, a?: number, b?: number, unidade = 'mm') => {
    if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b)) return
    const d = num(Number(b.toFixed(1)) - Number(a.toFixed(1)), 1, true)
    if (d === '0,0') bate.push(nome)
    else difere.push(`${nome} ${d} ${unidade}`)
  }
  if (av.discrepanciaReferencia && av.discrepanciaReferencia === avPos.discrepanciaReferencia)
    cmp('discrepância de comprimento', av.reducao?.discrepanciaResidualMm, avPos.discrepanciaPreMm)
  cmp('altura do centro', av.cupula?.alturaCentroMm, op.alturaCentroMm)
  if (mesmaLagrima(plano, pos)) {
    cmp('distância do centro à lágrima', av.cupula?.distanciaLagrimaMm, op.offsetAcetabularMm)
    cmp('offset global', av.reducao?.offsetGlobalMm, op.offsetGlobalMm)
  }
  cmp('offset femoral', av.reducao?.offsetFemoralMm, op.offsetFemoralMm)
  cmp('inclinação da cúpula', plano.cupula?.inclinacao, pos.cupula?.inclinacao, '°')
  return { bate, difere }
}
