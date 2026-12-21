import { dist, esc, medio, ponto, soma, sub, unit, type Vec } from '../geometria'
import { amostrar, type Cinza } from './cinza'
import { LIMIAR_ALTA, LIMIAR_MEDIA, type MarcoSugerido } from './contrato'

// Parâmetros de processamento da imagem em frações do raio da cabeça.
// Regra do modelo, sem fonte. Não são limites clínicos.
function borda(im: Cinza, semente: Vec, dentro: Vec, raio: number): Vec | null {
  const tangente = { x: -dentro.y, y: dentro.x }
  const passo = raio / 40
  const perfil = (j: number) => {
    const base = soma(semente, esc(tangente, j * 2 * passo))
    const ler = (i: number) => {
      const p = soma(base, esc(dentro, i * passo))
      return amostrar(im, p.x, p.y)
    }
    // Gradiente orientado. O interior do osso deve ser mais claro.
    const valores = Array.from({ length: 25 }, (_, k) => ler(k - 12))
    if (!valores.every(Number.isFinite)) return null
    const picos = Array.from({ length: 19 }, (_, k) => ({
      i: k - 9,
      contraste: (valores[k+4] - valores[k+2] + valores[k+6] - valores[k]) / 2,
    })).sort((a, b) => b.contraste - a.contraste)
    const melhor = picos[0]
    if (melhor.contraste < 0.045 || Math.abs(melhor.i) > 6) return null
    if (picos.some(p => Math.abs(p.i - melhor.i) > 4 && p.contraste > melhor.contraste * 0.8)) return null
    return melhor.i
  }
  const picos = [-2,-1,0,1,2].map(perfil)
  const centro = picos[2]
  if (centro === null || picos.filter(i => i !== null && Math.abs(i - centro) <= 2).length < 5) return null
  return soma(semente, esc(dentro, centro * passo))
}

/** Pelve AP após a fusão da cabeça e do eixo. O atlas só delimita a busca.
 * A evidência de um lado nunca é transferida para o outro. */
export function conferirFemurProximal(im: Cinza, marcos: MarcoSugerido[], votos: Record<string, { n: number }>): MarcoSugerido[] {
  const porId = new Map(marcos.map(m => [m.id, m]))
  const alterados = new Map<string, MarcoSugerido>()
  for (const lado of ['', 'C']) {
    const obter = (id: string) => porId.get(id)?.p
    const sup = 'colo' + lado + 'A', inf = 'colo' + lado + 'B'
    if (!porId.has(sup) || !porId.has(inf)) continue
    const ids = [sup, inf, 'pontaTroc' + lado, ...(lado ? [] : ['trocMenor', 'calcar', 'calcarA', 'calcarB'])]
    for (const id of ids) {
      if (porId.has(id)) alterados.set(id, { id, p: null, confianca: 0, motivo: 'Borda incerta. Marque você.' })
    }
    const ancoras = ['cabeca', 'diaf'].flatMap(nome => ['A', 'B'].map(letra => nome + lado + letra))
    if (!ancoras.every(id => (porId.get(id)?.confianca ?? 0) >= LIMIAR_ALTA)) continue
    const [a,b,c,d] = ancoras.map(obter)
    if (!a || !b || !c || !d) continue
    const r = dist(a,b) / 2
    if (!(r >= 10 && dist(c,d) >= r)) continue
    const centro = medio(a,b), eixo = unit(sub(d,c))
    const normal = { x: eixo.y, y: -eixo.x }
    const proj = ponto(sub(c,centro),normal)
    if (!(Math.abs(proj) > r)) continue
    const lateral = esc(normal, Math.sign(proj))
    const confirmar = (id: string, direcao: Vec) => {
      // Com apenas uma ou duas propostas a mediana não rejeita um caso deslocado.
      if (!(votos[id]?.n >= 3)) return
      const s = obter(id)
      if (!s || ponto(sub(s,centro),lateral) <= 0 || dist(s,centro) < r) return
      const p = borda(im, s, direcao, r)
      if (p) alterados.set(id, { id, p, confianca: LIMIAR_MEDIA, motivo: 'Borda na imagem perto da previsão do atlas. Confira.' })
    }
    const u = obter(sup), v = obter(inf)
    if (u && v && ponto(sub(v,u), eixo) > 0 && ponto(sub(u,v), lateral) > 0) {
      const n = unit(sub(v,u))
      confirmar(sup, n)
      confirmar(inf, esc(n,-1))
      if (!lado) {
        confirmar('calcar', esc(n,-1))
        confirmar('calcarA', esc(n,-1))
        confirmar('calcarB', lateral)
      }
    }
    confirmar('pontaTroc' + lado, eixo)
    if (!lado) confirmar('trocMenor', lateral)
  }
  return marcos.map(m => alterados.get(m.id) ?? m)
}
