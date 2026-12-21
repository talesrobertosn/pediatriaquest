import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, ExtrudeGeometry, Group, LinearFilter, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, RGBAFormat, Shape, SphereGeometry, TubeGeometry, Vector3, type Texture,
} from 'three'

/**
 * O transdutor linear em 3D (04/12/2026, pedido do Tales: "melhora o 3D do aparelho de ultrassom"). Um modelo
 * próprio, sem marca, nas proporções de um linear de partes moles (face de ~44 × 11 mm, ~13 cm de corpo).
 *
 * Coordenadas locais em mm: x ao longo da face, para o lado do marcador (o lado esquerdo da imagem); y na espessura
 * da face (normal ao plano da imagem); z saindo da pele, para o cabo. A face encosta na pele em z = 0.
 */

/** Uma seção da carcaça: altura, meia largura (x), meia espessura (y) e o expoente da superelipse (2 = elipse). */
interface Secao { z: number; a: number; b: number; n: number }

const CARCACA: Secao[] = [
  { z: 2.6, a: 22.2, b: 5.9, n: 7 },
  { z: 3.4, a: 23.0, b: 6.6, n: 7 },
  { z: 6, a: 23.5, b: 7.3, n: 6.5 },
  { z: 12, a: 23.6, b: 7.9, n: 6 },
  { z: 18, a: 23.0, b: 8.4, n: 5.5 },
  { z: 26, a: 20.2, b: 9.3, n: 4.8 },
  { z: 36, a: 16.2, b: 10.2, n: 4 },
  { z: 48, a: 13.6, b: 10.8, n: 3.4 },
  { z: 64, a: 13.0, b: 11.0, n: 3.2 },
  { z: 82, a: 13.4, b: 11.3, n: 3.2 },
  { z: 98, a: 13.0, b: 11.0, n: 3 },
  { z: 110, a: 11.4, b: 10.0, n: 2.8 },
  { z: 119, a: 8.6, b: 8.0, n: 2.4 },
  { z: 125, a: 6.2, b: 6.0, n: 2.1 },
  { z: 127, a: 5.0, b: 5.0, n: 2 },
]

/** A capa emborrachada da empunhadura: de 42 a 102 mm, em seções finas para as pontas afinarem até a carcaça. */
const GRIP_DE = 42
const GRIP_ATE = 102
const EMPUNHADURA: Secao[] = Array.from({ length: 31 }, (_, i) => secaoEm(GRIP_DE + ((GRIP_ATE - GRIP_DE) * i) / 30))

/** A seção da carcaça numa altura qualquer (interpolação linear entre as vizinhas, como o próprio lofting). */
function secaoEm(z: number): Secao {
  const i = Math.max(1, CARCACA.findIndex((s) => s.z >= z))
  const p = CARCACA[i - 1], q = CARCACA[i]
  const f = Math.min(1, Math.max(0, (z - p.z) / (q.z - p.z)))
  return { z, a: p.a + (q.a - p.a) * f, b: p.b + (q.b - p.b) * f, n: p.n + (q.n - p.n) * f }
}

/**
 * Espessura da capa: cresce suave das pontas (0) ao meio (0,7 mm) e tem frisos rasos de pegada nas laterais
 * largas (onde ficam o polegar e os dedos).
 */
function espessuraDaCapa(t: number, z: number): number {
  const u = (z - GRIP_DE) / (GRIP_ATE - GRIP_DE)
  const perfil = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.45
  const lateral = Math.abs(Math.sin(t)) ** 6
  const frisos = 0.22 * lateral * (0.5 + 0.5 * Math.cos(2 * Math.PI * u * 9))
  return perfil * (0.7 - frisos)
}

const PONTOS_POR_VOLTA = 64

/** Ponto da superelipse |x/a|^n + |y/b|^n = 1 no ângulo t. */
function superelipse(t: number, a: number, b: number, n: number): [number, number] {
  const c = Math.cos(t), s = Math.sin(t)
  return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)]
}

/**
 * Uma casca que passa pelas seções (lofting), com tampa embaixo e em cima se pedido. `deslocar` engrossa a casca
 * (mm para fora) em cada ponto, pelo ângulo t e pela altura z.
 */
