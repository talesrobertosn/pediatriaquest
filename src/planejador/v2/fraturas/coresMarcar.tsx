/**
 * Marcar uma medida de cada vez (Tales, 15/12/2026): cada etapa do passo Marcar tem uma cor própria, a mesma no traço,
 * nos pontos, no rótulo junto da linha, no número do painel e no botão da etapa. Só exibição: nada aqui muda as
 * contas nem os IDs dos marcos.
 */
import type { ReactNode } from 'react'
import type { Vec } from '../../nucleo/geometria'

/** cores bem distintas sobre radiografia escura (um verde só, um azul só) */
// 9 cores: o branco ficou por último (sobre osso claro some) e o 7º e o 8º traço, que repetiam o branco e o amarelo, ganharam cor própria
export const PALETA_ETAPAS = ['#ffd23f', '#4ea8ff', '#ff5fa2', '#5ee07a', '#b48cff', '#ff8c42', '#2ee6d6', '#ff6b6b', '#e8eef2'] as const
export const corEtapa = (i: number) => PALETA_ETAPAS[((i % PALETA_ETAPAS.length) + PALETA_ETAPAS.length) % PALETA_ETAPAS.length]

/** índice da primeira etapa que marca `k` (-1: o marco não é do passo Marcar, como a calibração) */
export function etapaDoMarco(etapas: { marcos: string[] }[], k: string) {
  return etapas.findIndex((x) => x.marcos.includes(k))
}
/** a linha pertence à etapa que a completa (a mais tardia dos dois pontos) */
export function etapaDaLinha(etapas: { marcos: string[] }[], q: string, r: string) {
  return Math.max(etapaDoMarco(etapas, q), etapaDoMarco(etapas, r))
}

/**
 * Os marcos de fato desenhados no passo Marcar (uma medida de cada vez): a etapa atual e as anteriores; na
 * radiografia própria, das anteriores só os que a pessoa pôs. A calibração fica de fora. Vale também para o toque:
 * só estes entram na escolha da alça mais perto do dedo.
 */
