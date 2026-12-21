/**
 * "Planejar sozinho" comum às fraturas de um osso só (diáfise, rádio distal, tornozelo, úmero proximal, olécrano,
 * clavícula, metacarpo), com a regra do Tales (14/12/2026): o plano é feito no LADO SÃO quando a imagem tem o outro
 * lado (os marcos "C", ligados no Marcar por "Outro lado na imagem"); por padrão o desenho fica SÓ no lado são e
 * "Levar ao fraturado" é escolha (o molde vai como um bloco rígido espelhado, pelos mesmos marcos já reduzidos). Sem o
 * outro lado, o plano vai no lado fraturado REDUZIDO, rotulado "reserva".
 *
 * Cada ferramenta dá só o que é dela: os marcos com par no outro lado, a redução (reserva), o plano sobre um osso
 * inteiro e o desenho "hoje × reduzido". O desenho e as medidas do molde são os de sempre, chamados com o osso certo.
 * Docs: docs/planejador/PLANEJAR-SOZINHO.md.
 */
import type { ReactNode } from 'react'
import { SegP } from './SegPergunta'
import { dist, esc, soma, sub, vec, type Vec } from '../../nucleo/geometria'
import { ajusteRigido, avisoReserva, ladoBomNaImagem, type EstadoLadoBom } from '../../nucleo/ladoBom'
import type { Escolha } from '../../nucleo/autoImplante'
import { SEM_FONTE } from '../../nucleo/autoFraturas'
import { type Medida } from '../Tela'
import { Etiqueta, MOLDE, Traco, type Regiao } from '../VisorSvg'
import type { PlanoTela } from '../planejarSozinho'
import type { CtxPlano, Implante, Opcoes } from './Fratura'

type P = Record<string, Vec>

/** O que a ferramenta devolve ao planejar sobre um osso inteiro (lado são ou fraturado reduzido). */
export interface PlanoOsso {
  /** pontos do molde (as chaves do implante da ferramenta) */
  impl: P
  opcoes: Opcoes
  escolhas: Escolha[]
  avisos?: string[]
  resumo: Medida[]
}

export interface Planejador {
  /** marcos do osso que têm par no outro lado (chave + 'C') */
  chaves: string[]
  /** o lado fraturado na posição reduzida (reserva): os marcos movidos e a frase do porquê */
  reduzir: (p: P, mmPx: number, o: Opcoes) => { p: P; escolha: Escolha; resumo?: Medida }
  /** o implante sobre um osso inteiro; `sao` = o osso é o do outro lado (intacto) */
  planejar: (q: P, mmPx: number, o: Opcoes, sao: boolean, ctx: CtxPlano) => PlanoOsso | null
  /** opções vistas do outro lado (ex.: o lado lateral da imagem troca) */
  opcoesSao?: (o: Opcoes) => Opcoes
  /** desenho "hoje (branco tracejado) × reduzido (âmbar tracejado)" */
  reducao?: (hoje: P, red: P, k: number, mmPx: number) => ReactNode
  /** rótulo do molde do lado são: onde escrever "molde do lado são" */
  rotuloSao?: (q: P) => Vec
  /** fonte de "planeja-se do lado bom" para este osso */
  fonteLadoBom?: string
  /** marcos só do lado fraturado levados ao lado são pelo mesmo bloco rígido (ex.: a altura do traço) */
  levar?: string[]
}

export const chaveC = (k: string) => `${k}C`

/** Os marcos do lado são postos nos nomes do lado fraturado (o molde da ferramenta desenha nele sem mudar nada). */
export function remapSao(p: P, chaves: string[]): P {
  const r: P = { ...p }
  for (const k of chaves) if (p[chaveC(k)]) r[k] = p[chaveC(k)]
  return r
}

export function estadoOutroLado(p: P, chaves: string[], ctx: CtxPlano): EstadoLadoBom {
  return ctx.outro ? ladoBomNaImagem(chaves.map((k) => p[chaveC(k)]), ctx.largura, ctx.altura) : 'ausente'
}

/** escala do plano: a medida da pessoa ou, sem ela, a de exemplo (rotulada) */
function escalaPlano(_mmPx: number, ctx: CtxPlano): string | undefined {
  return ctx.medido ? undefined : 'Escala de exemplo, não medida: tamanhos ilustrativos. Calibre para medir.'
}

