/**
 * "Subir o outro lado" (Tales, 15/12/2026): o osso são numa SEGUNDA radiografia, com calibração própria. A pessoa
 * calibra (régua ou esfera), marca entrada, alvo e as duas bordas do istmo; os milímetros voltam ao plano pelo
 * `aoUsar`. Genérico (fêmur, tíbia, úmero, antebraço): só muda a lista de pontos. O espelho é só de exibição, para a
 * imagem ficar do lado do fraturado; nada muda nas medidas. A imagem fica só neste aparelho (não é guardada).
 */
import './outroLado.css'
import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react'
import { simularParafuso, type ReguaFuro, type TabelaParafusos } from '../../nucleo/reguaParafusos'
import { DesenhoRegua, PainelRegua } from './ReguaParafusos'
import { compararPlacas, type Candidata } from '../../nucleo/compararPlacas'
import { SEM_REFERENCIA } from '../laudo/referencias'
import { dist, type Vec } from '../../nucleo/geometria'
import { medirLadoSao, medirLargurasSao, type MedidasLadoSao } from '../../nucleo/contralateral'
import { AVISO_ANONIMIZAR, lerRadiografia, type RxPropria } from '../arquivo'

/** As faixas de validação de entrada da segunda imagem não são referências clínicas. */
export function CartaoLadoSao({ nome, valor, larguras, destaque }: {
  nome: string; valor: string; larguras?: number[]; destaque?: boolean
}) {
  return <div className={destaque ? 'v-med destaque' : 'v-med'}>
    <div className="v-med-rot">{nome}</div>
    <div className="v-med-val">{valor}<span className="v-med-un"> mm</span></div>
    {larguras && <div className="v-med-nota">Largura {larguras.map(w => w.toFixed(1).replace('.', ',')).join(' · ')} mm + 2 mm, com arredondamento para cima no catálogo. Regra do modelo, sem fonte · conferir.</div>}
    <div className="v-med-nota">{SEM_REFERENCIA}</div>
  </div>
}

type Ch = 'artA' | 'artB' | `n${number}A` | `n${number}B` | 'calA' | 'calB' | 'entrada' | 'alvo' | 'istmoA' | 'istmoB' | 'furo1A' | 'furo1B' | 'furo2A' | 'furo2B'
const BASE: { id: Ch; rot: string; cor: string }[] = [
  { id: 'calA', rot: 'Régua ou esfera: primeiro extremo', cor: '#f4cf7c' },
  { id: 'calB', rot: 'Régua ou esfera: segundo extremo', cor: '#f4cf7c' },
  { id: 'entrada', rot: 'Ponto de entrada da haste', cor: '#5fd4ff' },
  { id: 'alvo', rot: 'Alvo da ponta', cor: '#5fd4ff' },
  { id: 'istmoA', rot: 'Istmo: borda interna 1 da cortical', cor: '#7ee2a8' },
  { id: 'istmoB', rot: 'Istmo: borda interna 2 da cortical', cor: '#7ee2a8' },
]
const PLACA: typeof BASE = [...BASE.slice(0, 2),
  { id: 'entrada', rot: 'Extremidade inicial da placa', cor: '#5fd4ff' },
  { id: 'alvo', rot: 'Limite ósseo disponível para a outra extremidade', cor: '#5fd4ff' },
  { id: 'istmoA', rot: 'Traço da fratura ou sua projeção no lado são', cor: '#ffb347' },
  { id: 'istmoB', rot: 'Cobertura mínima desejada, depois do traço', cor: '#7ee2a8' },
]
export type Comparacao = NonNullable<ReturnType<typeof compararPlacas>>
const ARTICULACAO: typeof BASE = [
  { id: 'artA', rot: 'Superfície articular visível, início do trecho reto', cor: '#ff81ba' },
  { id: 'artB', rot: 'Fim do mesmo trecho da superfície articular', cor: '#ff81ba' },
]
interface Regua { ids: number[]; tabela: TabelaParafusos; usar: (medicoes: ReguaFuro[]) => void }
const FUROS: { id: Ch; rot: string; cor: string }[] = [
  { id: 'furo1A', rot: 'Furo 1 (junto à entrada): cortical externa 1', cor: '#ffb347' },
  { id: 'furo1B', rot: 'Furo 1 (junto à entrada): cortical externa 2', cor: '#ffb347' },
  { id: 'furo2A', rot: 'Furo 2 (junto à ponta): cortical externa 1', cor: '#ffb347' },
  { id: 'furo2B', rot: 'Furo 2 (junto à ponta): cortical externa 2', cor: '#ffb347' },
]

