import './calibrarImagem.css'
import { SEM_REFERENCIA } from './laudo/referencias'
import { useState, type ReactNode } from 'react'
import { calibrarPorDistancia, calibrarPorEsfera } from '../nucleo/calibracao'
import { ajustarCirculo, type Vec } from '../nucleo/geometria'

type Referencia = 'esfera' | 'distancia'

export function instruirAplicacao(referencia: Referencia, pontos: number, mm: number) {
  const faltam = (referencia === 'esfera' ? 3 : 2) - pontos
  if (faltam > 0) return faltam === 1 ? 'Falta 1 ponto' : 'Faltam ' + faltam + ' pontos'
  if (!Number.isFinite(mm) || mm <= 0) return 'Informe a medida real'
  return ''
}

/** Atalhos de preenchimento para objetos físicos. Nenhum tamanho vem selecionado. */
export function EscolhaReferencia({ modo, escolher, semMm, diametro, preencher }: {
  modo?: Referencia
  escolher: (m: Referencia) => void
  semMm: () => void
  diametro: number
  preencher: (mm: number) => void
}) {
  return <div role="group" className="v-escolha-escala" aria-label="Como calibrar a imagem">
    <button type="button" className="v-btn borda largo" aria-pressed={modo === 'esfera'} onClick={() => escolher('esfera')}>Tenho uma esfera ou moeda</button>
    {modo === 'esfera' && <>
      <p className="v-nota">Marque de 3 a 8 pontos ao redor da borda. Use somente o diâmetro real do objeto.</p>
      <div role="group" aria-label="Preencher diâmetro conhecido" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {[25, 28, 32].map(d => <button key={d} type="button" className="v-btn borda" aria-pressed={d === diametro} onClick={() => preencher(d)}>{d} mm</button>)}
      </div>
    </>}
    <button type="button" className="v-btn borda largo" aria-pressed={modo === 'distancia'} onClick={() => escolher('distancia')}>Tenho régua ou objeto conhecido</button>
    {modo === 'distancia' && <p className="v-nota">Marque as duas pontas do trecho conhecido. Digite a distância entre elas em milímetros.</p>}
    <button type="button" className="v-btn borda largo" onClick={semMm}>Seguir só com ângulos e proporções (sem mm)</button>
    <p className="v-nota">Use uma referência no mesmo plano do osso. Sem ela, não use distâncias em milímetros.</p>
  </div>
}

export function calcularReferencia(modo: Referencia, pontos: Vec[], mm: number) {
  if (instruirAplicacao(modo, pontos.length, mm)) return
  if (modo === 'distancia') {
    if (pontos.length !== 2) return
    const escala = calibrarPorDistancia(pontos[0], pontos[1], mm)
    return { escala, a: pontos[0], b: pontos[1], mm }
  }
  if (pontos.length > 8) return
  const escala = calibrarPorEsfera(pontos, mm)
  const { centro: { x, y }, raio } = ajustarCirculo(pontos)
  // O arquivo de plano armazena dois pontos da referência. Use as pontas do diâmetro ajustado.
  return { escala, a: { x: x - raio, y }, b: { x: x + raio, y }, mm }
}

export type ReferenciaImagem = NonNullable<ReturnType<typeof calcularReferencia>>

/** Para as telas que recebem a posição na imagem diretamente do VisorSvg. */
export function useCalibrarImagem(aplicar: (r: ReferenciaImagem) => void, semMm: () => void) {
  const [modo, setModo] = useState<Referencia>('distancia')
  const [pontos, setPontos] = useState<Vec[]>([])
  const [valor, setValor] = useState('')
  const limpar = () => { setPontos([]); setValor('') }
  const tocar = (p: Vec) => setPontos(v => v.length >= (modo === 'esfera' ? 8 : 2) ? v : [...v, p])
  const mm = Number(valor)
  const falta = instruirAplicacao(modo, pontos.length, mm)
  let r: ReferenciaImagem | undefined
  try { r = calcularReferencia(modo, pontos, mm) } catch { /* pontos coincidentes ou alinhados */ }
  const painel = (mira?: ReactNode) => <>
    <EscolhaReferencia modo={modo} escolher={m => { if (m !== modo) { limpar(); setModo(m) } }}
      semMm={() => { limpar(); semMm() }} diametro={mm} preencher={d => setValor(String(d))} />
    {mira}
    <label className="v-campo"><span>{modo === 'esfera' ? 'Diâmetro real' : 'Medida real'}</span>
      <input type="number" inputMode="decimal" min={0} step="any" placeholder="mm" value={valor} onChange={e => setValor(e.target.value)} /> mm</label>
    <div className="v-linha">
      <button type="button" className="v-btn borda" disabled={!pontos.length} onClick={() => setPontos(p => p.slice(0, -1))}>Desfazer ponto</button>
      <button type="button" className="v-btn primario" disabled={!r} onClick={() => { if (r) { aplicar(r); limpar() } }}>Aplicar</button>
    </div>
    <p className="v-nota" role="status">{falta || (r ? 'Confira os pontos e aplique a escala.' : 'Revise os pontos. Separe as pontas ou distribua os pontos pela borda.')}</p>
  </>
  const desenho = (k: number) => <g pointerEvents="none" stroke="var(--m-calib)" strokeWidth={2 * k}>
    {modo === 'distancia' && pontos.length === 2 && <line x1={pontos[0].x} y1={pontos[0].y} x2={pontos[1].x} y2={pontos[1].y} />}
    {modo === 'esfera' && r && <circle cx={(r.a.x + r.b.x) / 2} cy={r.a.y} r={(r.b.x - r.a.x) / 2} fill="none" />}
    {pontos.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5 * k} stroke="white" fill="var(--m-calib)" />)}
  </g>
  return { painel, desenho, tocar, limpar, proximo: pontos.length < (modo === 'esfera' ? 8 : 2) ? modo + pontos.length : undefined }
}

/** Cada imagem monta sua própria tela. Nunca recuperar a medida da imagem anterior. */
export function useEscalaDoArquivo(aoMarcar: () => void, mmDicom?: number) {
  const [medida, setMedida] = useState<ReferenciaImagem>()
  const [usarDicom, setUsarDicom] = useState(false)
  const calibrar = useCalibrarImagem(
    r => { setUsarDicom(false); setMedida(r); aoMarcar() },
    () => { setUsarDicom(false); setMedida(undefined); aoMarcar() },
  )
  const mm = usarDicom ? mmDicom : medida?.escala.mmPorPx
  const resumo = mm ? `Escala ${mm.toFixed(3).replace('.', ',')} mm/px · ${usarDicom ? 'DICOM' : 'medida'} · ${SEM_REFERENCIA}` : 'Sem calibração · só ângulos e proporções'
  const painel = <>
    {mm && <p className="v-nota">{resumo}</p>}
    {mmDicom && <button type="button" className="v-btn borda largo" onClick={() => {
      calibrar.limpar(); setMedida(undefined); setUsarDicom(true); aoMarcar()
    }}>Usar escala DICOM calibrada no paciente</button>}
    {calibrar.painel()}
  </>
  const aviso = <p className="v-aviso">Sem referência de tamanho, só usamos ângulos e proporções. Volte a Calibrar para medir distâncias.</p>
  const erro = usarDicom ? NaN : Number(medida?.escala.origem.incertezaRelativa)
  return { ...calibrar, painel, resumo, aviso, mm, incertezaRel: Number.isFinite(erro) ? erro : undefined }
}
