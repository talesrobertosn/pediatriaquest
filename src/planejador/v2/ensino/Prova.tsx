/**
 * Modo prova (ideia 8 da inspiração, rodada 2): nos casos com exemplo, os marcos e as medidas do exemplo somem, a
 * pessoa marca sozinha (um toque por marco, arrastar corrige) e depois vê o gabarito por cima. O gabarito é a
 * marcação do exemplo, não verdade absoluta. Nenhuma nota: só a distância de cada marco, a diferença de cada medida
 * e quantos marcos ficaram a menos de um limite que é critério do app, exposto na tela.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { vec, type Vec } from '../../nucleo/geometria'
import { useArraste } from '../../modulos/ui'
import { dentroDoLimite, type DifMedida, type DistMarco } from './porMarco'
import { SEM_REFERENCIA, textoReferencia } from '../laudo/referencias'
import { Icone } from '../icones'

export const COR_GABARITO = '#c98bff'
/** critério do app (não é régua clínica): distância abaixo da qual um marco conta como "perto do exemplo" */
export const LIMITE_PROVA_MM = 5
/** posição de um marco ainda não posto (fora da imagem: nunca desenhado, nunca uma pista) */
const FORA = vec(-1e5, -1e5)
export const posto = (p: Vec | undefined) => !!p && p.x > -1e4

const f1 = (x: number) => x.toFixed(1).replace('.', ',').replace(/^-/, '−')
const sinal = (x: number) => `${x > 0.05 ? '+' : ''}${f1(x)}`

export type FaseProva = 'fora' | 'marcando' | 'gabarito'

/** a cada fase nova da prova o painel volta ao começo: a frase do passo e o resultado ficam à vista */
export function painelAoTopo() {
  requestAnimationFrame(() => document.querySelector('.v-painel-rola')?.scrollTo({ top: 0 }))
}

/**
 * Pontos da prova com o mesmo arraste e o mesmo desfazer dos módulos (useArraste), separados dos pontos do exemplo:
 * desfazer na prova nunca volta um marco para a posição do exemplo. `base` dá os pontos que não entram na prova
 * (calibração, implante), copiados ao começar.
 */
export function useProva<T extends string>(base: Record<T, Vec>, chaves: readonly T[]) {
  const [fase, setFase] = useState<FaseProva>('fora')
  const neutro = useMemo(() => ({ ...base, ...Object.fromEntries(chaves.map((k) => [k, FORA])) }) as Record<T, Vec>, [base, chaves])
  const b = useArraste<T>(neutro)
  const faltam = chaves.filter((k) => !posto(b.p[k]))
  return {
    fase, ativa: fase !== 'fora', b, faltam,
    comecar: () => { b.restaurar(); setFase('marcando'); painelAoTopo() },
    sair: () => setFase('fora'),
    gabarito: () => { setFase('gabarito'); painelAoTopo() },
    /** um toque põe o próximo marco que falta (dentre `permitidas`, se dadas); devolve o marco posto */
    tocar: (p: Vec, permitidas?: readonly T[]): T | undefined => {
      if (fase !== 'marcando') return undefined
      const k = (permitidas ?? chaves).find((x) => chaves.includes(x) && !posto(b.p[x]))
      if (k) b.substituir({ ...b.p, [k]: p })
      return k
    },
  }
}

/** ponto do gabarito: losango lilás, ligado por um tracejado ao ponto da pessoa */
export function PontoGabarito({ g, sua, k }: { g: Vec; sua?: Vec; k: number }) {
  const r = 7 * k
  return <g style={{ pointerEvents: 'none' }}>
    {sua && posto(sua) && <line x1={sua.x} y1={sua.y} x2={g.x} y2={g.y} stroke={COR_GABARITO} strokeWidth={1.4 * k} strokeDasharray={`${4 * k} ${3 * k}`} />}
    <path d={`M${g.x} ${g.y - r}L${g.x + r} ${g.y}L${g.x} ${g.y + r}L${g.x - r} ${g.y}Z`} fill="rgba(201,139,255,.35)" stroke={COR_GABARITO} strokeWidth={2 * k} />
    <path d={`M${g.x} ${g.y - r}L${g.x + r} ${g.y}L${g.x} ${g.y + r}L${g.x - r} ${g.y}Z`} fill="none" stroke="#0b0c0d" strokeWidth={0.8 * k} opacity={0.7} />
  </g>
}

