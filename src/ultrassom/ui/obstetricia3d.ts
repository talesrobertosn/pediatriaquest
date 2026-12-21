import { CapsuleGeometry, Matrix4, Quaternion, SphereGeometry, Vector3, type BufferGeometry } from 'three'
import type { Peca } from './cena3d'
import type { Peca3D } from '../regioes/obstetricia/modelo'

/** Motor → atlas: x e y trocam de sinal (a cena 3D trabalha nas coordenadas do atlas). */
const PARA_ATLAS = new Matrix4().makeScale(-1, -1, 1)

/** As peças do feto e da placenta para a cena 3D (elipsoides e cápsulas do modelo obstétrico). */
export function pecasDoFeto(pecas: Peca3D[]): Peca[] {
  return pecas.map((p, i) => {
    let g: BufferGeometry
    const f = p.forma
    if (f.tipo === 'elipsoide') {
      g = new SphereGeometry(1, 28, 18)
      const base = new Matrix4().makeBasis(new Vector3(...f.eixos[0]), new Vector3(...f.eixos[1]), new Vector3(...f.eixos[2]))
      const m = new Matrix4().makeTranslation(f.c[0], f.c[1], f.c[2]).multiply(base).multiply(new Matrix4().makeScale(f.r[0], f.r[1], f.r[2]))
      g.applyMatrix4(m)
    } else {
      const a = new Vector3(...f.a), b = new Vector3(...f.b)
      const eixo = b.clone().sub(a)
      const r = (f.r + (f.rb ?? f.r)) / 2
      g = new CapsuleGeometry(r, Math.max(0.01, eixo.length()), 4, 12)
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), eixo.clone().normalize())
      g.applyMatrix4(new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new Vector3(1, 1, 1)))
    }
    g.applyMatrix4(PARA_ATLAS)
    g.computeVertexNormals()
    return { id: `${p.id}#${i}`, geometria: g, cor: p.cor, tipo: p.tipo }
  })
}
