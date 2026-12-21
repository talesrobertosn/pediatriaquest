/**
 * Resultado da avaliação da redução: resumo de uma frase, avisos de comparabilidade, tabela (antes, depois, mudança,
 * referência e critério com livro e página, veredito), comparador visual alinhado pelo eixo do rádio, lembrete dos
 * fatores de instabilidade (separado), texto para o prontuário e exportação.
 */
import { useMemo, useState, type ReactNode } from 'react'
import type { Vec } from '../../nucleo/geometria'
import {
  AAOS, CAMPBELL, LAFONTAINE, MEDIDAS, NORMAL, ROTULO_VEREDITO, VISTAS, avaliar, chaveImg, conferirComparaveis, escalaDe, faixaDe, fmt, medir as avaliarMedida,
  textoFaixa, textoFonte, textoProntuario, textoValor, type CasoReducao, type ChaveImagem, type Faixa, type IdMedida, type IdPonto, type LinhaResultado,
  type Serie, type ValorMedida, type Vista,
} from '../../nucleo/reducaoRadio'
import { CREDITO_EXEMPLO, type ImagemReducao } from './exemplo'

type Imagens = Partial<Record<ChaveImagem, ImagemReducao>>
const COR_ANTES = '#f4cf7c', COR_DEPOIS = '#5fd0e0'

function celulaValor(v: ValorMedida, medida: IdMedida, faixa?: Faixa | null): ReactNode {
  const f = faixa ?? faixaDe(v)
  if (f) return <>{textoFaixa(medida, f)}{v.escalaEstimada && <small className="rr-aviso-mini">escala estimada</small>}</>
  if (v.situacao === 'invisivel') return <span className="rr-cinza">não visível</span>
  if (v.situacao === 'semVista') return <span className="rr-cinza">sem a vista</span>
  if (v.situacao === 'semEscala') return <span className="rr-cinza">sem escala</span>
  return <span className="rr-cinza">—</span>
}
function mudanca(medida: IdMedida, a?: Faixa | null, d?: Faixa | null): string {
  if (!a || !d) return '—'
  const x = d.valor - a.valor
  if (medida === 'tilt') return Math.abs(x) < 0.5 ? 'igual' : `${fmt(Math.abs(x), 0)}° para ${x > 0 ? 'volar' : 'dorsal'}`
  if (MEDIDAS[medida].un === '°') return `${x > 0 ? '+' : ''}${fmt(x, 0)}°`
  return `${x > 0 ? '+' : ''}${fmt(x, 1)} mm`
}
const Selo = ({ v }: { v: LinhaResultado['veredito'] }) => <span className={`rr-veredito ${v}`}>{ROTULO_VEREDITO[v]}</span>

