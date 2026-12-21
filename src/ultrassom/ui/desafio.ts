/**
 * Desafio "encontre o corte" e "Me leva ao corte" (Etapa A, 04/12/2026).
 *
 * Tudo em termos dos controles de quem examina: deslizar na pele (mm), girar, inclinar e balançar (graus). A nota
 * compara a pose do aluno com a pose do corte clássico; as dicas dizem qual controle mexer, na ordem em que um
 * examinador corrige: primeiro o lugar, depois o giro, depois a inclinação.
 */
import type { Pose } from '../regioes/tipos'

/** Diferença de ângulo no intervalo [-180, 180). */
export function difAngulo(de: number, ate: number): number {
  return ((((ate - de) % 360) + 540) % 360) - 180
}

export interface Comparacao {
  /** 0 a 100. */
  nota: number
  /** Distância na pele entre o ponto do aluno e o do corte (mm). */
  distanciaMm: number
  /** Quanto falta girar (graus, com sinal); o plano girado 180° conta como o mesmo plano, invertido. */
  giroDeg: number
  /** O plano certo, mas com a imagem espelhada (marcador do outro lado). */
  invertido: boolean
  /** Inclinar e balançar juntos (graus, sem sinal). */
  inclinacaoDeg: number
  /** Partes da nota, 0 a 1 cada. */
  partes: { lugar: number; giro: number; inclinacao: number }
  /** A correção mais importante primeiro. Vazio quando já está no corte. */
  dicas: string[]
}

/** Nota mínima para contar como "achou o corte". */
export const NOTA_DE_ACERTO = 80

const limitar01 = (x: number) => Math.max(0, Math.min(1, x))

/**
 * Compara a pose do aluno com a do corte. `mmPorGrau`: quantos mm de pele há em 1° de volta ao redor do corpo, no
 * ponto do corte (SkinSurface.mmPerDegree).
 */
export function compararPoses(atual: Pose, alvo: Pose, mmPorGrau: number): Comparacao {
  const frenteMm = difAngulo(atual.phiDeg, alvo.phiDeg) * mmPorGrau
  const cimaMm = alvo.zMm - atual.zMm
  const distanciaMm = Math.hypot(frenteMm, cimaMm)
  const giroCheio = difAngulo(atual.rotationDeg, alvo.rotationDeg)
  const invertido = Math.abs(giroCheio) > 90
  const giroDeg = invertido ? difAngulo(atual.rotationDeg + 180, alvo.rotationDeg) : giroCheio
  // Girado 180°, os eixos de inclinar e balançar se invertem: o mesmo plano (espelhado) tem os dois com o sinal
  // trocado. A correção é o que falta na orientação em que o aluno está.
  const sinal = invertido ? -1 : 1
  const inclinar = sinal * alvo.tiltDeg - atual.tiltDeg
  const balancar = sinal * alvo.rockDeg - atual.rockDeg
  const inclinacaoDeg = Math.abs(inclinar) + Math.abs(balancar)
  const partes = {
    lugar: limitar01(1 - distanciaMm / 30),
    giro: limitar01(1 - Math.abs(giroDeg) / 45),
    inclinacao: limitar01(1 - inclinacaoDeg / 30),
  }
  // A imagem espelhada é o mesmo plano: perde só um pouco, e a dica avisa.
  const nota = Math.round(100 * (0.5 * partes.lugar + 0.3 * partes.giro + 0.2 * partes.inclinacao) - (invertido ? 8 : 0))

  const dicas: string[] = []
  const mm = (x: number) => `${Math.round(Math.abs(x))} mm`
  if (Math.abs(cimaMm) >= 4) dicas.push(`Deslize ${cimaMm > 0 ? 'para cima' : 'para baixo'} cerca de ${mm(cimaMm)}.`)
  if (Math.abs(frenteMm) >= 4) dicas.push(`Deslize ${frenteMm > 0 ? 'para a frente' : 'para trás'} cerca de ${mm(frenteMm)}.`)
  if (Math.abs(giroDeg) >= 8) dicas.push(`Gire cerca de ${Math.round(Math.abs(giroDeg))}° ${giroDeg > 0 ? 'no sentido do +' : 'no sentido do −'}.`)
  if (Math.abs(inclinar) >= 5) dicas.push(`Incline ${Math.round(Math.abs(inclinar))}° ${inclinar > 0 ? 'no +' : 'no −'}.`)
  if (Math.abs(balancar) >= 5) dicas.push(`Balance ${Math.round(Math.abs(balancar))}° ${balancar > 0 ? 'no +' : 'no −'}.`)
  if (invertido) dicas.push('O plano está certo, mas a imagem está espelhada: gire 180° para o marcador ficar do lado certo.')
  return { nota: Math.max(0, Math.min(100, nota)), distanciaMm, giroDeg, invertido, inclinacaoDeg, partes, dicas }
}

/** Uma frase curta para a nota. */
export function fraseDaNota(nota: number): string {
  if (nota >= 95) return 'Corte perfeito.'
  if (nota >= NOTA_DE_ACERTO) return 'Achou o corte.'
  if (nota >= 60) return 'Quase: falta um ajuste fino.'
  if (nota >= 35) return 'Está na região certa, mas longe do plano.'
  return 'Ainda longe do corte.'
}

/**
 * Onde o transdutor começa no desafio: longe o bastante para exigir procura, sem sair da pele. `sorteio` devolve
 * números em [0, 1) (Math.random; nos testes, uma sequência fixa).
 */
export function poseInicialDoDesafio(alvo: Pose, mmPorGrau: number, limitesZ: [number, number], sorteio: () => number = Math.random): Pose {
  const lado = () => (sorteio() < 0.5 ? -1 : 1)
  const frenteMm = lado() * (14 + 16 * sorteio())
  const cimaMm = lado() * (18 + 22 * sorteio())
  const z = Math.min(limitesZ[1], Math.max(limitesZ[0], alvo.zMm + cimaMm))
  return {
    phiDeg: alvo.phiDeg + frenteMm / Math.max(0.1, mmPorGrau),
    zMm: z,
    rotationDeg: (alvo.rotationDeg + lado() * (35 + 40 * sorteio()) + 360) % 360,
    tiltDeg: 0,
    rockDeg: 0,
  }
}

/** Caminho suave de `de` até `ate` (t de 0 a 1, com aceleração e freada), pelo giro mais curto. */
export function interpolarPose(de: Pose, ate: Pose, t: number): Pose {
  const s = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
  const meio = (a: number, b: number) => a + (b - a) * s
  return {
    phiDeg: de.phiDeg + difAngulo(de.phiDeg, ate.phiDeg) * s,
    zMm: meio(de.zMm, ate.zMm),
    rotationDeg: (de.rotationDeg + difAngulo(de.rotationDeg, ate.rotationDeg) * s + 360) % 360,
    tiltDeg: meio(de.tiltDeg, ate.tiltDeg),
    rockDeg: meio(de.rockDeg, ate.rockDeg),
  }
}

/** Melhores notas por corte, guardadas no aparelho: chave "região/corte". */
const CHAVE_NOTAS = 'pq:ultrassom:notas'
export function lerNotas(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_NOTAS) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}
export function guardarNota(chave: string, nota: number): Record<string, number> {
  const notas = lerNotas()
  if (!(notas[chave] >= nota)) notas[chave] = nota
  try { localStorage.setItem(CHAVE_NOTAS, JSON.stringify(notas)) } catch { /* sem armazenamento */ }
  return notas
}
