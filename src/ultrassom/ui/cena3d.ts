import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, DoubleSide, Group,
  HemisphereLight, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Quaternion, Raycaster, SRGBColorSpace, Scene,
  Vector2, Vector3, WebGLRenderer, type Texture,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { criarTransdutor, type Transdutor3D } from './transdutor3d'
import type { Vec3 } from '../motor/math'
import type { ImageView } from '../motor/simulate'
import type { SurfaceMap } from '../motor/surface'
import type { Quadro } from '../cena/mensagens'
import { paraAtlas } from '../cena/voxelizar'
import { LARGURA_LINEAR_MM } from '../cena/corte'

/** Uma estrutura do atlas na cena 3D. */
export interface Peca { id: string; geometria: BufferGeometry; cor: number; tipo: 'osso' | 'musculo' | 'outro' }

/**
 * A cena 3D do ultrassom: o ombro do atlas (ossos sólidos, músculos translúcidos), a pele como um vidro, o
 * transdutor e o plano do corte com a própria imagem do ultrassom desenhada nele. Coordenadas do atlas (mm, z para
 * cima), como no Atlas 3D; o motor do ultrassom trabalha girado 180° (paraAtlas faz a volta).
 */
export class Cena3D {
  private readonly cena = new Scene()
  private readonly camera: PerspectiveCamera
  private readonly renderer: WebGLRenderer
  private readonly controles: OrbitControls
  private readonly observador: ResizeObserver
  private readonly sonda = new Group()
  private transdutor: Transdutor3D
  private transdutorConvexo = false
  /** Ambiente de estúdio só para os reflexos do transdutor (a anatomia continua com a luz de antes). */
  private readonly ambiente: Texture | null = null
  private readonly plano: Mesh<BufferGeometry, MeshBasicMaterial>
  private readonly textura: CanvasTexture
  /** O corte anatômico por cima do plano, com a mesma opacidade do monitor (Anatomia e Juntos). */
  private readonly planoAnatomia: Mesh<BufferGeometry, MeshBasicMaterial> | null = null
  private readonly texturaAnatomia: CanvasTexture | null = null
  private opacidadeDoCorte = 0
  private pele: Mesh | null = null
  private musculos: MeshStandardMaterial[] = []
  /** Geometrias do atlas: ficam na memória do carregador (o Atlas 3D usa as mesmas), então não são descartadas aqui. */
  private readonly compartilhadas = new Set<BufferGeometry>()
  private quadroPedido = false
  private apertou: { x: number; y: number } | null = null
  aoTocarPele: ((p: Vec3) => void) | null = null
  /** Arrastar o transdutor no 3D: o ponto da pele debaixo do dedo ou do mouse, a cada movimento. */
  aoArrastarSonda: ((p: Vec3) => void) | null = null
  /** A roda do mouse sobre o transdutor gira o transdutor (graus), em vez de aproximar a câmera. */
  aoGirarSonda: ((graus: number) => void) | null = null
  private arrastando: number | null = null
  private sobreSonda = false