export function Resultado({ caso, setCaso, imgs, exemplo, remarcar }: { caso: CasoReducao; setCaso: (f: (c: CasoReducao) => CasoReducao) => void; imgs: Imagens; exemplo: boolean; remarcar: () => void }) {
  const r = useMemo(() => avaliar(caso), [caso])
  const avisos = useMemo(() => conferirComparaveis(caso), [caso])
  const texto = useMemo(() => textoProntuario(caso, r) + (exemplo ? `\n${CREDITO_EXEMPLO.longo}` : ''), [caso, r, exemplo])
  const [copiado, setCopiado] = useState(false)
  const [vou, setVou] = useState(caso.varianciaOutroLadoMm === undefined ? '' : String(caso.varianciaOutroLadoMm).replace('.', ','))
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { setCopiado(false) } }
  const baixarTexto = () => baixar(new Blob([texto], { type: 'text/plain;charset=utf-8' }), 'reducao-radio-distal.txt')

  return (
    <main className="rr-resultado">
      <section className="rr-resumo" aria-live="polite">
        <p className="rr-resumo-rot">Resultado · {r.conjunto.nome}</p>
        <p className="rr-resumo-frase">{r.resumo}</p>
        <p className="rr-nota">Critérios radiográficos, sem indicação de conduta. A decisão é clínica.</p>
      </section>

      <section className="rr-opcoes" aria-label="Critérios e dados">
        <div className="rr-seg" role="radiogroup" aria-label="Conjunto de critérios">
          {[CAMPBELL, AAOS].map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={caso.conjunto === c.id} className={caso.conjunto === c.id ? 'on' : ''} onClick={() => setCaso((x) => ({ ...x, conjunto: c.id }))}>
              {c.nome}<small>{c.tipo === 'livro' ? 'livro' : 'diretriz'}</small></button>))}
        </div>
        <label className="rr-check"><input type="checkbox" checked={!!caso.extraArticular} onChange={(e) => setCaso((x) => ({ ...x, extraArticular: e.target.checked }))} /> Fratura extra-articular (sem traço na articulação)</label>
        <label className="rr-campo">Variância ulnar do outro punho <input type="text" inputMode="decimal" placeholder="ex.: −0,5" value={vou} aria-describedby="rr-vou-nota"
          onChange={(e) => { setVou(e.target.value); const n = parseFloat(e.target.value.replace(',', '.').replace('−', '-')); setCaso((x) => ({ ...x, varianciaOutroLadoMm: Number.isFinite(n) ? n : undefined })) }} /> mm</label>
        <small id="rr-vou-nota" className="rr-nota">O encurtamento é comparado com o outro punho ({textoFonte(r.conjunto.fonte)}). Sem esse dado, ele fica sem dado.</small>
      </section>
      <p className="rr-nota rr-aplicacao"><b>{r.conjunto.nome}:</b> {r.conjunto.aplicacao} {r.conjunto.tipo === 'livro' ? `Os livros divergem: a diretriz AAOS/ASSH 2020 usa até 10° dorsal e até 3 mm de encurtamento.` : `No livro (Campbell 15ª, tabela 63.4, p. 2886) o perfil vai de 15° dorsal a 20° volar e o encurtamento até menos de 5 mm.`}</p>

      {avisos.length > 0 && <section className="rr-avisos" aria-label="Imagens comparáveis?">
        <h3>Confira se as imagens são comparáveis</h3>
        <ul>{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>}

      <section className="rr-tabela-caixa" aria-label="Tabela de critérios">
        <table className="rr-tabela">
          <thead><tr><th>Critério</th><th>Antes</th><th>Depois</th><th>Mudança</th><th>Alvo (fonte)</th><th>Veredito</th></tr></thead>
          <tbody>
            {r.linhas.map((l) => (
              <tr key={l.criterio.id} className={l.veredito}>
                <th scope="row">{l.criterio.rot}{l.criterio.id === 'encurtamento' && <small>variância ulnar menos a do outro punho</small>}</th>
                <td>{l.criterio.id === 'encurtamento' ? (l.faixaAntes ? `${fmt(l.faixaAntes.valor, 1)} mm` : celulaValor(l.antes, l.criterio.medida, null)) : celulaValor(l.antes, l.criterio.medida)}</td>
                <td>{l.criterio.id === 'encurtamento' ? (l.faixaDepois ? `${textoFaixa('variancia', l.faixaDepois).replace('+', '')}` : celulaValor(l.depois, l.criterio.medida, null)) : celulaValor(l.depois, l.criterio.medida)}</td>
                <td>{l.criterio.id === 'encurtamento' ? mudanca('variancia', l.faixaAntes, l.faixaDepois) : mudanca(l.criterio.medida, faixaDe(l.antes), faixaDe(l.depois))}</td>
                <td>{l.criterio.texto}<small>{textoFonte(r.conjunto.fonte)}{l.criterio.id !== 'encurtamento' && NORMAL[l.criterio.medida] ? ` · normal: ${NORMAL[l.criterio.medida].texto} (${textoFonte(NORMAL[l.criterio.medida].fonte)})` : ''}</small></td>
                <td><Selo v={l.veredito} />{l.motivo && l.veredito !== 'dentro' && l.veredito !== 'fora' && <small>{l.motivo}</small>}</td>
              </tr>
            ))}
            <tr className="rr-sub"><th colSpan={6}>Outras medidas (sem critério de redução neste conjunto)</th></tr>
            {r.outras.map((o) => (
              <tr key={o.medida}>
                <th scope="row">{MEDIDAS[o.medida].rot}</th>
                <td>{celulaValor(o.antes, o.medida)}</td>
                <td>{celulaValor(o.depois, o.medida)}</td>
                <td>{mudanca(o.medida, faixaDe(o.antes), faixaDe(o.depois))}</td>
                <td>{NORMAL[o.medida].texto}<small>{textoFonte(NORMAL[o.medida].fonte)}</small></td>
                <td><span className="rr-cinza">—</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="rr-nota">A faixa entre parênteses é a dúvida dos pontos incertos (95%). “Não dá para afirmar”: a faixa cruza o limite. “Não avaliável com a tala”: um ponto não aparece; a medida não é calculada e nunca conta como normal.</p>
      </section>

      <Comparador caso={caso} imgs={imgs} />

      <Instabilidade caso={caso} />

      <section className="rr-prontuario" aria-label="Texto para o prontuário">
        <h3>Texto para o prontuário</h3>
        <textarea readOnly value={texto} rows={Math.min(18, texto.split('\n').length + 1)} aria-label="Texto para o prontuário" />
        <div className="rr-linha">
          <button type="button" className="rr-btn primario" onClick={() => void copiar()}>{copiado ? 'Copiado' : 'Copiar o texto'}</button>
          <button type="button" className="rr-btn borda" onClick={baixarTexto}>Baixar o texto</button>
          <button type="button" className="rr-btn borda" onClick={() => void exportarPng(caso, imgs, r.resumo, texto)}>Baixar a imagem (PNG)</button>
          <span className="rr-esp" />
          <button type="button" className="rr-btn texto" onClick={remarcar}>Rever os pontos</button>
        </div>
        {exemplo && <p className="rr-nota">{CREDITO_EXEMPLO.longo} <a href={CREDITO_EXEMPLO.url} target="_blank" rel="noopener noreferrer">Fonte ↗</a>. Os pontos de partida são leituras aproximadas: confira e corrija.</p>}
      </section>
    </main>
  )
}

/* ------------------------------------------------------------------ comparador alinhado pelo eixo */

interface Alinhamento { s: number; graus: number; D: Vec; un: string }
const EIXO: Record<Vista, [IdPonto, IdPonto]> = { PA: ['eixoA', 'eixoB'], perfil: ['eixoLA', 'eixoLB'] }

/** Transformação que leva o eixo do rádio à vertical, com o ponto distal do eixo na origem e o distal para cima. */
function alinhar(caso: CasoReducao, serie: Serie, vista: Vista, unidade: 'mm' | 'largura' | 'px'): Alinhamento | null {
  const d = caso.imagens[chaveImg(serie, vista)]
  const P = d.pontos[EIXO[vista][0]]?.p, D = d.pontos[EIXO[vista][1]]?.p
  if (!d.tem || !P || !D) return null
  const ang = Math.atan2(P.y - D.y, P.x - D.x)
  const graus = 90 - (ang * 180) / Math.PI
  let s = 1
  if (unidade === 'mm') s = escalaDe(caso, serie, vista).calcular((ss, vv, id) => caso.imagens[chaveImg(ss, vv)].pontos[id]?.p)
  if (unidade === 'largura') { const a = d.pontos.larA?.p, b = d.pontos.larB?.p; s = a && b ? 20 / Math.hypot(a.x - b.x, a.y - b.y) : NaN }
  if (!(s > 0)) return null
  return { s, graus, D, un: unidade }
}
const aplicar = (al: Alinhamento, p: Vec): Vec => {
  const r = (al.graus * Math.PI) / 180, x = p.x - al.D.x, y = p.y - al.D.y
  return { x: al.s * (x * Math.cos(r) - y * Math.sin(r)), y: al.s * (x * Math.sin(r) + y * Math.cos(r)) }
}
function unidadeComum(caso: CasoReducao, vista: Vista): 'mm' | 'largura' | 'px' {
  const ok = (s: Serie) => Number.isFinite(escalaDe(caso, s, vista).calcular((ss, vv, id) => caso.imagens[chaveImg(ss, vv)].pontos[id]?.p))
  if (ok('antes') && ok('depois')) return 'mm'
  const lar = (s: Serie) => !!caso.imagens[chaveImg(s, vista)].pontos.larA?.p && !!caso.imagens[chaveImg(s, vista)].pontos.larB?.p
  if (lar('antes') && lar('depois')) return 'largura'
  return 'px'
}
const LINHA_ART: Record<Vista, [IdPonto, IdPonto]> = { PA: ['cantoUlnar', 'estiloide'], perfil: ['bordaDorsal', 'bordaVolar'] }

function Comparador({ caso, imgs }: { caso: CasoReducao; imgs: Imagens }) {
  const [modo, setModo] = useState<'cortina' | 'lado'>('cortina')
  const [corte, setCorte] = useState(50)
  const vistas = VISTAS.filter((v) => imgs[chaveImg('antes', v)] && imgs[chaveImg('depois', v)])
  if (!vistas.length) return <section className="rr-comparador"><h3>Antes e depois, lado a lado</h3><p className="rr-nota">O comparador precisa da mesma vista no antes e no depois.</p></section>
  return (
    <section className="rr-comparador" aria-label="Comparador antes e depois">
      <header className="rr-linha"><h3>Antes e depois, alinhados pelo eixo do rádio</h3><span className="rr-esp" />
        <div className="rr-seg pequeno" role="radiogroup" aria-label="Modo do comparador">
          <button type="button" role="radio" aria-checked={modo === 'cortina'} className={modo === 'cortina' ? 'on' : ''} onClick={() => setModo('cortina')}>Cortina</button>
          <button type="button" role="radio" aria-checked={modo === 'lado'} className={modo === 'lado' ? 'on' : ''} onClick={() => setModo('lado')}>Lado a lado</button>
        </div></header>
      {modo === 'cortina' && <label className="rr-campo">Cortina: <span className="rr-legenda antes">antes</span> à esquerda, <span className="rr-legenda depois">depois</span> à direita
        <input type="range" min={0} max={100} value={corte} onChange={(e) => setCorte(Number(e.target.value))} aria-label="Posição da cortina" /></label>}
      <div className="rr-comp-grade">
        {vistas.map((v) => <PainelComparar key={v} caso={caso} imgs={imgs} vista={v} modo={modo} corte={corte} />)}
      </div>
    </section>
  )
}

function PainelComparar({ caso, imgs, vista, modo, corte }: { caso: CasoReducao; imgs: Imagens; vista: Vista; modo: 'cortina' | 'lado'; corte: number }) {
  const un = unidadeComum(caso, vista)
  const al = { antes: alinhar(caso, 'antes', vista, un), depois: alinhar(caso, 'depois', vista, un) }
  if (!al.antes || !al.depois) return <figure className="rr-comp"><figcaption>{vista}</figcaption><p className="rr-nota">Marque o eixo do rádio no antes e no depois para alinhar.</p></figure>
  const P = caso.imagens[chaveImg('antes', vista)].pontos[EIXO[vista][0]]!.p!
  const L = Math.hypot(...Object.values(aplicar(al.antes, P)) as [number, number])
  const vb = { x: -0.62 * L, y: -0.95 * L, w: 1.24 * L, h: 1.55 * L }
  const kk = vb.w / 420
  const camada = (s: Serie, clip?: string) => {
    const img = imgs[chaveImg(s, vista)]!, a = al[s]!
    return <g clipPath={clip}><g transform={`scale(${a.s}) rotate(${a.graus}) translate(${-a.D.x} ${-a.D.y})`}><image href={img.url} x={0} y={0} width={img.w} height={img.h} /></g></g>
  }
  const linhas = (s: Serie) => {
    const d = caso.imagens[chaveImg(s, vista)], a = al[s]!, cor = s === 'antes' ? COR_ANTES : COR_DEPOIS
    const [i1, i2] = LINHA_ART[vista]
    const p1 = d.pontos[i1], p2 = d.pontos[i2]
    const out: ReactNode[] = []
    const e1 = aplicar(a, d.pontos[EIXO[vista][0]]!.p!), e2 = aplicar(a, d.pontos[EIXO[vista][1]]!.p!)
    out.push(<line key="e" x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y - 0.25 * L} stroke={cor} strokeWidth={1.4 * kk} strokeDasharray={`${5 * kk} ${4 * kk}`} />)
    if (p1?.p && p2?.p && p1.estado !== 'invisivel' && p2.estado !== 'invisivel') {
      const q1 = aplicar(a, p1.p), q2 = aplicar(a, p2.p)
      out.push(<line key="a" x1={q1.x} y1={q1.y} x2={q2.x} y2={q2.y} stroke="#000" strokeOpacity={0.5} strokeWidth={4 * kk} />)
      out.push(<line key="b" x1={q1.x} y1={q1.y} x2={q2.x} y2={q2.y} stroke={cor} strokeWidth={2.2 * kk} />)
      const m = vista === 'PA' ? 'inclinacao' : 'tilt'
      const v = faixaDe(avaliarMedida(caso, s, m))
      if (v) out.push(<text key="t" x={(q1.x + q2.x) / 2} y={Math.min(q1.y, q2.y) - (s === 'antes' ? 10 : 26) * kk} textAnchor="middle" fontSize={13 * kk} fontWeight={800} fill={cor} stroke="#000" strokeWidth={3 * kk} paintOrder="stroke">{s === 'antes' ? 'antes ' : 'depois '}{textoValor(m, v.valor)}</text>)
    }
    return out
  }
  const idClip = `rr-clip-${vista}`
  const xCorte = vb.x + (vb.w * corte) / 100
  const nota = un === 'mm' ? 'Mesma escala pelos milímetros de cada imagem.' : un === 'largura' ? 'Escala igualada pela largura da diáfise (estimativa).' : 'Sem escala: as duas imagens no tamanho original (suposto igual).'
  if (modo === 'lado') return (
    <figure className="rr-comp lado"><figcaption>{vista} · {nota}</figcaption>
      <div className="rr-comp-par">{(['antes', 'depois'] as Serie[]).map((s) => (
        <svg key={s} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} role="img" aria-label={`${vista} ${s}`}><rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#000" />{camada(s)}{linhas(s)}
          <text x={vb.x + 8 * kk} y={vb.y + 18 * kk} fontSize={14 * kk} fontWeight={800} fill={s === 'antes' ? COR_ANTES : COR_DEPOIS}>{s === 'antes' ? 'Antes' : 'Depois, com tala'}</text></svg>))}</div>
    </figure>
  )
  return (
    <figure className="rr-comp"><figcaption>{vista} · {nota}</figcaption>
      <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} role="img" aria-label={`${vista}: cortina antes e depois`}>
        <defs><clipPath id={idClip}><rect x={xCorte} y={vb.y} width={vb.x + vb.w - xCorte} height={vb.h} /></clipPath></defs>
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#000" />
        {camada('antes')}{camada('depois', `url(#${idClip})`)}
        {linhas('antes')}{linhas('depois')}
        <line x1={xCorte} y1={vb.y} x2={xCorte} y2={vb.y + vb.h} stroke="#fff" strokeWidth={1.5 * kk} />
      </svg>
    </figure>
  )
}

