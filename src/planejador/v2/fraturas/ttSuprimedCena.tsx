/**
 * Cena do pós-operatório real do caso do autor (transtrocantérica esquerda, haste 11 × 170): a radiografia e o que foi
 * medido nela, desenhado por cima. Só leitura: nada aqui se arrasta. As contas estão em ttSuprimed.ts.
 */
import { esc, soma, sub, vec, type Vec } from '../../nucleo/geometria'
import { ativo } from '../../ativos'
import { Etiqueta, Molde, MOLDE, Traco, caminhoCirculo } from '../VisorSvg'
import { POS_MARCOS, TTS_POS, medirPos, type MedidasPos } from './ttSuprimed'

export const URL_POS_AP = ativo('casos/transtroc-esquerda-autor-pos.webp')
export const URL_POS_QD = ativo('casos/transtroc-esquerda-autor-pos-quadril.webp')
export const URL_PRE_AP = ativo('casos/transtroc-esquerda-autor-pre.webp')
export const URL_PRE_QD = ativo('casos/transtroc-esquerda-autor-pre-quadril.webp')

const f1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '—')
const COR = { haste: '#ffb347', parafuso: '#5fd4ff', sao: '#b9c3c8', tad: '#ff5a5a', cabeca: '#7ee787' }
const centro = (a: Vec, b: Vec) => vec((a.x + b.x) / 2, (a.y + b.y) / 2)

/** O AP do pós (e o do quadril, ao lado) com as medidas. `soAp`: sem a imagem do quadril (lado a lado). */
export function CenaPosTT({ k, med = medirPos(), soAp, rotulos = true }: { k: number; med?: MedidasPos; soAp?: boolean; rotulos?: boolean }) {
  const m = POS_MARCOS
  const cOp = centro(m.cabecaOpA, m.cabecaOpB), rOp = Math.hypot(m.cabecaOpB.x - m.cabecaOpA.x, m.cabecaOpB.y - m.cabecaOpA.y) / 2
  const cSao = centro(m.cabecaSaoA, m.cabecaSaoB), rSao = Math.hypot(m.cabecaSaoB.x - m.cabecaSaoA.x, m.cabecaSaoB.y - m.cabecaSaoA.y) / 2
  // eixo do parafuso prolongado até o contorno (e para o lado lateral, até a haste)
  const hasteBaixo = vec(m.diafOpA.x, m.diafOpA.y)
  const hasteCima = soma(hasteBaixo, esc(sub(m.diafOpA, m.diafOpB), 8))
  const neckSao = centro(m.coloSaoA, m.coloSaoB)
  const eixoSaoBaixo = m.diafSaoB, eixoSaoCima = soma(m.diafSaoA, esc(sub(m.diafSaoA, m.diafSaoB), 1.2))
  return <>
    <image href={URL_POS_AP} x={0} y={0} width={TTS_POS.ap.w} height={TTS_POS.ap.h} />
    {!soAp && <image href={URL_POS_QD} x={TTS_POS.qd.x} y={0} width={TTS_POS.qd.w} height={TTS_POS.qd.h} />}
    <g style={{ pointerEvents: 'none' }}>
      {/* cabeças: a operada (verde) e a sã (cinza tracejado), o círculo ajustado */}
      <Molde d={caminhoCirculo(cOp, rOp)} k={k} cor={COR.cabeca} larg={1.3} veu={0} tracejado />
      <Molde d={caminhoCirculo(cSao, rSao)} k={k} cor={COR.sao} larg={1.3} veu={0} tracejado />
      {/* parafuso cefálico: eixo, ponta, contorno e distância no eixo (AP) */}
      <Traco a={m.parafusoFim} b={med.contorno} k={k} cor={COR.parafuso} larg={1.2} tracejado />
      <Traco a={m.parafusoPonta} b={med.contorno} k={k} cor={COR.tad} larg={2.4} />
      <circle cx={m.parafusoPonta.x} cy={m.parafusoPonta.y} r={3.4 * k} fill={COR.tad} stroke="#0b0c0d" strokeWidth={1 * k} />
      <circle cx={med.contorno.x} cy={med.contorno.y} r={3.4 * k} fill="#fff" stroke="#0b0c0d" strokeWidth={1 * k} />
      {/* eixo da haste distal para medir o ângulo do implante */}
      <Traco a={hasteCima} b={m.diafOpB} k={k} cor={COR.haste} larg={1.1} tracejado />
      {/* lado são: eixo do colo (centro da cabeça ao meio do colo) e da diáfise */}
      <Traco a={cSao} b={neckSao} k={k} cor={COR.sao} larg={1.4} />
      <Traco a={eixoSaoCima} b={eixoSaoBaixo} k={k} cor={COR.sao} larg={1.4} />
      {rotulos && <>
        <Etiqueta referencia="sem" p={vec(med.contorno.x - 8 * k, med.contorno.y - 12 * k)} k={k} cor={COR.tad} fim>ponta ao contorno {f1(med.distanciaContornoMm)} mm (AP)</Etiqueta>
        <Etiqueta referencia={['transtrocanterica', '2.9-comprimento-parafuso']} p={vec(m.parafusoFim.x - 24 * k, m.parafusoFim.y + 52 * k)} k={k} cor={COR.parafuso} fim>parafuso 85 mm (projeção {f1(med.parafusoProjetadoMm)})</Etiqueta>
        <Etiqueta referencia="sem" p={vec(m.parafusoFim.x - 24 * k, m.parafusoFim.y + 114 * k)} k={k} fim>parafuso × haste {f1(med.anguloParafusoHasteGraus)}°</Etiqueta>
        <Etiqueta referencia="sem" p={vec(m.hastePonta.x - 24 * k, m.hastePonta.y - 22 * k)} k={k} cor={COR.haste} fim>haste 11 × 170 mm</Etiqueta>
        <Etiqueta referencia={null} p={vec(cOp.x - rOp - 6 * k, cOp.y + rOp + 16 * k)} k={k} cor={COR.cabeca} fim>cabeça operada</Etiqueta>
        <Etiqueta referencia={['transtrocanterica', '2.4-ccd']} p={vec(cSao.x - rSao, cSao.y + rSao + 16 * k)} k={k} cor={COR.sao}>cabeça sã · colo-diáfise {f1(med.ccdContraGraus)}°</Etiqueta>
      </>}
      <Etiqueta referencia={null} p={vec(TTS_POS.ap.w - 12 * k, TTS_POS.ap.h - 14 * k)} k={k} fim>AP da bacia · pós-operatório</Etiqueta>
    </g>
  </>
}

export const CORES_TTS = { ...COR, molde: MOLDE }
