import * as THREE from 'three'

type Base = { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 }
type P = THREE.Vector2
type Aresta = [P, P]

/** A geometria do atlas pode ser indexada ou uma lista de triângulos. Cada face que cruza
 * o plano contribui com um segmento para o contorno da ressecção real da malha. */
export function secaoTibial(tibia: THREE.Mesh, origem: THREE.Vector3, base: Base): Aresta[] {
  tibia.updateWorldMatrix(true, false)
  const { index, attributes } = tibia.geometry
  const vs = Array.from({ length: attributes.position.count }, (_, i) => {
    const p = new THREE.Vector3().fromBufferAttribute(attributes.position, i).applyMatrix4(tibia.matrixWorld).sub(origem)
    return new THREE.Vector3(p.dot(base.x), p.dot(base.y), p.dot(base.z))
  })
  const segmentos: Aresta[] = []
  for (let i = 0; i < (index?.count ?? vs.length); i += 3) {
    const pontos: P[] = []
    for (let j = 0; j < 3; j++) {
      const a = vs[index ? index.getX(i + j) : i + j]
      const k = i + (j + 1) % 3
      const b = vs[index ? index.getX(k) : k]
      if ((a.y > 0) === (b.y > 0)) continue
      const t = a.y / (a.y - b.y)
      pontos.push(new THREE.Vector2(a.x + t * (b.x - a.x), a.z + t * (b.z - a.z)))
    }
    if (pontos.length === 2 && !pontos[0].equals(pontos[1])) segmentos.push([pontos[0], pontos[1]])
  }
  return segmentos
}

/** Envoltória conservadora das duas peças no plano do corte. As malhas são lidas
 * uma única vez, em coordenadas locais, antes de qualquer pose. */
function envoltoria(ps: P[]) {
  const lado = (lista: P[]) => {
    const pilha: P[] = []
    for (const p of lista) {
      while (pilha.length >= 2) {
        const a = pilha[pilha.length - 2], b = pilha[pilha.length - 1]
        if ((b.x - a.x) * (p.y - a.y) > (b.y - a.y) * (p.x - a.x)) break
        pilha.pop()
      }
      pilha.push(p)
    }
    pilha.pop()
    return pilha
  }
  ps.sort((a, b) => a.x - b.x || a.y - b.y)
  return [...lado(ps), ...lado(ps.reverse())]
}

const cache = new WeakMap<THREE.Object3D, { perfil: P[]; altura: number }>()
export function perfilLocal(peca: THREE.Object3D) {
  const anterior = cache.get(peca)
  if (anterior) return anterior
  const pontos: P[] = []
  let min = Infinity, max = -Infinity
  peca.updateWorldMatrix(true, true)
  const inv = peca.matrixWorld.clone().invert()
  peca.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return
    const pos = o.geometry.getAttribute('position')
    const local = inv.clone().multiply(o.matrixWorld)
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(local)
      pontos.push(new THREE.Vector2(p.x, p.z))
      min = Math.min(min, p.y)
      max = Math.max(max, p.y)
    }
  })
  const dados = { perfil: envoltoria(pontos), altura: max - min }
  cache.set(peca, dados)
  return dados
}

/** Distância da origem à primeira borda, em múltiplos do vetor d. */
function limite(d: P, segmentos: Aresta[]) {
  let t = Infinity
  for (const [a, b] of segmentos) {
    const den = d.x * (b.y - a.y) - d.y * (b.x - a.x)
    if (!den) continue
    const u = a.cross(d) / den
    if (u < 0 || u > 1) continue
    const r = a.cross(b) / den
    if (r > 0) t = Math.min(t, r)
  }
  return t
}

export function ajustarBandeja(secao: Aresta[], bandeja: THREE.Object3D, inserto: THREE.Object3D) {
  if (!secao.length) return null
  const caixa = new THREE.Box2().setFromPoints(secao.flat())
  // Um plano tangente pode deixar apenas ruído da transformação de coordenadas.
  const dimensoes = caixa.getSize(new THREE.Vector2())
  if (Math.min(dimensoes.x, dimensoes.y) <= Math.sqrt(Number.EPSILON)) return null
  const meio = caixa.getCenter(new THREE.Vector2())
  const perfil = envoltoria([...perfilLocal(bandeja).perfil, ...perfilLocal(inserto).perfil])
  if (perfil.length < 3) return null
  const borda = perfil.map((p, i): Aresta => [p, perfil[(i + 1) % perfil.length]])
  const escalaEm = (centro: P, anterior = 0) => {
    const osso = secao.map(([a, b]): Aresta => [a.clone().sub(centro), b.clone().sub(centro)])
    // Fora do contorno (inclusive em cortes tangentes), não simular apoio.
    const cruzamentos = osso.filter(([a, b]) => (a.y > 0) !== (b.y > 0) && a.cross(b) / (b.y - a.y) > 0)
    if (!(cruzamentos.length % 2)) return 0
    // Contato entre dois polígonos ocorre em vértice de um contra aresta do outro.
    // Testar também as reentrâncias do osso evita o excesso de cobertura nos cantos.
    let escala = Infinity
    for (const p of perfil) {
      escala = Math.min(escala, limite(p, osso))
      if (escala <= anterior) return 0
    }
    for (const [a, b] of osso) {
      escala = Math.min(escala, 1 / limite(a, borda), 1 / limite(b, borda))
      if (escala <= anterior) return 0
    }
    return Number.isFinite(escala) ? escala : 0
  }
  let escala = escalaEm(meio)
  if (!(escala > 0)) return null
  // A seção do atlas é assimétrica. Procurar maior cobertura por translação,
  // sem rodar a peça nem modificar a proporção. Passos numéricos, sem valor clínico.
  for (let passo = 1 / 4; passo >= 1 / 128; passo /= 2) {
    const inicial = meio.clone()
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      if (!i && !j) continue
      const q = new THREE.Vector2(inicial.x + i * passo * dimensoes.x, inicial.y + j * passo * dimensoes.y)
      const s = escalaEm(q, escala)
      if (s > escala) { escala = s; meio.copy(q) }
    }
  }
  return { escala, meio, largura: dimensoes.x }
}