/* ------------------------------------------------------------------ lembrete: fatores de instabilidade */

function Instabilidade({ caso }: { caso: CasoReducao }) {
  const [marcados, setMarcados] = useState<Record<string, boolean>>({})
  const tiltAntes = faixaDe(avaliarMedida(caso, 'antes', 'tilt'))
  const auto = tiltAntes ? tiltAntes.valor < -20 : undefined
  const sim = LAFONTAINE.itens.filter((i) => (i.id === 'dorsal20' && auto !== undefined ? auto : marcados[i.id])).length
  return (
    <section className="rr-instab" aria-label="Lembrete: fatores de instabilidade">
      <h3>Lembrete: fatores de instabilidade (Lafontaine)</h3>
      <p className="rr-nota">Separado dos critérios de redução. Descreve risco de perder a redução, não indica conduta.</p>
      <ul>{LAFONTAINE.itens.map((i) => (
        <li key={i.id}>{i.id === 'dorsal20' && tiltAntes
          ? <span><b className={auto ? 'rr-sim' : 'rr-nao'}>{auto ? 'Sim' : 'Não'}</b> {i.texto}: no antes, {textoValor('tilt', tiltAntes.valor)}.</span>
          : <label className="rr-check"><input type="checkbox" checked={!!marcados[i.id]} onChange={(e) => setMarcados((m) => ({ ...m, [i.id]: e.target.checked }))} /> {i.texto}</label>}</li>))}</ul>
      <p><b>{sim} de 5</b> marcados.</p>
      {LAFONTAINE.fontes.map((f) => <p key={f.livro} className="rr-nota">{textoFonte(f)}{f.nota ? `. ${f.nota}` : ''}</p>)}
    </section>
  )
}

