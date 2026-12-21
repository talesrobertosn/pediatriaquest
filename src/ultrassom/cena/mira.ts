import type { Vec3 } from '../motor/math'
import type { SkinSurface } from '../motor/surface'

/**
 * Onde pôr o transdutor para ver um alvo no centro da imagem.
 *
 * O jeito simples (`SkinSurface.locate`) projeta o alvo do eixo do corpo para fora, o que serve para o que fica
 * por baixo da pele mais próxima (os tendões do manguito). Para um nervo no meio do braço ou da axila, essa reta
 * pode sair pela pele errada; aqui se procura o ponto da pele de onde o feixe central passa pelo alvo pelo caminho
 * mais curto, como quem examina faria.
 */
export function pontoDePeleMaisPerto(pele: SkinSurface, alvo: Vec3): { phiDeg: number; zMm: number; profundidadeMm: number } {
  const nota = (phi: number, z: number) => {
    const { position: p, normal: n } = pele.at(phi, z)
    const t: Vec3 = [alvo[0] - p[0], alvo[1] - p[1], alvo[2] - p[2]]
    // O feixe entra contra a normal: profundidade ao longo dele e distância do alvo à linha do feixe.
    const prof = -(t[0] * n[0] + t[1] * n[1] + t[2] * n[2])
    if (prof < 4) return { nota: Infinity, prof }
    const fora = Math.hypot(t[0] + n[0] * prof, t[1] + n[1] * prof, t[2] + n[2] * prof)
    return { nota: prof + 4 * fora, prof }
  }
  let melhor = { phiDeg: 0, zMm: alvo[2], nota: Infinity, prof: 0 }
  for (let phi = -180; phi < 180; phi += 3) {
    for (let dz = -60; dz <= 60; dz += 4) {
      const r = nota(phi, alvo[2] + dz)
      if (r.nota < melhor.nota) melhor = { phiDeg: phi, zMm: alvo[2] + dz, nota: r.nota, prof: r.prof }
    }
  }
  // Refina em volta do melhor ponto.
  for (const passo of [1, 0.25]) {
    const base = melhor
    for (let a = -3; a <= 3; a++) {
      for (let b = -4; b <= 4; b++) {
        const phi = base.phiDeg + a * passo, z = base.zMm + b * passo
        const r = nota(phi, z)
        if (r.nota < melhor.nota) melhor = { phiDeg: phi, zMm: z, nota: r.nota, prof: r.prof }
      }
    }
  }
  return { phiDeg: melhor.phiDeg, zMm: Math.min(pele.zMax - 2, Math.max(pele.zMin + 2, melhor.zMm)), profundidadeMm: melhor.prof }
}

/**
 * A pele da frente bem em cima do alvo (obstetrícia): na metade da frente do corpo, o ponto de onde o feixe central
 * passa mais perto do alvo, como quem examina a barriga de frente (nunca pelas costas).
 */
export function pontoDeFrente(pele: SkinSurface, alvo: Vec3): { phiDeg: number; zMm: number } {
  let melhor = { phiDeg: 0, zMm: alvo[2] }, erro = Infinity
  const nota = (phi: number, z: number) => {
    const { position: p, normal: n } = pele.at(phi, z)
    const t: Vec3 = [alvo[0] - p[0], alvo[1] - p[1], alvo[2] - p[2]]
    const prof = -(t[0] * n[0] + t[1] * n[1] + t[2] * n[2])
    if (prof < 4) return Infinity
    return Math.hypot(t[0] + n[0] * prof, t[1] + n[1] * prof, t[2] + n[2] * prof) + 0.03 * prof + 0.15 * Math.abs(phi)
  }
  for (let phi = -50; phi <= 50; phi += 1) {
    for (let dz = -30; dz <= 30; dz += 2) {
      const e = nota(phi, alvo[2] + dz)
      if (e < erro) { erro = e; melhor = { phiDeg: phi, zMm: alvo[2] + dz } }
    }
  }
  for (const passo of [0.5, 0.1]) {
    const base = melhor
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const e = nota(base.phiDeg + a * passo, base.zMm + b * passo * 2)
      if (e < erro) { erro = e; melhor = { phiDeg: base.phiDeg + a * passo, zMm: base.zMm + b * passo * 2 } }
    }
  }
  return melhor
}
