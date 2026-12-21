import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
  compor, comprimentos, cronograma, hexapodeSimetrico, IDENT, logSO3, matmul, matvec, noReferencialDoAnel, rodrigues,
  transformacaoDeformidade, transpose, type Deformidade, type Pose, type V,
} from '../nucleo/hexapode'
import { areaUtil, BarraDesfazer, f1, Painel } from './ui'
import { BarraPlano } from '../ui/BarraPlano'
import { useHistoricoValores } from './historicoValores'
import type { LimitesValores, ValoresModulo } from '../nucleo/valoresSessao'

/**
 * Fixador hexápode DIDÁTICO: anel de referência embaixo (fixo ao fragmento distal), anel móvel em cima
 * (preso ao fragmento proximal). A deformidade é dada em 6 eixos em torno da origem (CORA, na altura da
 * osteotomia); a correção leva o anel móvel da pose deformada à neutra. Geometria sintética: não é
 * nenhum fixador comercial, e o número de dias é ilustração, não prescrição.
 */
const RB = 80, RP = 80, H = 150, Z_OSTEO = 75
const HEX = hexapodeSimetrico(RB, RP, 12, 12)
const NEUTRA: Pose = { r: IDENT, t: [0, 0, H] }
const CORES = [0xff7a70, 0xf4cf7c, 0x6fd39a, 0x4fb3a5, 0x8fa8ff, 0xd99bff]
/** limites = os dos próprios controles (o arquivo não pode trazer nada que a tela não mostraria) */
export const LIMITES_HEXAPODE: LimitesValores = {
  numeros: { angCoronal: [-30, 30], angSagital: [-30, 30], rotAxial: [-30, 30], transML: [-20, 20], transAP: [-20, 20], transAxial: [-20, 20], progresso: [0, 100], taxa: [0.25, 3] },
  opcoes: {},
}
export const EXEMPLO_HEXAPODE: ValoresModulo = { numeros: { angCoronal: 15, angSagital: 8, rotAxial: 5, transML: 6, transAP: 0, transAxial: -4, progresso: 0, taxa: 1 }, opcoes: {} }
const deformidadeDe = (n: Record<string, number>): Deformidade => ({ angCoronal: n.angCoronal, angSagital: n.angSagital, rotAxial: n.rotAxial, transML: n.transML, transAP: n.transAP, transAxial: n.transAxial })
/** o mesmo cálculo do módulo, usado para recusar um arquivo cujos valores não fecham a conta */
export function calcularHexapode(d: Deformidade, taxa: number) {
  const mov = noReferencialDoAnel(transformacaoDeformidade(d), [0, 0, Z_OSTEO])
  const ini = compor(mov, NEUTRA)
  const risco: V[] = [[15, 0, Z_OSTEO - H], [-15, 0, Z_OSTEO - H], [0, 15, Z_OSTEO - H], [0, -15, Z_OSTEO - H]]
  return { ini, cron: cronograma(HEX, ini, NEUTRA, risco, taxa), lIni: comprimentos(HEX, ini), lFim: comprimentos(HEX, NEUTRA) }
}

function poseEm(ini: Pose, fim: Pose, s: number): Pose {
  const w = logSO3(matmul(fim.r, transpose(ini.r)))
  return { r: matmul(rodrigues([w[0] * s, w[1] * s, w[2] * s]), ini.r), t: [0, 1, 2].map((k) => ini.t[k] + (fim.t[k] - ini.t[k]) * s) as V }
}
const m4 = (p: Pose) => new THREE.Matrix4().set(p.r[0][0], p.r[0][1], p.r[0][2], p.t[0], p.r[1][0], p.r[1][1], p.r[1][2], p.t[1], p.r[2][0], p.r[2][1], p.r[2][2], p.t[2], 0, 0, 0, 1)

