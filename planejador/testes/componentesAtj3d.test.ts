import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { novoCarregadorGltf } from '../../src/planejador/modulos/gltf'
import { femoralGenerico } from '../../src/planejador/modulos/implantes3d'
import { ajustarBandeja, perfilLocal, secaoTibial } from '../../src/planejador/modulos/ajusteTibial3d'
import { montarATJ, posicionarComponentes } from '../../src/planejador/modulos/Modulo3D'

const ler = async (nome: string) => {
  const bytes = new Uint8Array(readFileSync('planejador/public/' + nome + '.glb'))
  return (await novoCarregadorGltf().parseAsync(bytes.buffer, '')).scene
}
const femur = new THREE.Group()
femur.add(new THREE.Mesh(femoralGenerico(true)))
let tibia: THREE.Group, inserto: THREE.Group, atlas: ReturnType<typeof montarATJ>
beforeAll(async () => {
  tibia = await ler('implantes/joelho-tibia')
  inserto = await ler('implantes/joelho-inserto')
  atlas = montarATJ(new THREE.Scene(), await ler('ossos/membro_d'))
})

describe('ATJ 3D · malhas do atlas', () => {
  it.each([true, false])('mantém a flange com sulco e os dois côndilos separados na versão modesta %s', modesta => {
    const forma = new THREE.Mesh(femoralGenerico(modesta), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    const frontal = (x: number) => new THREE.Raycaster(new THREE.Vector3(x, 20, 100), new THREE.Vector3(0, 0, -1)).intersectObject(forma)[0].point.z
    const distal = (x: number) => new THREE.Raycaster(new THREE.Vector3(x, -100, -15), new THREE.Vector3(0, 1, 0)).intersectObject(forma).length
    expect(frontal(0)).toBeLessThan(Math.min(frontal(-12), frontal(12)))
    expect(distal(-20)).toBeGreaterThan(0)
    expect(distal(20)).toBeGreaterThan(0)
    expect(distal(0)).toBe(0)
    forma.geometry.dispose()
    forma.material.dispose()
  })
  it.each([10, 12, 16])('mantém a altura e contém a bandeja no plano de corte de %i mm', mm => {
    const c = { femur, tibia, inserto }
    const altura = perfilLocal(inserto).altura
    expect(altura).toBeCloseTo(7) // montar_inserto no gerador do Blender, z de 3 a 10
    expect(perfilLocal(tibia).altura).toBeGreaterThan(altura)
    const r = atlas.aplicar(9, mm)
    const ajuste = posicionarComponentes(c, atlas.dados, r.planos)
    expect(ajuste?.alturaInserto).toBeCloseTo(altura)
    expect(new THREE.Vector3().setFromMatrixColumn(inserto.matrix, 1).length()).toBeCloseTo(1)
    expect(inserto.matrix.equals(tibia.matrix)).toBe(true)
    const pos = new THREE.Vector3().setFromMatrixPosition(tibia.matrix)
    const y = new THREE.Vector3(...r.planos.nT)
    expect(pos.dot(y)).toBeCloseTo(r.planos.dT)
    const x = new THREE.Vector3().setFromMatrixColumn(tibia.matrix, 0)
    const escala = x.length()
    const z = new THREE.Vector3().setFromMatrixColumn(tibia.matrix, 2).normalize()
    const secao = secaoTibial(atlas.dados.tibia, pos, { x: x.normalize(), y, z })
    // Paridade horizontal, independente do algoritmo de contato radial. Recuar
    // apenas a tolerância numérica para os pontos exatamente tangentes à borda.
    const contido = (p: THREE.Vector2) => {
      const q = p.clone().multiplyScalar(escala * (1 - 1e-7))
      return secao.filter(([a, b]) => (a.y > q.y) !== (b.y > q.y)
        && a.x + (q.y - a.y) * (b.x - a.x) / (b.y - a.y) > q.x).length % 2 === 1
    }
    for (const peca of [tibia, inserto]) expect(perfilLocal(peca).perfil.every(contido)).toBe(true)
    posicionarComponentes(c, atlas.dados, r.planos, true)
    expect(inserto.matrix.equals(tibia.matrix)).toBe(false)
    expect(new THREE.Vector3().setFromMatrixPosition(inserto.matrix).equals(pos)).toBe(true)
  })
  it('respeita uma seção estreita no sentido AP, mesmo com espaço mediolateral', () => {
    const base = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(100, 10, 20))
    const secao = secaoTibial(caixa, new THREE.Vector3(), base)
    const ajuste = ajustarBandeja(secao, tibia, inserto)!
    for (const p of perfilLocal(tibia).perfil) {
      expect(Math.abs(p.x * ajuste.escala)).toBeLessThan(50)
      expect(Math.abs(p.y * ajuste.escala)).toBeLessThanOrEqual(10.00001)
    }
    expect(ajustarBandeja(secaoTibial(caixa, new THREE.Vector3(0, 20, 0), base), tibia, inserto)).toBeNull()
  })
  it('sem apoio central, não inventa largura ou posição para o implante', () => {
    expect(posicionarComponentes({ femur, tibia, inserto }, atlas.dados, atlas.aplicar(9, 0).planos)).toBeNull()
  })
})
