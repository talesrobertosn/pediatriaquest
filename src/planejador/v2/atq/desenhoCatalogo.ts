import { fatorEscala } from '../../nucleo/geometria'
import { catalogoDo } from '../../nucleo/implantes/catalogo'
import { moldeCatalogo } from '../../nucleo/implantes/catalogo/molde'
import { avaliar } from '../../nucleo/plano'
import { desenhar as desenharPlano } from '../../ui/desenho'

/** Mesmo caminho para o visor e as exportações. Em modo catálogo, remove os genéricos e a redução simulada. */
export function desenhar(...args: Parameters<typeof desenharPlano>) {
  const [ctx, imagem, dims, matriz, dpr, p, , op, estilo] = args
  if (!catalogoDo(p)) return desenharPlano(...args)
  const base = { ...p, haste: undefined, cupula: undefined }
  const resultado = desenharPlano(ctx, imagem, dims, matriz, dpr, base, avaliar(base), { ...op, camada: 'original', selecionado: undefined }, estilo)
  if (op.camada === 'original') return resultado
  const { segmentos, arcos } = moldeCatalogo(p)
  ctx.save()
  const z = fatorEscala(matriz)
  ctx.setTransform(matriz.a * dpr, matriz.b * dpr, matriz.c * dpr, matriz.d * dpr, matriz.e * dpr, matriz.f * dpr)
  ctx.beginPath(); ctx.rect(0, 0, dims.w, dims.h); ctx.clip()
  const traco = (cor: string) => {
    ctx.lineWidth = 4 / z; ctx.strokeStyle = '#18242d'; ctx.stroke()
    ctx.lineWidth = 2 / z; ctx.strokeStyle = cor; ctx.stroke()
  }
  for (const a of arcos) {
    ctx.beginPath()
    ctx.arc(a.p.x, a.p.y, a.raio, a.inicio, a.fim)
    traco(a.tipo === 'cabeça' ? '#fff' : a.tipo === 'inserto' ? '#b8ef95' : '#65e9ff')
  }
  for (const { a, b, tipo } of segmentos) {
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
    const cor = tipo === 'face' ? '#65e9ff' : tipo === 'offset' ? '#f69cd6' : '#ffda72'
    traco(cor)
    if (tipo === 'comprimento' || tipo === 'face') {
      const q = tipo === 'face' ? a : b
      ctx.beginPath(); ctx.arc(q.x, q.y, 5 / z, 0, 2 * Math.PI); traco(cor)
    }
  }
  ctx.restore()
  return resultado
}