export function ModuloHexapode() {
  // desfazer, refazer e a sessão (voltar à rota não perde o trabalho); o plano salvo usa os mesmos valores
  const hv = useHistoricoValores('hexapode:sintetico', EXEMPLO_HEXAPODE, LIMITES_HEXAPODE)
  const n = hv.v.numeros
  const d = useMemo(() => deformidadeDe(n), [n])
  const s = n.progresso / 100, taxa = n.taxa
  const mudar = (grupo: string, novos: Record<string, number>) => hv.editar(grupo, { numeros: { ...n, ...novos }, opcoes: {} })
  const raiz = useRef<HTMLDivElement>(null)
  const cenaRef = useRef<{ atualizar?: (p: Pose) => void }>({})

  // movimento corrigida → deformada em torno da origem (no plano da osteotomia), aplicado ao anel móvel
  const { ini, cron, lIni, lFim } = useMemo(() => calcularHexapode(d, taxa), [d, taxa])
  const atual = useMemo(() => poseEm(ini, NEUTRA, s), [ini, s])
  const lAtual = comprimentos(HEX, atual)

  useEffect(() => {
    const el = raiz.current!
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setClearColor(0x050807)
    el.appendChild(renderer.domElement)
    const cena = new THREE.Scene()
    cena.add(new THREE.HemisphereLight(0xffffff, 0x223330, 1.2))
    const luz = new THREE.DirectionalLight(0xffffff, 1.5); luz.position.set(300, -400, 500); cena.add(luz)
    const cam = new THREE.PerspectiveCamera(32, 1, 1, 5000); cam.up.set(0, 0, 1)
    cam.position.set(420, -560, 260)
    const ctl = new OrbitControls(cam, renderer.domElement); ctl.target.set(0, 0, H / 2); ctl.update()
    const render = () => renderer.render(cena, cam)
    ctl.addEventListener('change', render)
    const tamanho = () => { const { w, h } = areaUtil(el); renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); render() }
    new ResizeObserver(tamanho).observe(el)

    const metal = new THREE.MeshStandardMaterial({ color: 0x9aa6a3, metalness: 0.6, roughness: 0.35 })
    const osso = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.8 })
    const anel = () => { const m = new THREE.Mesh(new THREE.TorusGeometry(RB + 6, 4, 12, 96), metal); return m }
    const base = anel(); cena.add(base)
    const movel = new THREE.Group(); movel.matrixAutoUpdate = false; cena.add(movel)
    movel.add(anel())
    // fragmentos ósseos (cilindros didáticos), osteotomia em Z_OSTEO
    const cil = (h: number) => { const g = new THREE.CylinderGeometry(14, 14, h, 40); g.rotateX(Math.PI / 2); return g }
    const distal = new THREE.Mesh(cil(Z_OSTEO + 120), osso); distal.position.z = (Z_OSTEO - 120) / 2; cena.add(distal)
    const prox = new THREE.Mesh(cil(H - Z_OSTEO + 120), osso); prox.position.z = (Z_OSTEO - H + 120) / 2; movel.add(prox)
    // eixo de referência (onde o fragmento proximal deve chegar)
    // volume translúcido + contorno das extremidades: lê como alvo, sem o serrilhado do aramado
    const gFant = cil(H - Z_OSTEO + 120)
    const fant = new THREE.Mesh(gFant, new THREE.MeshBasicMaterial({ color: 0x6fd39a, transparent: true, opacity: 0.12, depthWrite: false }))
    fant.add(new THREE.LineSegments(new THREE.EdgesGeometry(gFant, 20), new THREE.LineBasicMaterial({ color: 0x6fd39a, transparent: true, opacity: 0.7 })))
    fant.position.z = (Z_OSTEO + H + 120) / 2; cena.add(fant)
    const barras = CORES.map((c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1, 16), new THREE.MeshStandardMaterial({ color: c, metalness: 0.3, roughness: 0.4 })); cena.add(m); return m })
    const juntas = HEX.b.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), metal); cena.add(m); return m })
    HEX.b.forEach((b, i) => juntas[i].position.set(...b))
    const cima = new THREE.Vector3(0, 1, 0)
    cenaRef.current.atualizar = (p: Pose) => {
      movel.matrix.copy(m4(p)); movel.matrixWorldNeedsUpdate = true
      HEX.b.forEach((b, i) => {
        const a = new THREE.Vector3(...b)
        const q = matvec(p.r, HEX.p[i]); const t = new THREE.Vector3(q[0] + p.t[0], q[1] + p.t[1], q[2] + p.t[2])
        const dir = t.clone().sub(a); const L = dir.length()
        barras[i].position.copy(a).addScaledVector(dir, 0.5); barras[i].scale.set(1, L, 1)
        barras[i].quaternion.setFromUnitVectors(cima, dir.normalize())
      })
      render()
    }
    cenaRef.current.atualizar(atual)
    return () => { ctl.dispose(); renderer.dispose(); el.removeChild(renderer.domElement) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { cenaRef.current.atualizar?.(atual) }, [atual])

  const campo = (k: keyof Deformidade, rot: string, min: number, max: number, un: string) => (
    <label className="campo"><span style={{ width: 118 }}>{rot}</span><input type="range" min={min} max={max} step={1} value={d[k]} onChange={(e) => mudar(k, { [k]: +e.target.value, progresso: 0 })} /><b style={{ width: 44, textAlign: 'right' }}>{d[k]} {un}</b></label>
  )
  return (
    <div className="modulo">
      <div className="tela3d" ref={raiz} />
      <aside>
        <BarraDesfazer a={hv} objeto="valores" />
        <BarraPlano chaveSessao="hexapode:sintetico" conteudo="a deformidade (6 eixos), a progressão e a taxa diária"
          esperado={{ modulo: 'hexapode', nomeModulo: 'Fixador hexápode', caso: 'hexapode-sintetico', nomeCaso: 'modelo sintético', lado: null, marcos: [], numeros: LIMITES_HEXAPODE.numeros, opcoes: LIMITES_HEXAPODE.opcoes,
            ensaio: (_m, num) => { const r = calcularHexapode(deformidadeDe(num), num.taxa); return [r.lIni, r.lFim, r.cron.dias, r.cron.maiorVariacaoBarra] } }}
          valores={() => ({ marcos: {}, ...hv.v })} padrao={{ marcos: {}, ...EXEMPLO_HEXAPODE }}
          aplicarValores={(p) => hv.aplicar({ numeros: p.numeros, opcoes: {} })} marcos={hv.plano} />
        <Painel titulo="Deformidade (6 eixos)">
          {campo('angCoronal', 'Angulação coronal', -30, 30, '°')}
          {campo('angSagital', 'Angulação sagital', -30, 30, '°')}
          {campo('rotAxial', 'Rotação axial', -30, 30, '°')}
          {campo('transML', 'Translação mediolateral', -20, 20, 'mm')}
          {campo('transAP', 'Translação anteroposterior', -20, 20, 'mm')}
          {campo('transAxial', 'Translação axial', -20, 20, 'mm')}
          <p className="nota">Origem na altura da osteotomia (CORA: centro de rotação da angulação), no eixo do osso. Anéis de {2 * RB} mm, {H} mm entre eles.</p>
        </Painel>
        <Painel titulo="Correção">
          <label className="campo"><span>Progresso</span><input type="range" min={0} max={1} step={0.01} value={s} onChange={(e) => mudar('progresso', { progresso: Math.round(+e.target.value * 100) })} /><b>{Math.round(s * 100)}%</b></label>
          <table className="barras">
            <thead><tr><th>Barra</th><th>Inicial</th><th>Agora</th><th>Final</th></tr></thead>
            <tbody>{lIni.map((l, i) => (
              <tr key={i}><td><i style={{ background: `#${CORES[i].toString(16).padStart(6, '0')}` }} />{i + 1}</td><td>{f1(l)}</td><td><b>{f1(lAtual[i])}</b></td><td>{f1(lFim[i])}</td></tr>
            ))}</tbody>
          </table>
          <p className="nota">Comprimento centro a centro das juntas (mm), por cinemática inversa: L = ‖R·p + t − b‖.</p>
        </Painel>
        <Painel titulo="Ritmo (ilustração)">
          <label className="campo"><span>mm/dia no ponto em risco</span><input type="number" min={0.25} max={3} step={0.25} value={taxa} onChange={(e) => { const t = +e.target.value; if (Number.isFinite(t)) mudar('taxa', { taxa: Math.min(3, Math.max(0.25, t)) }) }} /></label>
          <div className="linha"><span>Dias para corrigir</span><b>{cron.dias}</b></div>
          <div className="linha"><span>Maior mudança de barra num dia</span><b>{f1(cron.maiorVariacaoBarra)} mm</b></div>
          <div className="linha"><span>Barras que mudam de sentido</span><b>{cron.barrasQueInvertem}</b></div>
          <p className="aviso">Didático: geometria sintética, trajetória geodésica simples. Não gera prescrição diária; um cronograma real exige a geometria do fixador, as convenções do fabricante e o protocolo clínico.</p>
        </Painel>
      </aside>
    </div>
  )
}