export function Seta({ a, b, k, cor }: { a: Vec; b: Vec; k: number; cor: string }) {
  const d = dist(a, b)
  if (!(d > 6 * k)) return null
  const u = vec((b.x - a.x) / d, (b.y - a.y) / d), n = vec(-u.y, u.x), base = soma(b, esc(u, -7 * k))
  return <><Traco a={a} b={base} k={k} cor={cor} larg={1.6} />
    <path d={`M${b.x},${b.y}L${base.x + n.x * 4 * k},${base.y + n.y * 4 * k}L${base.x - n.x * 4 * k},${base.y - n.y * 4 * k}Z`} fill={cor} /></>
}

/** Uma reta "hoje" (branco tracejado) e a mesma "reduzida" (âmbar tracejado), com a seta entre os meios. */
export function HojeReduzido({ a, b, ra, rb, k, rot = 'reduzido' }: { a: Vec; b: Vec; ra: Vec; rb: Vec; k: number; rot?: string }) {
  const m = vec((a.x + b.x) / 2, (a.y + b.y) / 2), rm = vec((ra.x + rb.x) / 2, (ra.y + rb.y) / 2)
  return <g style={{ pointerEvents: 'none' }}>
    <Traco a={a} b={b} k={k} cor="#fff" larg={1.3} tracejado />
    <Traco a={ra} b={rb} k={k} cor={MOLDE.ambar} larg={1.5} tracejado />
    <Seta a={m} b={rm} k={k} cor={MOLDE.ambar} />
    <Etiqueta referencia={null} p={vec(rb.x + 8 * k, rb.y + 4 * k)} k={k} cor={MOLDE.ambar}>{rot}</Etiqueta>
  </g>
}

/** Os pontos do molde no lado são (recalculados: o plano é determinístico pelos marcos). */
function implSao(pl: Planejador, p: P, mmPx: number, o: Opcoes, ctx: CtxPlano): { q: P; r: PlanoOsso } | null {
  const q = remapSao(p, pl.chaves)
  if (pl.levar?.length) {
    const red = pl.reduzir(p, mmPx, o).p
    const T = ajusteRigido(pl.chaves.map((k) => red[k]), pl.chaves.map((k) => p[chaveC(k)]))
    for (const k of pl.levar) if (red[k]) q[k] = T(red[k])
  }
  const r = pl.planejar(q, mmPx, pl.opcoesSao ? pl.opcoesSao(o) : o, true, ctx)
  return r ? { q: { ...q, ...r.impl }, r } : null
}

/**
 * Liga o "Planejar sozinho" ao molde da ferramenta, com o lado são, a reserva reduzida e o "Levar ao fraturado".
 * `focoTudo`: a vista quando o molde está no lado são (os dois lados).
 */