  constructor(private readonly recipiente: HTMLElement, imagem: HTMLCanvasElement, anatomia?: HTMLCanvasElement) {
    const largura = Math.max(1, recipiente.clientWidth)
    const altura = Math.max(1, recipiente.clientHeight)
    this.camera = new PerspectiveCamera(34, largura / altura, 5, 5000)
    this.camera.up.set(0, 0, 1)
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(largura, altura)
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.domElement.className = 'us-canvas3d'
    recipiente.appendChild(this.renderer.domElement)

    this.cena.add(new HemisphereLight(0xf4f1ea, 0x3a3230, 0.95))
    const chave = new DirectionalLight(0xfff4e8, 1.5)
    chave.position.set(-0.4, 0.3, 1)
    const recorte = new DirectionalLight(0xdfe8ff, 0.55)
    recorte.position.set(0.6, -0.2, -0.6)
    this.camera.add(chave, recorte)
    this.cena.add(this.camera)

    this.controles = new OrbitControls(this.camera, this.renderer.domElement)
    this.controles.enableDamping = true
    this.controles.dampingFactor = 0.12
    this.controles.rotateSpeed = 0.75
    this.controles.screenSpacePanning = true
    this.controles.minDistance = 60
    this.controles.maxDistance = 900
    this.controles.addEventListener('change', () => this.pedirQuadro())

    // O plano do corte: um quadrilátero com a imagem do ultrassom, atualizado a cada quadro.
    this.textura = new CanvasTexture(imagem)
    this.textura.colorSpace = SRGBColorSpace
    this.textura.minFilter = LinearFilter
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(12), 3))
    geo.setAttribute('uv', new BufferAttribute(Float32Array.from([0, 1, 1, 1, 1, 0, 0, 0]), 2))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    // O preto da imagem (sombra atrás do osso, gel, o fundo além do alcance) fica transparente no 3D: o plano não vira
    // uma placa escura saindo do ombro, só os ecos aparecem. O brilho vem do canal verde da própria imagem (cinza).
    const materialPlano = new MeshBasicMaterial({ map: this.textura, alphaMap: this.textura, side: DoubleSide, transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false })
    materialPlano.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        '#ifdef USE_ALPHAMAP\n diffuseColor.a *= smoothstep(0.02, 0.13, texture2D(alphaMap, vAlphaMapUv).g);\n#endif',
      )
    }
    this.plano = new Mesh(geo, materialPlano)
    this.plano.renderOrder = 3
    this.plano.visible = false
    this.cena.add(this.plano)
    if (anatomia) {
      this.texturaAnatomia = new CanvasTexture(anatomia)
      this.texturaAnatomia.colorSpace = SRGBColorSpace
      this.texturaAnatomia.minFilter = LinearFilter
      // A mesma geometria do plano, desenhada logo depois e um pouco à frente (sem brigar pela profundidade).
      this.planoAnatomia = new Mesh(geo, new MeshBasicMaterial({
        map: this.texturaAnatomia, side: DoubleSide, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }))
      this.planoAnatomia.renderOrder = 4
      this.planoAnatomia.visible = false
      this.cena.add(this.planoAnatomia)
    }

    // O transdutor linear (transdutor3d.ts): carcaça moldada, lente de silicone, empunhadura, marcador e cabo.
    try {
      const pmrem = new PMREMGenerator(this.renderer)
      const sala = new RoomEnvironment()
      this.ambiente = pmrem.fromScene(sala, 0.04).texture
      sala.dispose()
      pmrem.dispose()
    } catch {
      this.ambiente = null
    }
    this.transdutor = criarTransdutor(this.ambiente)
    this.sonda.add(this.transdutor.grupo)
    this.sonda.matrixAutoUpdate = false
    this.sonda.visible = false
    this.cena.add(this.sonda)

    const canvas = this.renderer.domElement
    // Captura antes do OrbitControls: apertar no transdutor pega o transdutor, não gira a câmera.
    canvas.addEventListener('pointerdown', this.aoApertar, { capture: true })
    canvas.addEventListener('pointermove', this.aoMover)
    canvas.addEventListener('pointerup', this.aoSoltar)
    canvas.addEventListener('pointercancel', this.aoSoltar)
    canvas.addEventListener('wheel', this.aoRodar, { capture: true, passive: false })
    this.observador = new ResizeObserver(() => this.redimensionar())
    this.observador.observe(recipiente)
    this.pedirQuadro()
  }

  adicionarPecas(pecas: Peca[]) {
    for (const p of pecas) {
      const material = new MeshStandardMaterial({
        color: p.cor,
        roughness: p.tipo === 'osso' ? 0.7 : 0.55,
        metalness: 0.02,
        side: DoubleSide,
        transparent: p.tipo !== 'osso',
        opacity: p.tipo === 'osso' ? 1 : p.tipo === 'musculo' ? 0.42 : 0.6,
        depthWrite: p.tipo === 'osso',
      })
      if (p.tipo === 'musculo') this.musculos.push(material)
      this.compartilhadas.add(p.geometria)
      const malha = new Mesh(p.geometria, material)
      malha.name = p.id
      malha.renderOrder = p.tipo === 'osso' ? 0 : 1
      this.cena.add(malha)
    }
    this.pedirQuadro()
  }

  private agulha: Group | null = null

  /**
   * A agulha (Etapa D): da entrada na pele até a ponta (mm do motor), com o canhão do lado de fora. Sem pontos, some.
   */
  definirAgulha(entrada?: Vec3, ponta?: Vec3) {
    if (!entrada || !ponta) {
      if (this.agulha) this.agulha.visible = false
      this.pedirQuadro()
      return
    }
    if (!this.agulha) {
      this.agulha = new Group()
      const metal = new MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.85, roughness: 0.25, envMap: this.ambiente ?? null })
      const haste = new Mesh(new CylinderGeometry(0.45, 0.45, 1, 10), metal)
      haste.name = 'haste'
      const canhao = new Mesh(new CylinderGeometry(2.2, 1.4, 14, 16), new MeshStandardMaterial({ color: 0x2f9e8f, roughness: 0.4, transparent: true, opacity: 0.85 }))
      canhao.name = 'canhao'
      this.agulha.add(haste, canhao)
      this.cena.add(this.agulha)
    }
    const a = new Vector3(...paraAtlas(entrada)), b = new Vector3(...paraAtlas(ponta))
    const eixo = b.clone().sub(a)
    const comprimento = Math.max(0.01, eixo.length())
    const dir = comprimento > 0.01 ? eixo.clone().normalize() : new Vector3(0, 0, 1)
    // A haste vai de 30 mm fora da pele até a ponta; o canhão fica na ponta de fora.
    const fora = a.clone().sub(dir.clone().multiplyScalar(30))
    const haste = this.agulha.getObjectByName('haste') as Mesh
    const canhao = this.agulha.getObjectByName('canhao') as Mesh
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir)
    haste.position.copy(fora.clone().add(b).multiplyScalar(0.5))
    haste.quaternion.copy(q)
    haste.scale.set(1, comprimento + 30, 1)
    canhao.position.copy(fora.clone().sub(dir.clone().multiplyScalar(7)))
    canhao.quaternion.copy(q)
    this.agulha.visible = true
    this.pedirQuadro()
  }

  /** Quanto os músculos aparecem (0 some, 1 sólido). */
  opacidadeMusculos(valor: number) {
    for (const m of this.musculos) {
      m.opacity = valor
      m.visible = valor > 0.02
    }
    this.pedirQuadro()
  }

  /** A pele, tirada do mapa de raios do motor: um vidro claro em volta do ombro. */
  definirPele(mapa: SurfaceMap) {
    const { rows, columns, radius, center, z0, dz } = mapa
    const posicoes = new Float32Array(rows * columns * 3)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const phi = (c / columns) * 2 * Math.PI
        const raio = radius[r * columns + c]
        const p = paraAtlas([center[0] + Math.sin(phi) * raio, center[1] + Math.cos(phi) * raio, z0 + r * dz])
        posicoes.set(p, (r * columns + c) * 3)
      }
    }
    const indices: number[] = []
    const passo = 2
    for (let r = 0; r + passo < rows; r += passo) {
      for (let c = 0; c < columns; c++) {
        const c2 = (c + 1) % columns
        const a = r * columns + c, b = r * columns + c2, d = (r + passo) * columns + c, e = (r + passo) * columns + c2
        if (!radius[a] || !radius[b] || !radius[d] || !radius[e]) continue
        indices.push(a, d, b, b, d, e)
      }
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(posicoes, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    this.pele?.geometry.dispose()
    if (this.pele) this.cena.remove(this.pele)
    this.pele = new Mesh(geo, new MeshStandardMaterial({ color: 0xf1d7c6, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide }))
    this.pele.renderOrder = 2
    this.cena.add(this.pele)
    this.pedirQuadro()
  }

  /**
   * A câmera olhando o centro da região pela direção dela (coordenadas do atlas). No ombro, de frente para a face
   * lateral e um pouco por cima; a distância deixa o transdutor inteiro no palco.
   */
  enquadrar(centro: Vec3, direcao: Vec3 = [-330, -345, 150], distancia = 560) {
    const alvo = new Vector3(...centro)
    this.controles.target.copy(alvo)
    this.camera.position.copy(alvo).add(new Vector3(...direcao).normalize().multiplyScalar(distancia))
    this.controles.update()
    this.pedirQuadro()
  }

  /** Põe o transdutor e o plano do corte onde o motor desenhou o último quadro. */
  atualizarSonda(q: Quadro, view: ImageView, profundidadeMm?: number, convexo = false) {
    const o = paraAtlas(q.origin)
    const lat = paraAtlas(q.lateral)
    const feixe = paraAtlas(q.beam)
    const elev = paraAtlas(q.elevation)
    const m = new Matrix4().makeBasis(new Vector3(...lat), new Vector3(...elev), new Vector3(-feixe[0], -feixe[1], -feixe[2]))
    m.setPosition(o[0], o[1], o[2])
    this.sonda.matrix.copy(m)
    this.sonda.visible = true
    if (convexo !== this.transdutorConvexo) {
      // A região trocou de sonda (abdome: convexo): troca o modelo do transdutor.
      this.sonda.remove(this.transdutor.grupo)
      this.transdutor.descartar()
      this.transdutor = criarTransdutor(this.ambiente, convexo)
      this.sonda.add(this.transdutor.grupo)
      this.transdutorConvexo = convexo
    }

    // Só o campo do transdutor: a largura da face (40 mm) e da pele até a profundidade escolhida. A imagem do monitor
    // tem margens (gel acima da pele, faixas além da face) que no 3D virariam uma aba saindo do ombro.
    const ponto = (a: number, d: number) => [o[0] + a * lat[0] + d * feixe[0], o[1] + a * lat[1] + d * feixe[1], o[2] + a * lat[2] + d * feixe[2]]
    const mm = view.mmPerPixel
    const aEsqImg = view.aLeft
    const aDirImg = view.aLeft - view.width * mm
    const dTopoImg = view.dTop
    const dBaseImg = view.dTop + view.height * mm
    // O convexo desenha um leque: o preto fora dele já some (alphaMap), então o plano vai até a borda da imagem.
    const meia = convexo ? Infinity : LARGURA_LINEAR_MM / 2
    const aEsq = Math.min(aEsqImg, meia)
    const aDir = Math.max(aDirImg, -meia)
    const dTopo = convexo ? dTopoImg : Math.max(dTopoImg, 0)
    const dBase = Math.min(dBaseImg, profundidadeMm ?? dBaseImg)
    const u = (a: number) => (aEsqImg - a) / (view.width * mm)
    const v = (d: number) => 1 - (d - dTopoImg) / (view.height * mm)
    const pos = this.plano.geometry.getAttribute('position') as BufferAttribute
    pos.set([...ponto(aEsq, dTopo), ...ponto(aDir, dTopo), ...ponto(aDir, dBase), ...ponto(aEsq, dBase)])
    pos.needsUpdate = true
    const uv = this.plano.geometry.getAttribute('uv') as BufferAttribute
    uv.set([u(aEsq), v(dTopo), u(aDir), v(dTopo), u(aDir), v(dBase), u(aEsq), v(dBase)])
    uv.needsUpdate = true
    this.plano.geometry.computeBoundingSphere()
    this.plano.visible = true
    this.textura.needsUpdate = true
    if (this.planoAnatomia) this.planoAnatomia.visible = this.opacidadeDoCorte > 0
    this.pedirQuadro()
  }

  /** O canvas mudou de tamanho (outra profundidade): as texturas são criadas de novo no tamanho novo. */
  redimensionou() {
    this.textura.dispose()
    this.texturaAnatomia?.dispose()
  }

  /** O corte anatômico foi redesenhado no canvas: a textura do plano precisa subir de novo. */
  atualizarAnatomia() {
    if (!this.texturaAnatomia) return
    this.texturaAnatomia.needsUpdate = true
    this.pedirQuadro()
  }

  /** Quanto do corte anatômico aparece sobre a imagem no plano do 3D (0 = só ultrassom, 1 = só anatomia). */
  opacidadeAnatomia(x: number) {
    if (!this.planoAnatomia) return
    this.opacidadeDoCorte = x
    this.planoAnatomia.material.opacity = x * 0.96
    this.planoAnatomia.visible = x > 0 && this.plano.visible
    this.pedirQuadro()
  }

  /** O raio da câmera pelo ponto da tela onde está o ponteiro. */
  private raioEm(ev: { clientX: number; clientY: number }): Raycaster {
    const r = this.renderer.domElement.getBoundingClientRect()
    const ndc = new Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
    const raio = new Raycaster()
    raio.setFromCamera(ndc, this.camera)
    return raio
  }

  /** O ponteiro está sobre o transdutor (ou sobre o plano da imagem, que sai dele)? */
  private acertaSonda(ev: { clientX: number; clientY: number }): boolean {
    if (!this.sonda.visible) return false
    const raio = this.raioEm(ev)
    return raio.intersectObject(this.sonda, true).length > 0 || (this.plano.visible && raio.intersectObject(this.plano, false).length > 0)
  }

  private pontoNaPele(ev: { clientX: number; clientY: number }): Vec3 | null {
    if (!this.pele) return null
    const [acerto] = this.raioEm(ev).intersectObject(this.pele, false)
    return acerto ? [acerto.point.x, acerto.point.y, acerto.point.z] : null
  }

  private aoApertar = (ev: PointerEvent) => {
    this.apertou = { x: ev.clientX, y: ev.clientY }
    if (this.arrastando === null && this.aoArrastarSonda && this.acertaSonda(ev)) {
      // Pegou o transdutor: a câmera fica parada enquanto ele anda pela pele.
      ev.stopImmediatePropagation()
      ev.preventDefault()
      this.arrastando = ev.pointerId
      this.controles.enabled = false
      this.renderer.domElement.setPointerCapture(ev.pointerId)
      this.renderer.domElement.style.cursor = 'grabbing'
    }
  }

  private aoMover = (ev: PointerEvent) => {
    if (this.arrastando === ev.pointerId) {
      const p = this.pontoNaPele(ev)
      if (p) this.aoArrastarSonda?.(p)
      return
    }
    // No mouse, a mãozinha sobre o transdutor avisa que dá para pegá-lo.
    if (ev.pointerType !== 'mouse' || ev.buttons) return
    const sobre = this.acertaSonda(ev)
    if (sobre !== this.sobreSonda) {
      this.sobreSonda = sobre
      this.renderer.domElement.style.cursor = sobre ? 'grab' : ''
    }
  }

  /** Um toque (sem arrastar) na pele leva o transdutor até ali; soltar o transdutor devolve a câmera. */
  private aoSoltar = (ev: PointerEvent) => {
    const a = this.apertou
    this.apertou = null
    if (this.arrastando === ev.pointerId) {
      this.arrastando = null
      this.controles.enabled = true
      this.renderer.domElement.style.cursor = this.sobreSonda ? 'grab' : ''
      return
    }
    if (ev.type === 'pointercancel' || !a || !this.aoTocarPele || Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) return
    const p = this.pontoNaPele(ev)
    if (p) this.aoTocarPele(p)
  }

  private aoRodar = (ev: WheelEvent) => {
    if (!this.aoGirarSonda || !this.acertaSonda(ev)) return
    ev.preventDefault()
    ev.stopImmediatePropagation()
    this.aoGirarSonda(ev.deltaY > 0 ? 5 : -5)
  }

  private redimensionar() {
    const largura = Math.max(1, this.recipiente.clientWidth)
    const altura = Math.max(1, this.recipiente.clientHeight)
    this.camera.aspect = largura / altura
    // No computador, os painéis de vidro cobrem a faixa da esquerda: o ombro desliza para a parte livre da tela.
    if (largura >= 700) this.camera.setViewOffset(largura, altura, -Math.min(200, largura * 0.22), 0, largura, altura)
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(largura, altura)
    this.pedirQuadro()
  }

  private pedirQuadro() {
    if (this.quadroPedido) return
    this.quadroPedido = true
    requestAnimationFrame(() => {
      this.quadroPedido = false
      // O amortecimento da órbita pede mais quadros enquanto a câmera ainda desliza.
      if (this.controles.update()) this.pedirQuadro()
      this.renderer.render(this.cena, this.camera)
    })
  }

  descartar() {
    this.observador.disconnect()
    this.controles.dispose()
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointerdown', this.aoApertar, { capture: true })
    canvas.removeEventListener('pointermove', this.aoMover)
    canvas.removeEventListener('pointerup', this.aoSoltar)
    canvas.removeEventListener('pointercancel', this.aoSoltar)
    canvas.removeEventListener('wheel', this.aoRodar, { capture: true })
    this.cena.traverse((o) => {
      if (o instanceof Mesh) {
        if (!this.compartilhadas.has(o.geometry)) o.geometry.dispose()
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for (const mat of mats) mat.dispose()
      }
    })
    this.textura.dispose()
    this.texturaAnatomia?.dispose()
    this.transdutor.descartar()
    this.ambiente?.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
