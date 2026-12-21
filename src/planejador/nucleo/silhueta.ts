import { dist, esc, soma, sub, unit, vec, type Vec } from './geometria'
import type { TamanhoHaste } from './implantes'

/**
 * Silhuetas SÓ DE EXIBIÇÃO dos implantes genéricos. As medidas usam o contorno de medida
 * (TamanhoHaste.contorno); aqui ele é suavizado (Catmull-Rom centrípeta) para o desenho ficar com
 * cara de implante: ombro arredondado, calcar côncavo, ponta romba, colo com cone de encaixe.
 * Nada aqui muda um número do plano. Referencial local da haste (mm): +y distal, +x medial.
 */

/** Curva de Catmull-Rom centrípeta (alfa 0,5) pelos pontos dados, com `n` amostras por trecho. */
export function catmullRom(p: Vec[], fechada: boolean, n = 8): Vec[] {
  const m = p.length
  if (m < 3) return p.slice()
  const pega = (i: number) => (fechada ? p[(i + m) % m] : p[Math.max(0, Math.min(m - 1, i))])
  const saida: Vec[] = []
  const trechos = fechada ? m : m - 1
  for (let i = 0; i < trechos; i++) {
    const p0 = pega(i - 1), p1 = pega(i), p2 = pega(i + 1), p3 = pega(i + 2)
    const t0 = 0
    const t1 = t0 + Math.sqrt(Math.max(dist(p0, p1), 1e-6))
    const t2 = t1 + Math.sqrt(Math.max(dist(p1, p2), 1e-6))
    const t3 = t2 + Math.sqrt(Math.max(dist(p2, p3), 1e-6))
    for (let k = 0; k < n; k++) {
      const t = t1 + ((t2 - t1) * k) / n
      const A1 = soma(esc(p0, (t1 - t) / (t1 - t0)), esc(p1, (t - t0) / (t1 - t0)))
      const A2 = soma(esc(p1, (t2 - t) / (t2 - t1)), esc(p2, (t - t1) / (t2 - t1)))
      const A3 = soma(esc(p2, (t3 - t) / (t3 - t2)), esc(p3, (t - t2) / (t3 - t2)))
      const B1 = soma(esc(A1, (t2 - t) / (t2 - t0)), esc(A2, (t - t0) / (t2 - t0)))
      const B2 = soma(esc(A2, (t3 - t) / (t3 - t1)), esc(A3, (t - t1) / (t3 - t1)))
      saida.push(soma(esc(B1, (t2 - t) / (t2 - t1)), esc(B2, (t - t1) / (t2 - t1))))
    }
  }
  if (!fechada) saida.push(p[m - 1])
  return saida
}

/** Silhueta suave da haste, a partir do contorno de medida (mesmos 9 pontos de controle). */
export function silhuetaHaste(t: TamanhoHaste): Vec[] {
  const c = t.contorno
  const [ombroLat, ombroTopo, calcarTopo, calcar, medMeio, medDist, ponta, latDist, latMeio] = c
  const rPonta = Math.abs(medDist.x)
  // ponta romba: meia elipse entre as duas bordas distais
  const arco: Vec[] = []
  for (let k = 1; k <= 5; k++) {
    const a = (Math.PI * k) / 6
    arco.push(vec(rPonta * Math.cos(a), medDist.y + (ponta.y - medDist.y) * Math.sin(a)))
  }
  // ombro: arredondado entre a borda lateral e o topo
  const ombro = vec(ombroLat.x + 2.2, (ombroLat.y + ombroTopo.y) / 2 - 2.2)
  // calcar côncavo: um ponto puxado para dentro entre o topo do calcar e o calcar
  const meioCalcar = soma(esc(soma(calcarTopo, calcar), 0.5), vec(-1.6, -0.6))
  const controle = [ombroLat, ombro, ombroTopo, calcarTopo, meioCalcar, calcar, medMeio, medDist, ...arco, latDist, latMeio]
  return catmullRom(controle, true, 6)
}

/** Recorte de um polígono pelo semiplano y ≤ limite (Sutherland–Hodgman com uma aresta). */
export function recortarAcima(poligono: Vec[], limite: number): Vec[] {
  const saida: Vec[] = []
  for (let i = 0; i < poligono.length; i++) {
    const a = poligono[i], b = poligono[(i + 1) % poligono.length]
    const dentroA = a.y <= limite, dentroB = b.y <= limite
    if (dentroA) saida.push(a)
    if (dentroA !== dentroB) {
      const f = (limite - a.y) / (b.y - a.y)
      saida.push(vec(a.x + (b.x - a.x) * f, limite))
    }
  }
  return saida
}

/** Zona de revestimento poroso proximal (terço proximal da haste), só para o desenho. */
export function zonaPorosa(t: TamanhoHaste): Vec[] {
  const s = silhuetaHaste(t)
  const topo = Math.min(...s.map((p) => p.y))
  const limite = t.calcar.y + (t.ponta.y - t.calcar.y) * 0.32
  return recortarAcima(s, limite).filter((p) => p.y > topo - 1)
}

/**
 * Colo com cone de encaixe (munhão), da base no ombro da haste até dentro da cabeça.
 * Largura de 11 mm na base afinando para 8 mm no cone; termina a 40% do raio, dentro da cabeça.
 */
export function coloHaste(t: TamanhoHaste, centroCabeca: Vec, cabecaMm: number): Vec[] {
  const base = soma(esc(soma(t.contorno[1], t.contorno[2]), 0.5), vec(0, 3))
  const eixo = unit(sub(centroCabeca, base))
  const n = vec(-eixo.y, eixo.x)
  const comp = dist(base, centroCabeca) - cabecaMm * 0.2
  const cone = soma(base, esc(eixo, comp * 0.62))
  const fim = soma(base, esc(eixo, comp))
  return [
    soma(base, esc(n, 5.5)), soma(cone, esc(n, 4.6)), soma(cone, esc(n, 4.1)), soma(fim, esc(n, 3.6)),
    soma(fim, esc(n, -3.6)), soma(cone, esc(n, -4.1)), soma(cone, esc(n, -4.6)), soma(base, esc(n, -5.5)),
  ]
}