export function comPlanejar(impl: Implante, pl: Planejador, focoTudo?: Regiao): Implante {
  const ctx0 = (o: Opcoes): CtxPlano => ({ escolha: {}, medido: true, propria: false, outro: !!o.ladoBom })
  const reduzido = (p: P, mmPx: number, o: Opcoes) => (o.reducao ? pl.reduzir(p, mmPx, o).p : p)
  const oSao = (o: Opcoes) => (pl.opcoesSao ? pl.opcoesSao(o) : o)
  const soSao = (o: Opcoes) => !!o.ladoBom && !o.espelhar
  return {
    ...impl,
    focoLadoBom: focoTudo ?? impl.focoLadoBom,
    ocultos: (o) => (soSao(o) ? [...impl.marcos] : impl.ocultos?.(o) ?? []),
    controles: (o, set, p, mmPx) => <>
      {!!o.ladoBom && <SegP cheio pergunta="Onde mostrar o molde?" opcoes={[{ v: 0, r: 'Só o lado são' }, { v: 1, r: 'Levar ao fraturado' }]} valor={o.espelhar ? 1 : 0} aoMudar={(v) => set({ ...o, espelhar: v, reducao: v ? 1 : o.reducao })} />}
      {(o.reducaoPlano === 1) && !soSao(o) && <SegP cheio pergunta="O osso fica como está ou reduzido?" opcoes={[{ v: 0, r: 'Como está' }, { v: 1, r: 'Reduzido' }]} valor={o.reducao ? 1 : 0} aoMudar={(v) => set({ ...o, reducao: v })} />}
      {impl.controles(o, set, soSao(o) ? remapSao(p, pl.chaves) : reduzido(p, mmPx, o), mmPx)}
    </>,
    planejar: (p, mmPx, o, ctx) => {
      if (!Number.isFinite(mmPx)) return null
      const estado = estadoOutroLado(p, pl.chaves, ctx)
      const fonte = pl.fonteLadoBom ?? null
      const red = pl.reduzir(p, mmPx, o)
      if (estado === 'ok') {
        const s = implSao(pl, p, mmPx, o, ctx)
        if (!s) return null
        // o molde do lado são no fraturado: um bloco rígido espelhado pelos mesmos marcos (o fraturado já reduzido)
        const T = ajusteRigido(pl.chaves.map((k) => p[chaveC(k)]), pl.chaves.map((k) => red.p[k]))
        const pontos = Object.fromEntries(Object.entries(s.r.impl).map(([k, v]) => [k, T(v)]))
        return {
          pontos, opcoes: { ...o, ...s.r.opcoes, ladoBom: 1, espelhar: 0, reserva: 0, reducao: 1, reducaoPlano: 1 },
          escolhas: [{ rot: 'Molde', valor: 'medido no lado são', fonte, regra: 'planeja-se do lado bom (Tales): o molde é feito no lado são; "Levar ao fraturado" põe o mesmo molde, espelhado, no fraturado reduzido (a mesma escala na mesma imagem)' }, ...s.r.escolhas],
          avisos: s.r.avisos ?? [], resumo: s.r.resumo, escala: escalaPlano(mmPx, ctx),
        } satisfies PlanoTela
      }
      const r = pl.planejar(red.p, mmPx, o, false, ctx)
      if (!r) return null
      return {
        pontos: r.impl, opcoes: { ...o, ...r.opcoes, ladoBom: 0, espelhar: 0, reserva: 1, reducao: 1, reducaoPlano: 1 },
        escolhas: [{ rot: 'Molde', valor: 'reserva: lado fraturado reduzido', fonte, regra: `o outro lado ${estado === 'cortado' ? 'está cortado na imagem' : 'não está na imagem (ou não foi marcado)'}: o molde vai na posição reduzida do próprio lado fraturado` },
          red.escolha, ...r.escolhas],
        avisos: [avisoReserva(estado) ?? '', ...(r.avisos ?? [])].filter(Boolean), resumo: [...r.resumo, ...(red.resumo ? [red.resumo] : [])], escala: escalaPlano(mmPx, ctx),
      } satisfies PlanoTela
    },
    desenho: (p, mmPx, k, o) => {
      const sao = o.ladoBom ? implSao(pl, p, mmPx, o, ctx0(o)) : null
      const moldeSao = sao && <g style={{ pointerEvents: 'none' }}>
        {impl.desenho(sao.q, mmPx, k, oSao(o))}
        {pl.rotuloSao && <Etiqueta referencia={null} p={pl.rotuloSao(sao.q)} k={k} cor={MOLDE.ambar}>molde do lado são</Etiqueta>}
      </g>
      if (soSao(o)) return moldeSao
      const pr = reduzido(p, mmPx, o)
      return <>
        {o.reducao && pl.reducao ? pl.reducao(p, pr, k, mmPx) : null}
        {moldeSao}
        {impl.desenho(pr, mmPx, k, o)}
        {(!!o.ladoBom || !!o.reserva) && pl.rotuloSao && <Etiqueta referencia={null} p={sub(pl.rotuloSao(pr), vec(0, -18 * k))} k={k} cor={MOLDE.ambar}>{o.ladoBom ? 'molde do lado são, espelhado' : 'reserva: lado fraturado reduzido'}</Etiqueta>}
      </>
    },
    medidas: (p, mmPx, o) => {
      if (soSao(o)) { const s = implSao(pl, p, mmPx, o, ctx0(o)); return s ? impl.medidas(s.q, mmPx, oSao(o)) : impl.medidas(p, mmPx, o) }
      return impl.medidas(reduzido(p, mmPx, o), mmPx, o)
    },
    aviso: impl.aviso && ((p, mmPx, o) => {
      if (soSao(o)) { const s = implSao(pl, p, mmPx, o, ctx0(o)); return s ? impl.aviso!(s.q, mmPx, oSao(o)) : null }
      return impl.aviso!(reduzido(p, mmPx, o), mmPx, o)
    }),
  }
}

/** Escolha de "redução" sem número de livro. */
export const escolhaReducao = (valor: string, regra: string): Escolha => ({ rot: 'Redução', valor, fonte: null, regra: `${regra} (regra do Tales: planejar no reduzido; a construção é ${SEM_FONTE})` })
/** soma de vetor (atalho do desenho) */
export const mais = (a: Vec, b: Vec) => soma(a, b)
export type { P as Pontos }
