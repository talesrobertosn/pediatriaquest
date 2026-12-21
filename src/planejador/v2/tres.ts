/**
 * Palco 3D da v2 (hexápode, ossos 3D): fundo transparente sobre o visor cinza-carvão, luz de estúdio suave
 * (principal com sombra, preenchimento, contraluz e ambiente), sombra de contato no "chão", câmera orbital com
 * limites e amortecimento, enquadramento automático e toque (um dedo gira, pinça aproxima).
 * Só aparência: nenhum número sai daqui. Renderiza sob demanda (o Mac de 8 GB agradece).
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { aparelhoModesto } from '../modulos/implantes3d'

export interface Palco {
  renderer: THREE.WebGLRenderer
  cena: THREE.Scene
  cam: THREE.PerspectiveCamera
  ctl: OrbitControls
  /** pede um quadro (vários pedidos no mesmo quadro viram um) */
  render: () => void
  /** enquadra a caixa vista da direção `dir` (do alvo para a câmera); `transicao` anima */
  enquadrar: (caixa: THREE.Box3, dir?: THREE.Vector3, transicao?: boolean) => void
  /** luzes e chão em volta da caixa (chamar depois de pôr os objetos na cena) */
  iluminar: (caixa: THREE.Box3) => void
  /** reflexo de estúdio em cada material da cena que ainda não tem: forte no metal, discreto no resto */
  ambientar: () => void
  desmontar: () => void
}

