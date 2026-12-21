import type { Vec } from '../geometria'
import { amostrar, type Preparada } from './cinza'
import { LIMIAR_MEDIA, type MarcoSugerido } from './contrato'

// Filtros de imagem em coordenadas do próprio atlas. Regra do modelo, sem fonte.
// Não interpretam o tamanho da interlinha como normal ou patológico.
function interlinha(alvo: Preparada, a: Vec, b: Vec, c: Vec, d: Vec) {
  const nivel = alvo.niveis[alvo.niveis.length - 1]
  if (!nivel) return null
  const largura = Math.hypot(b.x - a.x, b.y - a.y)
  if (!(largura * nivel.f >= 40)) return null
  const ux = (b.x - a.x) / largura, uy = (b.y - a.y) / largura
  // Normal que aponta para o tálus também na imagem espelhada.
  const nx = -uy * Math.sign(ux), ny = Math.abs(ux)
  const altura = (p: Vec) => (p.x - a.x) * nx + (p.y - a.y) * ny
  const aoLongo = (p: Vec) => (p.x - a.x) * ux + (p.y - a.y) * uy
  const lat = altura(c), med = altura(d)
  if (!(lat > 0 && med > 0 && aoLongo(d) > aoLongo(c))) return null

  // Entre plafond e domo deve haver uma faixa mais escura que as duas
  // superfícies vizinhas. Exigir contraste em mais da metade dos perfis.
  let escuros = 0
  for (let i = 2; i <= 8; i++) {
    const t = i / 10
    const x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y)
    const ler = (h: number) => amostrar(nivel.im, (x + h * nx) * nivel.f, (y + h * ny) * nivel.f)
    const vao = lat + t * (med - lat)
    const contraste = Math.min(ler(-0.04 * largura), ler(vao + 0.04 * largura)) - ler(vao / 2)
    if (contraste >= 0.5) escuros++
  }
  if (escuros < 4) return null
  const pontaValida = (p: Vec, lateral: boolean) => altura(p) > Math.max(lat, med) &&
    (lateral ? aoLongo(p) < 0 : aoLongo(p) > largura)
  return { linhasCoerentes: Math.max(lat, med) <= 2 * Math.min(lat, med), pontaValida }
}

/** Nunca cria uma posição nova. Cada sugestão precisa de confirmação local
 * do atlas e apoio de outros marcos. Incisura e espaços claros ficam manuais. */
export function conferirTornozelo(alvo: Preparada, marcos: MarcoSugerido[], escore: number): MarcoSugerido[] {
  const aceitos = new Set<string>()
  const mapa = new Map(marcos.map(m => [m.id, m]))
  const obter = (id: string) => mapa.get(id)?.p
  const confirmado = (id: string) => !!obter(id) && (mapa.get(id)?.confianca ?? 0) >= LIMIAR_MEDIA
  const a = obter('plafondA'), b = obter('plafondB'), c = obter('domoA'), d = obter('domoB')
  const faixa = escore >= 0.45 && a && b && c && d && interlinha(alvo, a, b, c, d)
  if (faixa) {
    const pontas = [['A', 'malLat'], ['B', 'malMed']].filter(([lado, id]) => {
      const p = obter(id)
      return p && confirmado(id) && faixa.pontaValida(p, lado === 'A')
    })
    for (const [lado, mal] of pontas) {
      const teto = 'plafond' + lado, domo = 'domo' + lado
      if (confirmado(teto) || confirmado(domo) || pontas.length === 2) aceitos.add(mal)
      if (faixa.linhasCoerentes && confirmado(teto) && confirmado(domo)) {
        aceitos.add(teto)
        aceitos.add(domo)
      }
    }
  }
  return marcos.map(m => aceitos.has(m.id)
    ? { ...m, confianca: LIMIAR_MEDIA, motivo: 'Encaixe no atlas e contraste da interlinha. Confira.' }
    : { id: m.id, p: null, confianca: 0, motivo: 'Marque você na radiografia.' })
}