function lofting(secoes: Secao[], tampas: { baixo?: boolean; cima?: boolean } = {}, deslocar?: (t: number, z: number) => number, pontos = PONTOS_POR_VOLTA): BufferGeometry {
  const m = pontos
  const pos: number[] = []
  const idx: number[] = []
  for (const s of secoes) {
    for (let k = 0; k < m; k++) {
      const t = (k / m) * Math.PI * 2
      const extra = deslocar ? deslocar(t, s.z) : 0
      const [x, y] = superelipse(t, s.a + extra, s.b + extra, s.n)
      pos.push(x, y, s.z)
    }
  }
  for (let i = 0; i + 1 < secoes.length; i++) {
    for (let k = 0; k < m; k++) {
      const a = i * m + k, b = i * m + ((k + 1) % m), c = (i + 1) * m + k, d = (i + 1) * m + ((k + 1) % m)
      idx.push(a, b, d, a, d, c)
    }
  }
  const tampa = (i: number, paraCima: boolean) => {
    const centro = pos.length / 3
    pos.push(0, 0, secoes[i].z)
    for (let k = 0; k < m; k++) {
      const a = i * m + k, b = i * m + ((k + 1) % m)
      if (paraCima) idx.push(centro, a, b)
      else idx.push(centro, b, a)
    }
  }
  if (tampas.baixo) tampa(0, false)
  if (tampas.cima) tampa(secoes.length - 1, true)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Retângulo de cantos redondos centrado na origem. */
function retanguloRedondo(largura: number, altura: number, raio: number): Shape {
  const x = -largura / 2, y = -altura / 2
  const s = new Shape()
  s.moveTo(x + raio, y)
  s.lineTo(x + largura - raio, y)
  s.quadraticCurveTo(x + largura, y, x + largura, y + raio)
  s.lineTo(x + largura, y + altura - raio)
  s.quadraticCurveTo(x + largura, y + altura, x + largura - raio, y + altura)
  s.lineTo(x + raio, y + altura)
  s.quadraticCurveTo(x, y + altura, x, y + altura - raio)
  s.lineTo(x, y + raio)
  s.quadraticCurveTo(x, y, x + raio, y)
  return s
}

export interface Transdutor3D {
  grupo: Group
  descartar: () => void
}

/** Monta o transdutor. `ambiente` (opcional) dá os reflexos do plástico brilhante. */
/**
 * O convexo (abdome, 04/12/2026): a mesma carcaça com a cabeça alargada até a corda da face curva (raio 50 mm, 68°,
 * como o PROBES.curvilinear do motor) e a lente em arco.
 */
const RAIO_CONVEXO = 50
const MEIO_ANGULO_CONVEXO = (68 * Math.PI) / 360

export function criarTransdutor(ambiente?: Texture | null, convexo = false): Transdutor3D {
  const grupo = new Group()
  const geometrias: BufferGeometry[] = []
  const materiais: (MeshStandardMaterial | MeshPhysicalMaterial)[] = []
  const peca = <G extends BufferGeometry, M extends MeshStandardMaterial | MeshPhysicalMaterial>(g: G, mat: M) => {
    geometrias.push(g)
    if (!materiais.includes(mat)) materiais.push(mat)
    const malha = new Mesh(g, mat)
    grupo.add(malha)
    return malha
  }

  // Materiais: carcaça de plástico branco acetinado com verniz, empunhadura emborrachada grafite, lente de silicone.
  const plastico = new MeshPhysicalMaterial({
    color: new Color('#eef1ef'), roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.22,
    sheen: 0.25, sheenColor: new Color('#ffffff'), envMap: ambiente ?? null, envMapIntensity: 0.75,
  })
  const borracha = new MeshStandardMaterial({ color: new Color('#33403f'), roughness: 0.78, metalness: 0, envMap: ambiente ?? null, envMapIntensity: 0.35 })
  const lente = new MeshPhysicalMaterial({
    color: new Color('#2a3134'), roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.45, envMap: ambiente ?? null, envMapIntensity: 0.5,
  })
  const verdete = new MeshStandardMaterial({ color: new Color('#14655e'), roughness: 0.4, emissive: new Color('#1f8a7f'), emissiveIntensity: 0.55 })
  const cinza = new MeshStandardMaterial({ color: new Color('#5d6a6c'), roughness: 0.6, envMap: ambiente ?? null, envMapIntensity: 0.4 })

  // Carcaça e empunhadura. No convexo, a cabeça alarga até a corda do arco e afina de volta no pescoço.
  const corda = RAIO_CONVEXO * Math.sin(MEIO_ANGULO_CONVEXO)
  const flecha = RAIO_CONVEXO * (1 - Math.cos(MEIO_ANGULO_CONVEXO))
  const alargar = (sec: Secao): Secao => {
    if (!convexo) return sec
    const f = Math.min(1, Math.max(0, (34 - sec.z) / 22))
    return { ...sec, z: sec.z + flecha * f * 0.9, a: sec.a + (corda + 0.8 - 23.6) * f }
  }
  peca(lofting(CARCACA.map(alargar), { cima: true }), plastico)
  peca(lofting(EMPUNHADURA, {}, espessuraDaCapa, 160), borracha)

  // Filete verde na transição da cabeça para o pescoço (a cor do site, como um friso), com as bordas arredondadas.
  const FRISO_DE = 26.5, FRISO_ATE = 28.3
  const friso = Array.from({ length: 7 }, (_, i) => secaoEm(FRISO_DE + ((FRISO_ATE - FRISO_DE) * i) / 6))
  peca(lofting(friso, {}, (_t, z) => 0.12 + 0.38 * Math.sin((Math.PI * (z - FRISO_DE)) / (FRISO_ATE - FRISO_DE)) ** 0.6, 96), verdete)

  // A lente acústica: silicone escuro, levemente abaulado, que é a face que encosta na pele.
  if (convexo) {
    // Um setor de cilindro (eixo na espessura da face, y) com o arco para a pele: o ápice em z = 0.
    const geoLente = new CylinderGeometry(RAIO_CONVEXO, RAIO_CONVEXO, 10.4, 48, 1, false, Math.PI - MEIO_ANGULO_CONVEXO, 2 * MEIO_ANGULO_CONVEXO)
    geoLente.translate(0, 0, 0)
    const malha = peca(geoLente, lente)
    // O eixo do cilindro (y local) já é a espessura; o ângulo 0 do three aponta para +z, então π fica em -z (a pele).
    malha.position.set(0, 0, RAIO_CONVEXO)
  } else {
    const formaLente = retanguloRedondo(42.6, 10.2, 3.2)
    const geoLente = new ExtrudeGeometry(formaLente, { depth: 1.6, bevelEnabled: true, bevelThickness: 1.1, bevelSize: 0.9, bevelSegments: 5, curveSegments: 10 })
    geoLente.translate(0, 0, 1.1)
    peca(geoLente, lente)
  }

  // Marcador de orientação: um ressalto com luz verde no lado do marcador (+x) e um ponto no alto da cabeça.
  const ressalto = peca(new SphereGeometry(1.9, 24, 16), verdete)
  ressalto.scale.set(0.7, 1.1, 1.6)
  ressalto.position.set(convexo ? corda + 1.2 : 23.7, 0, convexo ? 15 : 11)
  const ponto = peca(new SphereGeometry(1.25, 20, 14), verdete)
  ponto.position.set(convexo ? corda - 4 : 19.2, 8.0, convexo ? 17 : 13)

  // Alívio de tensão: anéis que afinam até o cabo.
  for (let i = 0; i < 7; i++) {
    const r = 4.9 - i * 0.22
    const anel = peca(lofting([
      { z: 126 + i * 3.1, a: r, b: r, n: 2 },
      { z: 127.4 + i * 3.1, a: r + 0.35, b: r + 0.35, n: 2 },
      { z: 128.8 + i * 3.1, a: r, b: r, n: 2 },
    ]), cinza)
    anel.renderOrder = 0
  }

  // O cabo: sai para cima, faz uma curva suave para trás e some num degradê (não corta o quadro nem passa por
  // cima dos painéis).
  const curva = new CatmullRomCurve3([
    new Vector3(0, 0, 146), new Vector3(0, 0, 160), new Vector3(0, -2.5, 174), new Vector3(0, -8, 186), new Vector3(0, -16, 196),
  ])
  const LADO_DEGRADE = 64
  const degrade = new Uint8Array(LADO_DEGRADE * 4)
  for (let i = 0; i < LADO_DEGRADE; i++) {
    const u = i / (LADO_DEGRADE - 1)
    const f = Math.min(1, Math.max(0, (u - 0.12) / 0.88))
    const alfa = Math.round(255 * (1 - f * f * (3 - 2 * f)))
    degrade.set([alfa, alfa, alfa, 255], i * 4)
  }
  const mapaAlfa = new DataTexture(degrade, LADO_DEGRADE, 1, RGBAFormat)
  mapaAlfa.magFilter = LinearFilter
  mapaAlfa.minFilter = LinearFilter
  mapaAlfa.needsUpdate = true
  const cabo = new MeshStandardMaterial({
    color: new Color('#5d6a6c'), roughness: 0.55, envMap: ambiente ?? null, envMapIntensity: 0.4, alphaMap: mapaAlfa, transparent: true, depthWrite: false,
  })
  peca(new TubeGeometry(curva, 48, 2.7, 18, false), cabo)

  return {
    grupo,
    descartar: () => {
      for (const g of geometrias) g.dispose()
      for (const m of materiais) m.dispose()
      mapaAlfa.dispose()
    },
  }
}