/** Resultado do modo placa: a largura do osso são em cada furo e o parafuso bicortical de cada um. */
export interface LargurasSao { largurasMm: number[]; parafusosMm: number[]; mmPorPx: number }

/** `niveis` (modo placa, úmero e antebraço): quantos furos medir; sem ele, o modo haste (entrada, alvo, istmo, furos opcionais). */
export function OutroLado({ nomeOsso, aoUsar, aoFechar, niveis, aoUsarLarguras, comparar, regua, reduzido = false }: { nomeOsso: string; aoUsar: (m: MedidasLadoSao) => void; aoFechar: () => void; niveis?: number; regua?: Regua; comparar?: { lista: Candidata[]; usar: (r: Comparacao) => void }; reduzido?: boolean; aoUsarLarguras?: (m: LargurasSao) => void }) {
  const [rx, setRx] = useState<RxPropria | null>(null)
  const [erroImg, setErroImg] = useState('')
  const [pts, setPts] = useState<Partial<Record<Ch, Vec>>>({})
  const [calMm, setCalMm] = useState('')
  const [espelho, setEspelho] = useState(!reduzido)
  const [arrasta, setArrasta] = useState<Ch | null>(null)
  const [comFuros, setComFuros] = useState(false)
  const [avaliarArt, setAvaliarArt] = useState(false)
  const [escolhas, escolher] = useState<Record<number, number | undefined>>({})
  const idsFuros = regua?.ids
  const NIVEIS = (n: number): { id: Ch; rot: string; cor: string }[] => Array.from({ length: n }, (_, i) => [
    { id: `n${i}A` as Ch, rot: `Furo ${idsFuros?.[i] ?? i + 1}: cortical externa de entrada`, cor: '#ffb347' }, { id: `n${i}B` as Ch, rot: `Furo ${idsFuros?.[i] ?? i + 1}: cortical externa oposta`, cor: '#ffb347' }]).flat()
  const ORDEM = comparar ? PLACA : niveis ? [BASE[0], BASE[1], ...NIVEIS(niveis), ...(avaliarArt ? ARTICULACAO : [])] : comFuros ? [...BASE, ...FUROS] : BASE
  const svg = useRef<SVGSVGElement>(null)
  // Esc fecha (a tela cobre o app inteiro)
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar() }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [aoFechar])
  const proximo = ORDEM.find((o) => !pts[o.id])
  const calN = parseFloat(calMm.replace(',', '.'))
  const todos = ORDEM.every((o) => pts[o.id])
  const rl = niveis && todos ? medirLargurasSao({ calA: pts.calA!, calB: pts.calB!, calMm: calN, niveis: Array.from({ length: niveis }, (_, i) => [pts[`n${i}A` as Ch]!, pts[`n${i}B` as Ch]!] as [Vec, Vec]) }) : null
  const intervalo = comparar && todos ? compararPlacas({ calA: pts.calA!, calB: pts.calB!, calMm: calN,
    inicio: pts.entrada!, limite: pts.alvo!, traco: pts.istmoA!, minimo: pts.istmoB! }, comparar.lista) : null
  const r = !comparar && !niveis && todos ? medirLadoSao({ ...(pts as Record<Ch, Vec>), calMm: calN }) : null
  const erro = (r && 'erro' in r ? r.erro : '') || (rl && 'erro' in rl ? rl.erro : '')
  const ok = r && !('erro' in r) ? r : null
  const okL = rl && !('erro' in rl) ? rl : null

  const artic: [Vec, Vec] | undefined = avaliarArt && pts.artA && pts.artB ? [pts.artA, pts.artB] : undefined
  const segmentoInvalido = artic && dist(...artic) === 0
  const medicoes = regua?.ids.flatMap((id, i) => {
    const entrada = pts[`n${i}A`], oposta = pts[`n${i}B`]
    if (!entrada || !oposta || !pts.calA || !pts.calB) return []
    const r = simularParafuso({ id, entrada, oposta, calA: pts.calA, calB: pts.calB, calMm: calN,
      tabela: regua.tabela, escolha: escolhas[id], articulacao: artic })
    return r ? [r] : []
  }) ?? []
  const local = (e: RPE<SVGSVGElement>): Vec | null => {
    const el = svg.current, m = el?.getScreenCTM()
    if (!el || !m || !rx) return null
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: Math.min(rx.w, Math.max(0, q.x)), y: Math.min(rx.h, Math.max(0, q.y)) }
  }
  const aoClicar = (e: RPE<SVGSVGElement>) => { if (!proximo || arrasta) return; const q = local(e); if (q) setPts((p) => ({ ...p, [proximo.id]: q })) }
  const abrir = async (f?: File) => {
    if (!f) return
    setErroImg('')
    try { setRx(await lerRadiografia(f)); setPts({}) } catch (e) { setErroImg(e instanceof Error ? e.message : 'Não consegui abrir esta imagem.') }
  }
  const k = rx ? Math.max(rx.w, rx.h) / 900 : 1
  const desfazer = () => { escolher({}); const ult = [...ORDEM].reverse().find((o) => pts[o.id]); if (ult) setPts((p) => { const n = { ...p }; delete n[ult.id]; return n }) }

  return (
    <div role="dialog" aria-modal="true" aria-label={reduzido ? 'Imagem após redução' : 'Subir o outro lado'} style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#0e1315', overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: 12, gap: 8, color: '#e8ecea' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <b style={{ fontSize: 16 }}>{reduzido ? 'Lado fraturado reduzido · menos confiável' : 'Outro lado · ' + nomeOsso}</b>
        <span style={{ flex: 1 }} />
        <button type="button" className="v-painel-acao" onClick={aoFechar}>Fechar</button>
      </div>
      {!rx ? (
        <div style={{ display: 'grid', gap: 10, maxWidth: 560 }}>
          {reduzido ? <p>Use apenas uma radiografia após redução, com régua ou esfera no plano do osso.</p> : <p>Suba a radiografia do OUTRO lado, com o osso inteiro, na mesma incidência e com a mesma ampliação. Ela tem calibração própria (régua ou esfera na imagem).</p>}
          <p className="v-nota">{AVISO_ANONIMIZAR}</p>
          <input type="file" accept="image/*,.png,.jpg,.jpeg,.webp" aria-label={reduzido ? 'Escolher a imagem após redução' : 'Escolher a radiografia do outro lado'} onChange={(e) => void abrir(e.target.files?.[0])} />
          {erroImg && <p className="v-aviso" role="alert">{erroImg}</p>}
        </div>
      ) : (
        <div className="v-outro-corpo">
          <svg ref={svg} viewBox={`0 0 ${rx.w} ${rx.h}`} style={{ background: '#000', touchAction: 'none', cursor: proximo ? 'crosshair' : 'default' }}
            onPointerDown={aoClicar} onPointerMove={(e) => { if (arrasta) { const q = local(e); if (q) {
              setPts(p => ({ ...p, [arrasta]: q }))
              if (arrasta === 'calA' || arrasta === 'calB') escolher({})
            } } }} onPointerUp={() => setArrasta(null)} onPointerLeave={() => setArrasta(null)} onPointerCancel={() => setArrasta(null)}>
            <g transform={espelho ? `translate(${rx.w},0) scale(-1,1)` : undefined}><image href={rx.url} x={0} y={0} width={rx.w} height={rx.h} /></g>
            {pts.calA && pts.calB && <line x1={pts.calA.x} y1={pts.calA.y} x2={pts.calB.x} y2={pts.calB.y} stroke="#f4cf7c" strokeWidth={1.5 * k} />}
            {!niveis && pts.entrada && pts.alvo && <line x1={pts.entrada.x} y1={pts.entrada.y} x2={pts.alvo.x} y2={pts.alvo.y} stroke="#5fd4ff" strokeWidth={1.5 * k} strokeDasharray={`${6 * k} ${4 * k}`} />}
            {!comparar && !niveis && pts.istmoA && pts.istmoB && <line x1={pts.istmoA.x} y1={pts.istmoA.y} x2={pts.istmoB.x} y2={pts.istmoB.y} stroke="#7ee2a8" strokeWidth={1.5 * k} />}
            {artic && <line x1={artic[0].x} y1={artic[0].y} x2={artic[1].x} y2={artic[1].y} stroke="#ff81ba" strokeWidth={3 * k} />}
            {medicoes.map(r => <DesenhoRegua key={r.id} r={r} k={k} />)}
            {ORDEM.map((o, i) => pts[o.id] && <g key={o.id} onPointerDown={(e) => { e.stopPropagation(); setArrasta(o.id) }} style={{ cursor: 'grab' }}>
              <circle cx={pts[o.id]!.x} cy={pts[o.id]!.y} r={7 * k} fill="transparent" stroke={o.cor} strokeWidth={2 * k} />
              <text x={pts[o.id]!.x + 10 * k} y={pts[o.id]!.y - 8 * k} fontSize={13 * k} fontWeight={800} fill={o.cor} stroke="#000" strokeWidth={3 * k} paintOrder="stroke">{regua && o.id.startsWith('n') ? regua.ids[Math.floor((i - 2) / 2)] + (i % 2 ? 'B' : 'A') : i + 1}</text></g>)}
          </svg>
          <div style={{ minWidth: 0, overflowY: 'auto', maxHeight: '100%', display: 'grid', gap: 8, alignContent: 'start' }}>
            <p aria-live="polite"><b>{proximo ? `Marque: ${proximo.rot}` : 'Todos os pontos postos. Arraste para ajustar.'}</b></p>
            <label className="v-campo"><span style={{ flex: 1, fontWeight: 600 }}>Medida real entre os extremos da régua ou esfera</span>
              <input type="number" inputMode="decimal" min={1} step={0.1} placeholder="mm" value={calMm} onChange={(e) => { setCalMm(e.target.value); escolher({}) }} /> mm</label>
            {regua && <>
              <label><input type="checkbox" checked={avaliarArt} onChange={e => {
                setAvaliarArt(e.target.checked)
                setPts(({ artA: _a, artB: _b, ...resto }) => resto)
              }} /> Marcar um trecho da superfície articular após os furos</label>
              {segmentoInvalido && <p role="alert">Marque dois pontos distintos da superfície articular.</p>}
              <b>Régua de parafusos · Ø {regua.tabela.diametro} mm</b>
              <a href={regua.tabela.url} target="_blank" rel="noopener noreferrer" style={{ color: '#80ddff' }}>{regua.tabela.fonte} ↗</a>
              <span>A é a entrada e B a cortical oposta. Arraste B para ajustar a trajetória. A ponta acompanha o tamanho de catálogo.</span>
              <span>Estimativa em 2D. Largura + 2 mm até o próximo tamanho disponível · regra do modelo, sem fonte · conferir.</span>
              {!medicoes.length && !erro && !segmentoInvalido && <span role="status">Calibre esta imagem e marque as duas corticais para simular.</span>}
              {medicoes.length > 0 && <span>Escala desta imagem · {medicoes[0].escala.toFixed(3).replace('.', ',')} mm/px · referência: sem fonte cadastrada.</span>}
              {medicoes.map(r => <PainelRegua key={r.id} r={r} tabela={regua.tabela}
                alterar={mm => escolher(prev => ({ ...prev, [r.id]: mm }))} />)}
            </>}
            {!comparar && !niveis && <label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={comFuros} onChange={(e) => setComFuros(e.target.checked)} /> Marcar também a largura do osso nos 2 furos de bloqueio (4 pontos, opcional)</label>}
            <label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={espelho} onChange={(e) => {
              setEspelho(e.target.checked)
              if (rx) setPts(anterior => Object.fromEntries(Object.entries(anterior).map(([id, q]) => [id, q && { x: rx.w - q.x, y: q.y }])))
            }} /> Espelhar a imagem (só a exibição), para ficar como o lado fraturado</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="v-painel-acao" onClick={desfazer} disabled={!Object.keys(pts).length}>Desfazer o último</button>
              <button type="button" className="v-painel-acao" onClick={() => { setPts({}); escolher({}) }} disabled={!Object.keys(pts).length}>Refazer</button>
            </div>
            {erro && <p className="v-aviso" role="alert">{erro}</p>}
            {comparar && todos && !intervalo && <p role="alert">Confira a escala e a ordem ao longo do eixo. O traço precisa ficar entre o início e a cobertura mínima, dentro do limite ósseo.</p>}
            {comparar && intervalo && <>
              <p>Extensão de {intervalo.minimo.toFixed(1).replace('.', ',')} a {intervalo.limite.toFixed(1).replace('.', ',')} mm · {SEM_REFERENCIA}</p>
              <button type="button" className="v-painel-acao" onClick={() => { comparar.usar(intervalo); aoFechar() }}>Comparar com o catálogo</button>
            </>}
            {okL && regua && medicoes.length === regua.ids.length && <button type="button" className="v-painel-acao" onClick={() => { regua.usar(medicoes); aoFechar() }}>Ver resumo da régua</button>}
            {okL && !idsFuros && <div className="v-cartoes">
              <CartaoLadoSao nome="Parafusos pelo lado são" valor={okL.parafusosMm.join(' · ')} larguras={okL.largurasMm} destaque />
              <p className="v-nota">Escala própria: {okL.mmPorPx.toFixed(3).replace('.', ',')} mm por pixel. Comprimentos não mudam no espelho.</p>
              <button type="button" className="v-painel-acao" style={{ fontWeight: 800 }} onClick={() => { aoUsarLarguras?.(okL); aoFechar() }}>Usar no plano</button>
            </div>}
            {ok && <div className="v-cartoes">
              <CartaoLadoSao nome="Entrada-alvo do lado são" valor={String(Math.round(ok.entradaAlvoMm))} destaque />
              <CartaoLadoSao nome="Canal no istmo do lado são" valor={ok.istmoMm.toFixed(1).replace('.', ',')} />
              {ok.avisos.map((a) => <p key={a} className="v-aviso">{a}</p>)}
              {ok.bloqueiosMm.length > 0 && <CartaoLadoSao nome="Bloqueios pelo lado são" valor={ok.bloqueiosMm.join(' · ')} larguras={ok.largurasMm} />}
              <p className="v-nota">Escala própria: {ok.mmPorPx.toFixed(3).replace('.', ',')} mm por pixel. Comprimentos não mudam no espelho.</p>
              <button type="button" className="v-painel-acao" style={{ fontWeight: 800 }} onClick={() => { aoUsar(ok); aoFechar() }}>Usar no plano</button>
            </div>}
            {!regua && <p className="v-nota">Pontos: {ORDEM.map((o, i) => `${i + 1} ${o.rot}`).join(' · ')}{pts.calA && pts.calB ? ` · régua de ${Math.round(dist(pts.calA, pts.calB))} px` : ''}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
