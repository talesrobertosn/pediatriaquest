/**
 * Pinta um modelo feito por código (a obstetrícia, o quadril do bebê: regioes/obstetricia/modelo.ts) num volume, no lugar da voxelização das malhas do atlas.
 * As partes vão na ordem do modelo (a de depois cobre a de antes); a pele e o subcutâneo da mãe e o reto do abdome
 * saem da distância até o lado de fora do corpo, como no resto do simulador.
 */
import { squaredDistance } from '../motor/morphology'
import { caixaDaForma, dentroDaForma, type ModeloPorCodigo } from '../regioes/obstetricia/modelo'
import { TECIDO } from './tecidos'
import { ROTULO, type CenaVoxel } from './voxelizar'

export function pintarModelo(m: ModeloPorCodigo, aoProgresso: (fracao: number, etapa: string) => void = () => {}): CenaVoxel {
  const s = m.espacamentoMm
  const origem = m.min
  const dims = [0, 1, 2].map((e) => Math.floor((m.max[e] - m.min[e]) / s) + 1) as [number, number, number]
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  const total = nxy * nz
  const classe = new Uint8Array(total)
  const rotulos = new Uint8Array(total)
  const ids: string[] = []
  const rotuloDe = (id: string) => {
    let r = ids.indexOf(id) + 1
    if (!r) { ids.push(id); r = ids.length }
    return r
  }

  const pintar = (forma: ModeloPorCodigo['partes'][number]['forma'], tecido: number, rotulo: number, sobre: Set<number> | null) => {
    const [lo, hi] = caixaDaForma(forma)
    const i0 = Math.max(0, Math.ceil((lo[0] - origem[0]) / s)), i1 = Math.min(nx - 1, Math.floor((hi[0] - origem[0]) / s))
    const j0 = Math.max(0, Math.ceil((lo[1] - origem[1]) / s)), j1 = Math.min(ny - 1, Math.floor((hi[1] - origem[1]) / s))
    const k0 = Math.max(0, Math.ceil((lo[2] - origem[2]) / s)), k1 = Math.min(nz - 1, Math.floor((hi[2] - origem[2]) / s))
    for (let k = k0; k <= k1; k++) {
      const z = origem[2] + k * s
      for (let j = j0; j <= j1; j++) {
        const y = origem[1] + j * s
        let i = k * nxy + j * nx + i0
        for (let x0 = i0; x0 <= i1; x0++, i++) {
          if (sobre && !sobre.has(rotulos[i])) continue
          if (!dentroDaForma(forma, origem[0] + x0 * s, y, z)) continue
          classe[i] = tecido
          rotulos[i] = rotulo
        }
      }
    }
  }

  // 1. O corpo da mãe e as partes, na ordem.
  const n = m.partes.length
  m.partes.forEach((p, k) => {
    const sobre = p.sobre ? new Set(p.sobre.map(rotuloDe)) : null
    pintar(p.forma, p.tecido, rotuloDe(p.id), sobre)
    if (k % 20 === 0) aoProgresso((0.85 * (k + 1)) / n, m.retoDoAbdome ? (k < n / 3 ? 'Montando a mãe e o útero' : 'Montando o feto') : 'Montando as estruturas')
  })

  // 2. Pele, subcutâneo e o reto do abdome (com a linha alba no meio), pela distância até o lado de fora.
  aoProgresso(0.88, 'Vestindo a pele')
  const fora = new Uint8Array(total)
  for (let i = 0; i < total; i++) fora[i] = classe[i] === TECIDO.fora ? 1 : 0
  const ateFora = squaredDistance(fora, dims, [s, s, s])
  const pele = m.peleMm ** 2, sub = (m.peleMm + m.subcutaneoMm) ** 2, reto = (m.peleMm + m.subcutaneoMm + 10) ** 2
  const alcas = ids.indexOf('alcas') + 1
  const rReto = rotuloDe('reto_do_abdome'), rAlba = rotuloDe('linha_alba')
  for (let k = 0, i = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      const y = origem[1] + j * s
      for (let x0 = 0; x0 < nx; x0++, i++) {
        if (classe[i] === TECIDO.fora) continue
        const d = ateFora[i]
        if (d <= pele) { classe[i] = TECIDO.pele; rotulos[i] = ROTULO.pele; continue }
        if (d <= sub) { classe[i] = TECIDO.gorduraSubcutanea; rotulos[i] = ROTULO.subcutaneo; continue }
        const x = origem[0] + x0 * s
        if (m.retoDoAbdome && d <= reto && y > 0 && Math.abs(x) < 80 && (rotulos[i] === alcas || rotulos[i] === ids.indexOf('miometrio') + 1)) {
          const alba = Math.abs(x) < 4
          classe[i] = alba ? TECIDO.septo : TECIDO.musculo
          rotulos[i] = alba ? rAlba : rReto
        }
      }
    }
  }
  aoProgresso(1, 'Pronto')
  return { volume: { dims, spacing: [s, s, s], origin: [origem[0], origem[1], origem[2]], data: classe }, rotulos, ids }
}