/* ------------------------------------------------------------------ exportação */

function baixar(b: Blob, nome: string) {
  const u = URL.createObjectURL(b), a = document.createElement('a')
  a.href = u; a.download = nome; a.click()
  setTimeout(() => URL.revokeObjectURL(u), 4000)
}
const carregar = (url: string) => new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('imagem')); i.src = url })

/** PNG com o resumo, o par antes e depois de cada vista alinhado pelo eixo e o texto do prontuário. */
export async function exportarPng(caso: CasoReducao, imgs: Imagens, resumo: string, texto: string) {
  const vistas = VISTAS.filter((v) => imgs[chaveImg('antes', v)] && imgs[chaveImg('depois', v)])
  const P = 520, H = 760, W = Math.max(1, vistas.length) * (2 * P + 30) + 30
  const cv = document.createElement('canvas')
  cv.width = Math.max(W, 1100)
  const ctx = cv.getContext('2d')!
  ctx.font = '15px system-ui, sans-serif'
  const linhasTexto = texto.split('\n').flatMap((l) => quebrar(ctx, l, cv.width - 60))
  cv.height = 110 + (vistas.length ? H + 30 : 0) + linhasTexto.length * 22 + 40
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height)
  ctx.fillStyle = '#12181a'; ctx.font = '800 26px system-ui, sans-serif'
  ctx.fillText('Rádio distal: avaliação da redução', 30, 44)
  ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = '#14655e'
  quebrar(ctx, resumo, cv.width - 60).forEach((l, i) => ctx.fillText(l, 30, 76 + i * 22))
  let x0 = 30
  for (const v of vistas) {
    const un = unidadeComum(caso, v)
    for (const s of ['antes', 'depois'] as Serie[]) {
      const al = alinhar(caso, s, v, un)
      ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(x0, 110, P, H); ctx.beginPath(); ctx.rect(x0, 110, P, H); ctx.clip()
      if (al) {
        const alA = alinhar(caso, 'antes', v, un)!
        const Pp = caso.imagens[chaveImg('antes', v)].pontos[EIXO[v][0]]!.p!
        const L = Math.hypot(...Object.values(aplicar(alA, Pp)) as [number, number])
        const esc = P / (1.24 * L)
        ctx.translate(x0 + P / 2, 110 + 0.95 * L * esc); ctx.scale(esc, esc)
        ctx.save(); ctx.scale(al.s, al.s); ctx.rotate((al.graus * Math.PI) / 180); ctx.translate(-al.D.x, -al.D.y)
        const img = await carregar(imgs[chaveImg(s, v)]!.url).catch(() => null)
        if (img) ctx.drawImage(img, 0, 0)
        ctx.restore()
        const d = caso.imagens[chaveImg(s, v)], [i1, i2] = LINHA_ART[v]
        ctx.strokeStyle = s === 'antes' ? COR_ANTES : COR_DEPOIS; ctx.lineWidth = 2.5 / esc
        if (d.pontos[i1]?.p && d.pontos[i2]?.p && d.pontos[i1]!.estado !== 'invisivel' && d.pontos[i2]!.estado !== 'invisivel') {
          const q1 = aplicar(al, d.pontos[i1]!.p!), q2 = aplicar(al, d.pontos[i2]!.p!)
          ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke()
        }
      }
      ctx.restore()
      ctx.fillStyle = s === 'antes' ? '#7a5710' : '#0f4f49'; ctx.font = '800 16px system-ui, sans-serif'
      const m = v === 'PA' ? 'inclinacao' : 'tilt', f = faixaDe(avaliarMedida(caso, s, m))
      ctx.fillText(`${v} · ${s === 'antes' ? 'antes' : 'depois, com tala'}${f ? ` · ${textoValor(m, f.valor)}` : ''}`, x0, 110 + H + 22)
      x0 += P + 10
    }
    x0 += 20
  }
  ctx.fillStyle = '#12181a'; ctx.font = '15px system-ui, sans-serif'
  const yT = 110 + (vistas.length ? H + 50 : 10)
  linhasTexto.forEach((l, i) => ctx.fillText(l, 30, yT + i * 22))
  const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/png'))
  if (blob) baixar(blob, 'reducao-radio-distal.png')
}
function quebrar(ctx: CanvasRenderingContext2D, t: string, larg: number): string[] {
  const out: string[] = []
  let l = ''
  for (const p of t.split(' ')) { const n = l ? `${l} ${p}` : p; if (ctx.measureText(n).width > larg && l) { out.push(l); l = p } else l = n }
  if (l) out.push(l)
  return out
}