/** legenda sobre o visor enquanto o gabarito está à vista */
export function LegendaGabarito() {
  return <span className="v-gab-legenda"><i aria-hidden="true" />gabarito do exemplo</span>
}

/** botão de entrada, no passo Marcar dos casos com exemplo */
export function BotaoProva({ aoComecar }: { aoComecar: () => void }) {
  // o painel volta ao começo: a frase da prova fica à vista (no celular, com a folha recolhida)
  return <button type="button" className="v-btn borda largo v-btn-sub" onClick={() => { aoComecar(); painelAoTopo() }}><span><Icone nome="olho" tam={18} />Modo prova</span><small>Esconde as medidas: você marca sozinho e depois compara com o gabarito.</small></button>
}

/** linha curta do resumo (celular, folha recolhida) */
export function resumoProva(fase: FaseProva, faltam: number, total: number, distancias?: DistMarco[], limite = LIMITE_PROVA_MM): string {
  if (fase === 'gabarito' && distancias) return `Prova · ${dentroDoLimite(distancias, limite)} de ${distancias.length} a menos de ${limite} mm · critério do app · ${SEM_REFERENCIA}`
  return faltam ? `Modo prova · faltam ${faltam} de ${total}` : 'Modo prova · tudo marcado'
}

/** frase do passo na prova: uma só */
export function fraseProva(fase: FaseProva, proximo: string | undefined): string {
  if (fase === 'gabarito') return 'Lilás é o gabarito do exemplo. Compare.'
  return proximo ? `Toque onde fica: ${proximo}.` : 'Tudo marcado. Ajuste e veja o gabarito.'
}

/**
 * Resultado da prova no painel. `unidade` é a da distância (mm); `escalaExemplo` diz que os mm vêm da escala de
 * exemplo do caso, não medida. `extras` recebe linhas que não são distância de ponto (ex.: ângulo de um eixo).
 */
export function ResultadoProva({ chave = '', distancias, nomeDe, difs, escalaExemplo, extras, limite = LIMITE_PROVA_MM }: {
  chave?: string; distancias: DistMarco[]; nomeDe: (k: string) => string; difs: DifMedida[]; escalaExemplo: boolean; extras?: ReactNode; limite?: number
}) {
  const n = dentroDoLimite(distancias, limite)
  const un = (u: string) => (u === '°' || u === '%' ? u : u ? ` ${u}` : '')
  const item = (d: DistMarco) => <li key={d.marco}><b>{nomeDe(d.marco)}</b>: {Number.isFinite(d.dist) ? `${f1(d.dist)} mm · critério do app < ${limite} mm · ${SEM_REFERENCIA}` : 'não marcado'}</li>
  const longe = distancias.filter((d) => !(d.dist < limite)).sort((a, b) => (Number.isFinite(b.dist) ? b.dist : Infinity) - (Number.isFinite(a.dist) ? a.dist : Infinity))
  return <div className="v-prova">
    <p className="v-prova-total"><b>{n} de {distancias.length}</b> marcos a menos de {limite} mm<small>critério do app · {SEM_REFERENCIA}{escalaExemplo ? ' · mm na escala de exemplo, não medida' : ''}</small></p>
    {/* à vista só o que ficou longe (ou faltou), do mais longe ao mais perto; a lista inteira fica recolhida */}
    {longe.length > 0 && <ul className="v-pormarco">{longe.map(item)}</ul>}
    {extras && <ul className="v-pormarco">{extras}</ul>}
    <details className="v-mais"><summary>Todos os marcos ({distancias.length})</summary><div><ul className="v-pormarco">{distancias.map(item)}</ul></div></details>
    {difs.length > 0 && <>
      <h3>Medidas: sua − exemplo</h3>
      <ul className="v-pormarco">{difs.map((d) => <li key={d.rot}>
        <b>{d.rot}</b> · diferença {sinal(d.delta)}{un(d.un)} <small>({SEM_REFERENCIA})</small>
        <br />Você {f1(d.sua)}{un(d.un)} · exemplo {f1(d.gabarito)}{un(d.un)}
        <br /><small>{textoReferencia(chave, d.medida, escalaExemplo)}</small>
      </li>)}</ul>
    </>}
    <p className="v-nota">O gabarito é a marcação do exemplo, não verdade absoluta.</p>
  </div>
}