/** Textura radial suave para a sombra de contato (mancha escura que some nas bordas). */
function manchaSombra(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(0.45, 'rgba(0,0,0,0.22)'); r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function criarPalco(el: HTMLElement, { cima, frente, fov = 30 }: { cima: THREE.Vector3; frente: THREE.Vector3; fov?: number }): Palco {
  // celular e aparelho com pouca memória: menos pixels e sombra menor (o resto já é sob demanda)
  const modesto = aparelhoModesto()
  const renderer = new THREE.WebGLRenderer({ antialias: !modesto || devicePixelRatio < 2, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(modesto ? 1.5 : 2, devicePixelRatio))
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.localClippingEnabled = true
  el.appendChild(renderer.domElement)
  const cena = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(renderer)
  const ambiente = pm.fromScene(new RoomEnvironment(), 0.04).texture
  const cam = new THREE.PerspectiveCamera(fov, 1, 1, 20000)
  cam.up.copy(cima)
  const ctl = new OrbitControls(cam, renderer.domElement)
  ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.rotateSpeed = 0.75; ctl.zoomSpeed = 0.9
  ctl.enablePan = false
  ctl.minPolarAngle = 0.14; ctl.maxPolarAngle = Math.PI - 0.14
  ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE }

  // luz de estúdio: principal quente com sombra, preenchimento frio, contraluz e céu/chão
  const hemi = new THREE.HemisphereLight(0xfbfaf7, 0x3a4046, 0.42)
  hemi.position.copy(cima)
  const principal = new THREE.DirectionalLight(0xfff1dc, 2.5)
  principal.castShadow = true
  principal.shadow.mapSize.set(modesto ? 1024 : 2048, modesto ? 1024 : 2048)
  principal.shadow.bias = -0.0004
  principal.shadow.normalBias = 0.6
  const preench = new THREE.DirectionalLight(0xe3ecff, 0.65)
  const contra = new THREE.DirectionalLight(0xffffff, 0.9)
  cena.add(hemi, principal, principal.target, preench, preench.target, contra, contra.target)
  // chão invisível que só recebe sombra + mancha de contato
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.2, depthWrite: false }))
  chao.receiveShadow = true
  const mancha = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: manchaSombra(), transparent: true, depthWrite: false }))
  chao.visible = mancha.visible = false
  cena.add(chao, mancha)

  let pedido = 0
  let anim: { de: THREE.Vector3; para: THREE.Vector3; alvoDe: THREE.Vector3; alvoPara: THREE.Vector3; t0: number } | null = null
  const quadro = (agora: number) => {
    pedido = 0
    if (anim) {
      const k = Math.min(1, (agora - anim.t0) / 420), e = 1 - Math.pow(1 - k, 3)
      cam.position.lerpVectors(anim.de, anim.para, e); ctl.target.lerpVectors(anim.alvoDe, anim.alvoPara, e)
      if (k >= 1) anim = null
    }
    const mudou = ctl.update()
    renderer.render(cena, cam)
    if ((mudou || anim) && !pedido) pedido = requestAnimationFrame(quadro)
  }
  const render = () => { if (!pedido) pedido = requestAnimationFrame(quadro) }
  ctl.addEventListener('change', render)

  const direita = new THREE.Vector3().crossVectors(frente, cima).normalize()
  const enquadrar = (caixa: THREE.Box3, dir = frente, transicao = false) => {
    const esfera = caixa.getBoundingSphere(new THREE.Sphere())
    const vfov = (cam.fov * Math.PI) / 180
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect)
    const dist = (esfera.radius / Math.sin(Math.min(vfov, hfov) / 2)) * 0.98
    const para = esfera.center.clone().add(dir.clone().normalize().multiplyScalar(dist))
    ctl.minDistance = dist * 0.28; ctl.maxDistance = dist * 2.4
    if (transicao) anim = { de: cam.position.clone(), para, alvoDe: ctl.target.clone(), alvoPara: esfera.center.clone(), t0: performance.now() }
    else { cam.position.copy(para); ctl.target.copy(esfera.center) }
    cam.near = Math.max(0.5, dist / 60); cam.far = dist * 12; cam.updateProjectionMatrix()
    render()
  }
  const iluminar = (caixa: THREE.Box3) => {
    const esfera = caixa.getBoundingSphere(new THREE.Sphere())
    const c = esfera.center, r = esfera.radius
    const em = (v: THREE.Vector3) => c.clone().add(v.multiplyScalar(r * 2.2))
    principal.position.copy(em(cima.clone().multiplyScalar(1.3).addScaledVector(frente, 0.7).addScaledVector(direita, -0.55)))
    preench.position.copy(em(frente.clone().multiplyScalar(0.9).addScaledVector(direita, 1).addScaledVector(cima, 0.1)))
    contra.position.copy(em(frente.clone().multiplyScalar(-1).addScaledVector(cima, 0.6).addScaledVector(direita, 0.3)))
    for (const l of [principal, preench, contra]) l.target.position.copy(c)
    const s = principal.shadow.camera
    principal.shadow.normalBias = r * 0.006; principal.shadow.bias = -0.0005
    s.left = s.bottom = -r * 1.15; s.right = s.top = r * 1.15; s.near = r * 0.5; s.far = r * 5; s.updateProjectionMatrix()
    // chão logo abaixo do ponto mais baixo (no sentido de `cima`)
    const cantos = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z))
    const baixo = Math.min(...cantos.map((p) => p.dot(cima)))
    const base = c.clone().addScaledVector(cima, baixo - c.dot(cima) - r * 0.015)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), cima)
    chao.position.copy(base); chao.quaternion.copy(q); chao.scale.setScalar(r * 6)
    mancha.position.copy(base).addScaledVector(cima, r * 0.002); mancha.quaternion.copy(q); mancha.scale.setScalar(r * 0.9)
    chao.visible = mancha.visible = true
    render()
  }

  const ambientar = () => {
    cena.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!m || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial || m.envMap) return
      m.envMap = ambiente; m.envMapIntensity = m.metalness > 0.5 ? 1.3 : 0.38; m.needsUpdate = true
    })
    render()
  }
  const tamanho = () => {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight)
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); render()
  }
  const ro = new ResizeObserver(tamanho); ro.observe(el); tamanho()
  const desmontar = () => {
    if (pedido) cancelAnimationFrame(pedido)
    ro.disconnect(); ctl.dispose()
    cena.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const x of mats) { for (const v of Object.values(x)) if (v instanceof THREE.Texture && v !== ambiente) v.dispose(); x.dispose() }
    })
    ambiente.dispose(); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove()
  }
  return { renderer, cena, cam, ctl, render, enquadrar, iluminar, ambientar, desmontar }
}

/** Rótulo redondo com número (haste do hexápode): sempre à vista, do tamanho certo em mm. */
export function rotuloNumero(n: string, cor: string, tam = 13): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = c.height = 96
  const g = c.getContext('2d')!
  g.beginPath(); g.arc(48, 48, 42, 0, Math.PI * 2); g.fillStyle = cor; g.fill()
  g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.92)'; g.stroke()
  g.fillStyle = '#fff'; g.font = '800 52px system-ui, -apple-system, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(n, 48, 51)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }))
  s.scale.set(tam, tam, 1); s.renderOrder = 20
  return s
}
