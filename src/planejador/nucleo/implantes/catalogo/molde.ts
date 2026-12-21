import { dist, radianos, type Vec } from '../../geometria'
import { lagrimas } from '../../plano'
import { resolver, type PlanoComCatalogo, type Peca } from './index'

interface Segmento { a: Vec; b: Vec; tipo: 'comprimento' | 'largura' | 'offset' | 'colo' | 'face' }
interface Arco { p: Vec; raio: number; inicio: number; fim: number; tipo: Peca }
export interface DesenhoCatalogo { segmentos: Segmento[]; arcos: Arco[] }

export function escalaDisponivel(p: PlanoComCatalogo) {
  const c = p.calibracao
  return ['esfera', 'cabeca-protese', 'distancia-conhecida', 'dicom-calibrado-no-paciente'].includes(c.metodo) && !/hip[oó]t|fresa|escala (de exemplo|estimada)/i.test(c.descricao) && c.mmPorPx > 0 && Number.isFinite(c.mmPorPx)
}

/**
 * Referências dimensionais em AP. O plano fornece apenas posição, lado, rotações e escala.
 * Não há contorno paramétrico, calcar ou nível de osteotomia deduzido de números de catálogo.
 */
export function moldeCatalogo(p: PlanoComCatalogo): DesenhoCatalogo {
  const segmentos: Segmento[] = [], arcos: Arco[] = []
  const selecao = p.catalogoAtq
  if (!selecao || !escalaDisponivel(p)) return { segmentos, arcos }
  const k = p.calibracao.mmPorPx, medial = p.lado === 'D' ? 1 : -1
  const h = resolver('haste', selecao.haste), pose = p.haste
  if (h && pose && !h.linha.revisaoPendente) {
    const t = h.tamanho
    const a = radianos(pose.angulo), c = Math.cos(a), s = Math.sin(a)
    const ponto = (x: number, y: number) => ({
      x: pose.origem.x + (medial * c * x - s * y) / k,
      y: pose.origem.y + (medial * s * x + c * y) / k,
    })
    const L = t.comprimentoMm, proximal = t.larguraProximalMm, distal = t.larguraDistalMm
    if (L) segmentos.push({ tipo: 'comprimento', a: ponto(0, 0), b: ponto(0, L) })
    if (proximal) segmentos.push({ tipo: 'largura', a: ponto(-proximal / 2, 0), b: ponto(proximal / 2, 0) })
    if (L && distal) segmentos.push({ tipo: 'largura', a: ponto(-distal / 2, L), b: ponto(distal / 2, L) })
    if (t.offsetMm != null) {
      const y = -(t.alturaColoMm ?? t.offsetVerticalMm ?? 0)
      segmentos.push({ tipo: 'offset', a: ponto(0, y), b: ponto(t.offsetMm, y) })
      // Apenas quando o fabricante também indica a referência vertical, a direção e o comprimento.
      if (y !== 0 && t.comprimentoColoMm && t.anguloColoDiafiseGraus) {
        const ang = radianos(t.anguloColoDiafiseGraus)
        segmentos.push({ tipo: 'colo', a: ponto(t.offsetMm, y),
          b: ponto(t.offsetMm - Math.sin(ang) * t.comprimentoColoMm, y - Math.cos(ang) * t.comprimentoColoMm) })
      }
    }
  }
  if (p.cupula) {
    const { LD, LE } = lagrimas(p.marcos)
    const base = LD && LE ? Math.atan2(LE.y - LD.y, LE.x - LD.x) : 0
    const inicio = Math.PI + base + medial * radianos(p.cupula.inclinacao)
    const centro = p.cupula.centro
    for (const tipo of ['cúpula', 'inserto', 'cabeça'] as const) {
      const t = resolver(tipo, selecao[tipo])?.tamanho
      if (!t) continue
      // Diâmetros concêntricos no centro de referência acetabular, sem simular a redução.
      const d = tipo === 'cabeça' ? t.diametroMm : t.diametroExternoMm
      if (!d) continue
      const raio = d / (2 * k)
      arcos.push({ tipo, p: centro, raio, inicio, fim: inicio + (tipo === 'cabeça' ? 2 : 1) * Math.PI })
      if (tipo === 'inserto' && t.diametroInternoMm) arcos.push({ tipo, p: centro, raio: t.diametroInternoMm / (2 * k), inicio, fim: inicio + Math.PI })
      if (tipo === 'cúpula') {
        const ponta = (r: number) => ({ x: centro.x + r * Math.cos(inicio), y: centro.y + r * Math.sin(inicio) })
        segmentos.push({ tipo: 'face', a: ponta(raio), b: ponta(-raio) })
      }
    }
  }
  return { segmentos, arcos }
}

export function alvoCatalogo(p: PlanoComCatalogo, toque: Vec, tolerancia: number) {
  const { segmentos, arcos } = moldeCatalogo(p)
  for (const { a, b, tipo } of segmentos) {
    if (tipo === 'comprimento' && dist(b, toque) <= tolerancia) return 'haste.alca'
    if (tipo === 'face' && dist(a, toque) <= tolerancia) return 'cupula.alca'
  }
  if (arcos.some(({ p, raio }) => dist(p, toque) <= raio + tolerancia)) return 'cupula'
  for (const { a, b, tipo } of segmentos) {
    const dx = b.x - a.x, dy = b.y - a.y
    const t = Math.min(1, Math.max(0, ((toque.x - a.x) * dx + (toque.y - a.y) * dy) / (dx ** 2 + dy ** 2 || 1)))
    if (dist({ x: a.x + t * dx, y: a.y + t * dy }, toque) <= tolerancia) return tipo === 'face' ? 'cupula' : 'haste'
  }
}

/** Verifica os traços reais da seleção, sem recorrer às dimensões do modelo genérico. */
export function catalogoForaDaImagem(p: PlanoComCatalogo, w: number, h: number) {
  const fora = (q: Vec) => q.x < 0 || q.x > w || q.y < 0 || q.y > h
  const { segmentos, arcos } = moldeCatalogo(p)
  if (segmentos.some(s => fora(s.a) || fora(s.b))) return true
  for (const arco of arcos) {
    const passo = Math.PI / 2
    const angulos = [arco.inicio, arco.fim]
    for (let i = 0; i <= 4; i++) {
      const a = (Math.ceil(arco.inicio / passo) + i) * passo
      if (a <= arco.fim) angulos.push(a)
    }
    if (angulos.some(a => fora({ x: arco.p.x + arco.raio * Math.cos(a), y: arco.p.y + arco.raio * Math.sin(a) }))) return true
  }
  return false
}
