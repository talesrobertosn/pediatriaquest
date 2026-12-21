import { worldToPlane, type ProbeFrame } from '../motor/probe'
import { planeToPixel, type ImageView } from '../motor/simulate'
import type { Vec3 } from '../motor/math'
import { classificarGraf, type LinhasDeGraf } from '../regioes/quadril-bebe/modelo'

/** Quanto os três pontos de Graf podem sair do plano da imagem (mm) e quanto a linha de base pode inclinar (graus). */
const FORA_MAXIMO_MM = 2.5
const INCLINACAO_MAXIMA = 10

type QuadroMinimo = Pick<ProbeFrame, 'origin' | 'beam' | 'lateral' | 'elevation'>

/**
 * O plano padrão de Graf (Etapa B, 04/12/2026): a borda do teto, a borda inferior do ílio e o lábio no plano da
 * imagem, com o ílio paralelo ao transdutor. Fora dele, os ângulos não valem (é o erro clássico do exame).
 */
export function noPlanoDeGraf(g: LinhasDeGraf, q: QuadroMinimo): boolean {
  const fora = [g.borda, g.inferior, g.labio].map((p) => Math.abs(worldToPlane(q as ProbeFrame, p).off))
  const senoBase = Math.abs(g.base[0] * q.beam[0] + g.base[1] * q.beam[1] + g.base[2] * q.beam[2])
  return Math.max(...fora) <= FORA_MAXIMO_MM && senoBase <= Math.sin((INCLINACAO_MAXIMA * Math.PI) / 180)
}

/**
 * Desenha as linhas de Graf sobre a imagem: a de base (o ílio), a do teto ósseo e a do teto cartilaginoso, com os
 * ângulos e o tipo. `px`: pixels da tela por pixel da imagem. Fora do plano padrão, só o aviso.
 */
export function desenharLinhasDeGraf(ctx: CanvasRenderingContext2D, g: LinhasDeGraf, q: QuadroMinimo, v: ImageView, px: number, dpr: number, fonte: number, H: number): void {
  const pt = (p: Vec3) => {
    const { a, d } = worldToPlane(q as ProbeFrame, p)
    const r = planeToPixel(v, a, d)
    return { x: r.x * px, y: r.y * px }
  }
  const mais = (p: Vec3, dir: Vec3, k: number): Vec3 => [p[0] + dir[0] * k, p[1] + dir[1] * k, p[2] + dir[2] * k]
  const unit = (a: Vec3, b: Vec3): Vec3 => { const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l] }
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const escrever = (t: string, x: number, y: number, cor: string) => {
    ctx.lineWidth = Math.max(2, fonte * 0.3)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)'
    ctx.strokeText(t, x, y)
    ctx.fillStyle = cor
    ctx.fillText(t, x, y)
  }
  if (!noPlanoDeGraf(g, q)) {
    ctx.font = `600 ${Math.round(fonte * 0.95)}px system-ui, sans-serif`
    escrever('Graf: ache o plano padrão (ílio reto, borda inferior do ílio e lábio)', 10 * dpr, H - fonte * 1.2, '#ffd166')
    ctx.restore()
    return
  }
  const linha = (de: Vec3, ate: Vec3, cor: string, tracejada = false) => {
    const a = pt(de), b = pt(ate)
    ctx.setLineDash(tracejada ? [7 * dpr, 5 * dpr] : [])
    ctx.lineWidth = Math.max(3, dpr * 2.6)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    ctx.lineWidth = Math.max(1.5, dpr * 1.4)
    ctx.strokeStyle = cor
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
  }
  const AMARELO = '#ffd166', VERDE = '#7cf2dc', ROSA = '#ff9ec0'
  // A linha de base corre ao longo do ílio, para os dois lados da borda.
  linha(mais(g.borda, g.base, -16), mais(g.borda, g.base, 24), AMARELO, true)
  const dTeto = unit(g.inferior, g.borda)
  linha(mais(g.inferior, dTeto, -3), mais(g.borda, dTeto, 5), VERDE)
  const dCart = unit(g.borda, g.labio)
  linha(g.borda, mais(g.labio, dCart, 5), ROSA)
  // Os pontos: a borda, a borda inferior e o centro do lábio.
  for (const p of [g.borda, g.inferior, g.labio]) {
    const c = pt(p)
    ctx.setLineDash([])
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2.5, 2.4 * dpr), 0, Math.PI * 2); ctx.fill()
  }
  const tipo = classificarGraf(g.alfa, g.beta)
  ctx.font = `700 ${Math.round(fonte * 1.05)}px system-ui, sans-serif`
  const y0 = H - fonte * 3.1
  escrever(`α ${Math.round(g.alfa)}°`, 10 * dpr, y0, VERDE)
  const wA = ctx.measureText(`α ${Math.round(g.alfa)}°`).width
  escrever(`β ${Math.round(g.beta)}°`, 10 * dpr + wA + fonte, y0, ROSA)
  ctx.font = `600 ${Math.round(fonte * 0.95)}px system-ui, sans-serif`
  escrever(`${tipo} · linha de base tracejada`, 10 * dpr, y0 + fonte * 1.5, '#ffffff')
  ctx.restore()
}