export function marcosDesenhados(visiveis: ReadonlySet<string>, etapas: { marcos: string[] }[], etapa: number, postos: ReadonlySet<string>, propria: boolean): Set<string> {
  return new Set([...visiveis].filter((k) => {
    if (k === 'calA' || k === 'calB') return false
    const i = etapaDoMarco(etapas, k)
    return i === etapa || (i < etapa && (!propria || postos.has(k)))
  }))
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * O que escrever ao lado do ponto na radiografia (UX2-19): só o que o número da bolinha e o rótulo da linha ainda não
 * dizem. "Plafond tibial, ponto 2" não escreve nada (o número já é o 2 e a linha diz "Plafond"); "Cabeça, borda
 * superolateral" escreve "Borda superolateral". O nome inteiro continua no painel e ao passar o mouse no ponto.
 */
export function nomeCurtoPonto(nome: string): string | null {
  const i = nome.indexOf(', ')
  if (i < 0) return nome
  const cauda = nome.slice(i + 2)
  return /^(ponto|borda|canto|corte|lado|ponta)?\s*\d+$/i.test(cauda) ? null : cap(cauda)
}

const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
const LARG_LETRA = 6.9

/** caixa aproximada de um texto na tela (px da tela × k = px da imagem) */
interface Caixa { x0: number; y0: number; x1: number; y1: number }
const cruza = (a: Caixa, b: Caixa) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

type Reg = { x: number; y: number; w: number; h: number }
const dentro = (c: Caixa, v: Reg) => c.x0 >= v.x && c.x1 <= v.x + v.w && c.y0 >= v.y && c.y1 <= v.y + v.h

/** anel de alvo do ponto da etapa atual, na cor dela (tracejado e pulsando enquanto falta marcar) */
export function AnelAlvo({ p, k, cor, falta, selo }: { p: Vec; k: number; cor: string; falta: boolean
  /** alvo na sugestão do Medir sozinho: o selo de confiança logo abaixo do anel ("sugestão alta") */
  selo?: { texto: string; cor: string } }) {
  // classe v-marco: some com a camada "Marcos" desligada (.v-sem-marcos), animação incluída
  const w = selo ? (selo.texto.length * 6.1 + 14) * k : 0
  return <g className="v-marco" style={{ pointerEvents: 'none' }} aria-hidden="true">
    <circle cx={p.x} cy={p.y} r={15 * k} fill="none" stroke="#0b0c0d" strokeOpacity={0.55} strokeWidth={4.2 * k} />
    <circle className={falta ? 'c-alvo-pulso' : undefined} cx={p.x} cy={p.y} r={15 * k} fill="none" stroke={cor} strokeWidth={2.2 * k} strokeDasharray={falta ? `${5 * k} ${3.5 * k}` : undefined} />
    {selo && <g>
      <rect x={p.x - w / 2} y={p.y + 19 * k} width={w} height={15 * k} rx={7.5 * k} fill="#0b0c0d" fillOpacity={0.82} stroke={selo.cor} strokeWidth={1.2 * k} />
      <text x={p.x} y={p.y + 30 * k} textAnchor="middle" fontSize={10.5 * k} fontWeight={750} fill={selo.cor} fontFamily={FONTE}>{selo.texto}</text>
    </g>}
  </g>
}

/**
 * Os rótulos do passo Marcar: primeiro o nome de cada ponto da etapa atual ("Cabeça, borda superolateral"), ao lado
 * do ponto e dentro da imagem (nome longo quebra em duas linhas); depois o nome curto de cada linha ("Colo"), junto
 * do meio dela. Cada rótulo procura um lugar livre: nenhum cai sobre outro nem sobre um ponto da etapa.
 */
export function RotulosMarcar({ k, vista, pontos, linhas }: { k: number; vista: Reg; pontos: { p: Vec; nome: string; cor: string; /** com o selo de confiança abaixo do anel (AnelAlvo) */ selo?: boolean }[]; linhas: { a: Vec; b: Vec; texto: string; cor: string
  /** linhas de baixo, em branco (ex.: o número medido e o normal), só com a etapa feita */
  sub?: string[]
  /** onde escrever (fora do osso), com um traço fino até `alvo`; tenta ali e desce se já houver texto; sem lugar, cai na busca normal */
  ancora?: { p: Vec; fim: boolean; alvo?: Vec } }[] }) {
  const postas: Caixa[] = pontos.map(({ p, selo }) => (selo ? { x0: p.x - 50 * k, y0: p.y - 16 * k, x1: p.x + 50 * k, y1: p.y + 36 * k } : { x0: p.x - 16 * k, y0: p.y - 16 * k, x1: p.x + 16 * k, y1: p.y + 16 * k }))
  const out: ReactNode[] = []
  const folga = 2 * k, LH = 15 * k
  const tenta = (linhasTxt: string[], x: number, yBase: number, fim: boolean, fs: number): Caixa | null => {
    const w = Math.max(...linhasTxt.map((t) => t.length)) * LARG_LETRA * (fs / 12) * k
    const cx: Caixa = { x0: (fim ? x - w : x) - folga, x1: (fim ? x : x + w) + folga, y0: yBase - fs * 0.8 * k - folga, y1: yBase + (linhasTxt.length - 1) * LH + fs * 0.25 * k + folga }
    return dentro(cx, vista) && !postas.some((o) => cruza(o, cx)) ? cx : null
  }
  // centro dos pontos da etapa: cada nome vai para FORA dele (o do ponto da esquerda à esquerda, o da direita à direita),
  // para o nome nunca cair no meio da anatomia nem trocar de lugar com o do outro ponto
  const cx0 = pontos.reduce((a, q) => a + q.p.x, 0) / (pontos.length || 1)
  pontos.forEach(({ p, nome, cor }, n) => {
    const texto = nomeCurtoPonto(nome)
    if (!texto) return
    const i = texto.indexOf(', ')
    const formas = i > 0 ? [[texto], [texto.slice(0, i + 1), texto.slice(i + 2)]] : [[texto]]
    const fora = Math.abs(p.x - cx0) < 4 * k ? (n % 2 ? -1 : 1) : Math.sign(p.x - cx0)
    const lugares = [[21, 5], [-21, 5], [19, -19], [-19, -19], [19, 30], [-19, 30], [6, -24], [-6, -24], [6, 36], [-6, 36], [19, -36], [-19, -36], [19, 48], [-19, 48]]
      .sort((a, b) => Number(Math.sign(b[0]) === fora) - Number(Math.sign(a[0]) === fora))
    let feito = false
    for (const linhasTxt of formas) {
      // fora do centro primeiro, à altura do ponto, acima e abaixo, e mais longe
      for (const [dx, dy] of lugares) {
        const fim = dx < 0
        const yb = p.y + (dy - (dy < 0 ? (linhasTxt.length - 1) * 15 : 0)) * k
        const cx = tenta(linhasTxt, p.x + dx * k, yb, fim, 13)
        if (!cx) continue
        postas.push(cx); feito = true
        out.push(<text key={`p${n}`} className="c-rot" x={p.x + dx * k} y={yb} textAnchor={fim ? 'end' : undefined} fontSize={13 * k} fill={cor} stroke="#0b0c0d" strokeWidth={3.6 * k}
          paintOrder="stroke" fontWeight={750} fontFamily={FONTE} style={{ pointerEvents: 'none' }}>{linhasTxt.map((t, j) => <tspan key={j} x={p.x + dx * k} dy={j ? LH : 0}>{t}</tspan>)}</text>)
        break
      }
      if (feito) break
    }
  })
  linhas.forEach((it, n) => {
    const bloco = [it.texto, ...(it.sub ?? [])]
    if (it.ancora) {
      const { p: q, fim } = it.ancora
      for (const dy of [0, 1, 2, 3, -1, -2, 4, 5]) {
        const yb = q.y + dy * LH * 1.5
        const cx = tenta(bloco, q.x, yb, fim, 12)
        if (!cx) continue
        postas.push(cx)
        out.push(<g key={`l${n}`} className="c-rot" style={{ pointerEvents: 'none' }}>
          {it.ancora.alvo && <><line x1={q.x + (fim ? 4 : -4) * k} y1={yb - 4 * k} x2={it.ancora.alvo.x} y2={it.ancora.alvo.y} stroke="#0b0c0d" strokeOpacity={0.6} strokeWidth={3.4 * k} />
            <line x1={q.x + (fim ? 4 : -4) * k} y1={yb - 4 * k} x2={it.ancora.alvo.x} y2={it.ancora.alvo.y} stroke={it.cor} strokeWidth={1.4 * k} /></>}
          <text x={q.x} y={yb} textAnchor={fim ? 'end' : undefined} fontSize={12 * k} fill={it.cor} stroke="#0b0c0d" strokeWidth={3.4 * k} paintOrder="stroke" fontWeight={750} fontFamily={FONTE}>
            {bloco.map((t, j) => <tspan key={j} x={q.x} dy={j ? LH : 0} fill={j ? '#e8ecea' : it.cor} fontSize={(j ? 11.5 : 12) * k} fontWeight={j ? 650 : 800}>{t}</tspan>)}</text>
        </g>)
        return
      }
    }
    const mx = (it.a.x + it.b.x) / 2, my = (it.a.y + it.b.y) / 2
    const dx = it.b.x - it.a.x, dy = it.b.y - it.a.y, L = Math.hypot(dx, dy) || 1
    let nx = -dy / L, ny = dx / L
    if (nx < 0 || (Math.abs(nx) < 1e-6 && ny > 0)) { nx = -nx; ny = -ny }
    for (const t of [0.5, 0.3, 0.7]) {
      const bx = it.a.x + dx * t, by = it.a.y + dy * t
      for (const d of [12, -12, 30, -30, 48, -48]) {
        const px = (t === 0.5 ? mx : bx) + nx * d * k, py = (t === 0.5 ? my : by) + ny * d * k + 4 * k
        const fim = d < 0
        const cx = tenta(bloco, px, py, fim, 12)
        if (!cx) continue
        postas.push(cx)
        out.push(<text key={`l${n}`} className="c-rot" x={px} y={py} textAnchor={fim ? 'end' : undefined} fontSize={12 * k} fill={it.cor} stroke="#0b0c0d" strokeWidth={3.4 * k}
          paintOrder="stroke" fontWeight={750} fontFamily={FONTE} style={{ pointerEvents: 'none' }}>{bloco.map((t, j) =>
            <tspan key={j} x={px} dy={j ? LH : 0} fill={j ? '#e8ecea' : it.cor}>{t}</tspan>)}</text>)
        return
      }
    }
  })
  return <>{out}</>
}

/** legenda das cores no painel (Conferir): bolinha na cor da linha + o nome curto da etapa */
export function LegendaCores({ itens }: { itens: { texto: string; cor: string }[] }) {
  if (!itens.length) return null
  return <ul className="v-legenda-cores" aria-label="Cores das linhas na imagem">
    {itens.map((x) => <li key={x.texto}><i style={{ background: x.cor }} />{x.texto}</li>)}
  </ul>
}

/**
 * Os pontos da etapa na instrução, com o mesmo número da bolinha na radiografia e do "Como marcar"
 * ("1 Cabeça, borda superolateral"); o marcado ganha o visto e o número fica.
 */
export function OrdemPontos({ itens, cor }: { itens: { n: number; nome: string; feito: boolean; /** onde e como marcar este ponto (UX2-02) */ frase?: string }[]; cor: string }) {
  if (!itens.length) return null
  return <span className="v-ordem" style={{ ['--cor-etapa' as string]: cor }} role="list" aria-label="Pontos desta etapa, em ordem">
    {itens.map((x) => <span key={x.n} role="listitem" className={`v-ordem-item${x.feito ? ' feito' : ''}`} style={x.frase ? { alignItems: 'flex-start' } : undefined}>
      <b aria-hidden="true">{x.n}</b>
      <span>{x.nome}{x.feito && <span className="so-leitor"> (marcado)</span>}
        {x.frase && <small style={{ display: 'block', marginTop: 1, fontSize: 12.5, fontWeight: 500, lineHeight: 1.35, color: 'var(--v-suave)' }}>{x.frase}</small>}</span>
      {x.feito && <i aria-hidden="true" />}
    </span>)}
  </span>
}
