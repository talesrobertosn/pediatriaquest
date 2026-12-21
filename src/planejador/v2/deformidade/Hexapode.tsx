/**
 * Fixador hexápode na v2: dois anéis em perspectiva, seis hastes numeradas com cor e comprimento, deformidade em
 * 6 graus de liberdade e a correção dia a dia numa linha do tempo. Cálculos 100% do núcleo (nucleo/hexapode.ts),
 * pelas mesmas funções do módulo anterior (calcularHexapode); geometria sintética, didática: não gera prescrição.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { comprimentos, hexapodeSimetrico, IDENT, logSO3, matmul, matvec, rodrigues, transpose, type Deformidade, type Pose, type V } from '../../nucleo/hexapode'
import { calcularHexapode, EXEMPLO_HEXAPODE, LIMITES_HEXAPODE } from '../../modulos/ModuloHexapode'
import { useHistoricoValores } from '../../modulos/historicoValores'
import { Cartoes, Instrucao, Passo, Tela, Termo, useFeitos } from '../Tela'
import { Icone } from '../icones'
import { criarPalco, rotuloNumero, type Palco } from '../tres'
import { novoCarregadorGltf } from '../../modulos/gltf'
import { ativo } from '../../ativos'
import { resumoHastes, valorHexapode } from './direcoesHexapode'
import { cortarEmZ } from '../corteMalha'

// mesma geometria do módulo anterior (anéis de 160 mm, 150 mm entre eles, osteotomia no meio)
const RB = 80, H = 150, Z_OSTEO = 75
const NEUTRA: Pose = { r: IDENT, t: [0, 0, H] }
export const CORES_HASTES = ['#e5484d', '#f5a524', '#30a46c', '#12a594', '#3e63dd', '#8e4ec6']
const f1 = (x: number) => x.toFixed(1).replace('.', ',')
const PASSOS = ['Marcar', 'Plano', 'Conferir']
/** Calibrar fica na barra, desativado, para a numeração ser a mesma dos outros módulos */
const LACUNAS = [{ antes: 0, rot: 'Calibrar', motivo: 'Simulação em milímetros: não usa radiografia.' }]
const COMO_USAR = [
  ['Marcar', 'Mova o fragmento de cima para pôr a deformidade. A origem é o CORA, na osteotomia.'],
  ['Plano', 'Veja as seis hastes, uma cor cada, e quanto cada uma muda.'],
  ['Conferir', 'Corra os dias na linha do tempo: o anel volta ao alvo verde.'],
]
const DICA = {
  cora: 'Centro de rotação da angulação: onde os eixos dos dois fragmentos se cruzam. Aqui fica na altura da osteotomia.',
  haste: 'Cada haste liga os dois anéis por juntas nas pontas. Mudar o comprimento das seis move o anel de cima em 6 graus de liberdade.',
  ritmo: 'Quantos milímetros por dia o ponto que mais anda (na cortical, junto à osteotomia) pode se mover.',
}

function poseEm(ini: Pose, fim: Pose, s: number): Pose {
  const w = logSO3(matmul(fim.r, transpose(ini.r)))
  return { r: matmul(rodrigues([w[0] * s, w[1] * s, w[2] * s]), ini.r), t: [0, 1, 2].map((k) => ini.t[k] + (fim.t[k] - ini.t[k]) * s) as V }
}
const m4 = (p: Pose) => new THREE.Matrix4().set(p.r[0][0], p.r[0][1], p.r[0][2], p.t[0], p.r[1][0], p.r[1][1], p.r[1][2], p.t[1], p.r[2][0], p.r[2][1], p.r[2][2], p.t[2], 0, 0, 0, 1)
/** mesma geometria do núcleo, para as juntas (hexapodeSimetrico(80, 80, 12, 12)) */
const HEX = hexapodeSimetrico(RB, RB, 12, 12)

/** Anel de fixador: coroa achatada com furos, em metal acetinado. */
function anelGeo(): THREE.BufferGeometry {
  const fora = new THREE.Shape(); fora.absarc(0, 0, RB + 13, 0, Math.PI * 2, false)
  const dentro = new THREE.Path(); dentro.absarc(0, 0, RB - 9, 0, Math.PI * 2, true)
  fora.holes.push(dentro)
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2 + Math.PI / 36
    const furo = new THREE.Path(); furo.absarc(Math.cos(a) * (RB + 5.5), Math.sin(a) * (RB + 5.5), 2.2, 0, Math.PI * 2, true)
    fora.holes.push(furo)
  }
  const g = new THREE.ExtrudeGeometry(fora, { depth: 6, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 2, curveSegments: 96 })
  g.translate(0, 0, -3)
  return g
}

/**
 * Atlas (X mediolateral, Y longitudinal com proximal = −Y, Z anteroposterior com anterior = −Z) → hexápode
 * (Z para cima = proximal, Y para trás): eixo mecânico da tíbia (centro do joelho ao do tornozelo) vira o eixo Z;
 * a osteotomia fica a 120 mm da superfície articular, na altura Z_OSTEO, entre os anéis.
 */
function atlasParaHexapode(tib: THREE.Mesh): THREE.Matrix4 {
  const p = tib.geometry.getAttribute('position'), v = new THREE.Vector3()
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < p.count; i++) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(tib.matrixWorld).clone())
  const yMin = Math.min(...pts.map((q) => q.y)), yMax = Math.max(...pts.map((q) => q.y))
  const media = (f: (q: THREE.Vector3) => boolean) => { const s = pts.filter(f); return s.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / s.length) }
  const joelho = media((q) => q.y < yMin + 14), tornozelo = media((q) => q.y > yMax - 14)
  const eixo = tornozelo.clone().sub(joelho).normalize() // proximal → distal no atlas
  // troca de eixos (x, y, z) → (x, z, −y): proximal para +Z, anterior para −Y
  const troca = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1)
  const eixoHex = eixo.clone().applyMatrix4(troca).negate() // distal → proximal
  const alinhar = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(eixoHex, new THREE.Vector3(0, 0, 1)))
  const m = alinhar.multiply(troca)
  const topo = joelho.clone().applyMatrix4(m)
  return new THREE.Matrix4().makeTranslation(-topo.x, -topo.y, Z_OSTEO + 120 - topo.z).multiply(m)
}

/** Dois fios cruzados no anel (um acima e um abaixo dele), passando pelo osso, com o parafuso de fixação nas pontas. */
function fiosDoAnel(pai: THREE.Object3D, centro: THREE.Vector2, zAnel: number, angulos: [number, number], mat: THREE.Material, matPreso: THREE.Material) {
  const R = RB + 5.5
  const furos = Array.from({ length: 36 }, (_, k) => (k / 36) * Math.PI * 2 + Math.PI / 36)
  angulos.forEach((ang, i) => {
    // par de furos cuja corda passa mais perto do centro do osso, perto do ângulo pedido
    const dirAlvo = (ang * Math.PI) / 180
    let melhor = { a: 0, b: 0, custo: Infinity }
    for (const a of furos) for (const b of furos) {
      if (a >= b) continue
      const A = new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R), B = new THREE.Vector2(Math.cos(b) * R, Math.sin(b) * R)
      const d = B.clone().sub(A).normalize()
      const dist = Math.abs((centro.x - A.x) * d.y - (centro.y - A.y) * d.x)
      const dAng = Math.abs(Math.sin(Math.atan2(d.y, d.x) - dirAlvo))
      const custo = dist + dAng * 40
      if (custo < melhor.custo) melhor = { a, b, custo }
    }
    const zf = zAnel + (i === 0 ? 4.8 : -4.8)
    const A = new THREE.Vector3(Math.cos(melhor.a) * R, Math.sin(melhor.a) * R, zf), B = new THREE.Vector3(Math.cos(melhor.b) * R, Math.sin(melhor.b) * R, zf)
    const L = A.distanceTo(B) + 16
    const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, L, 10), mat)
    fio.position.copy(A).lerp(B, 0.5); fio.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
    fio.castShadow = true
    pai.add(fio)
    for (const P of [A, B]) {
      // parafuso de fixação do fio: cabeça sextavada e porca, atravessando o furo do anel
      const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 3.6, 6), matPreso)
      cab.rotation.x = Math.PI / 2; cab.position.set(P.x, P.y, zf + (i === 0 ? 0.6 : -0.6)); cab.castShadow = true
      const porca = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 3.6, 6), matPreso)
      porca.rotation.x = Math.PI / 2; porca.position.set(P.x, P.y, zAnel + (i === 0 ? -5.6 : 5.6)); porca.castShadow = true
      pai.add(cab, porca)
    }
  })
}

/** o que a câmera enquadra: os dois anéis com folga e um pouco dos fragmentos */
const QUADRO = new THREE.Box3(new THREE.Vector3(-RB - 20, -RB - 20, -75), new THREE.Vector3(RB + 20, RB + 20, H + 75))
type Vista = 'tres' | 'frente' | 'lado'
const DIRS: Record<Vista, THREE.Vector3> = { tres: new THREE.Vector3(0.62, -0.78, 0.34), frente: new THREE.Vector3(0, -1, 0.08), lado: new THREE.Vector3(1, 0, 0.08) }

export function Hexapode() {
  const hv = useHistoricoValores('hexapode:sintetico', EXEMPLO_HEXAPODE, LIMITES_HEXAPODE)
  const n = hv.v.numeros
  const d: Deformidade = useMemo(() => ({ angCoronal: n.angCoronal, angSagital: n.angSagital, rotAxial: n.rotAxial, transML: n.transML, transAP: n.transAP, transAxial: n.transAxial }), [n])
  const mudar = (grupo: string, novos: Record<string, number>) => hv.editar(grupo, { numeros: { ...n, ...novos }, opcoes: {} })
  const { ini, cron, lIni, lFim } = useMemo(() => calcularHexapode(d, n.taxa), [d, n.taxa])
  const s = n.progresso / 100
  const atual = useMemo(() => poseEm(ini, NEUTRA, s), [ini, s])
  const lAtual = comprimentos(HEX, atual)
  const dia = Math.round(s * cron.dias)
  const irDia = (k: number) => mudar('progresso', { progresso: (Math.max(0, Math.min(cron.dias, k)) / cron.dias) * 100 })

  const [etapa, setEtapa] = useState(0)
  const feitos = useFeitos()
  const [vista, setVista] = useState<Vista>('tres')
  const [tocando, setTocando] = useState(false)
  const [ossoCarga, setOssoCarga] = useState(0) // % da malha da tíbia baixado; 100 = pronta
  useEffect(() => {
    if (!tocando) return
    if (dia >= cron.dias) { setTocando(false); return }
    const t = setTimeout(() => irDia(dia + 1), cron.dias > 30 ? 160 : 380)
    return () => clearTimeout(t)
  })

  // ---------------------------------------------------------------- cena
  const raiz = useRef<HTMLDivElement>(null)
  const cena = useRef<{ palco?: Palco; atualizar?: (p: Pose) => void; caixa?: THREE.Box3 }>({})
  useEffect(() => {
    const palco = criarPalco(raiz.current!, { cima: new THREE.Vector3(0, 0, 1), frente: DIRS.tres.clone().normalize(), fov: 30 })
    const { cena: c } = palco
    const metal = new THREE.MeshStandardMaterial({ color: 0xc9d0d6, metalness: 0.85, roughness: 0.32 })
    const metalEscuro = new THREE.MeshStandardMaterial({ color: 0x6d757c, metalness: 0.8, roughness: 0.38 })
    const osso = new THREE.MeshStandardMaterial({ color: 0xe3d6bb, roughness: 0.68, metalness: 0 })
    const corte = new THREE.MeshStandardMaterial({ color: 0xe9b65c, roughness: 0.62, emissive: 0x3a2a08, emissiveIntensity: 0.35, side: THREE.DoubleSide })
    const metalFio = new THREE.MeshStandardMaterial({ color: 0xd9dee2, metalness: 1, roughness: 0.25 })
    const sombra = (m: THREE.Mesh) => { m.castShadow = true; m.receiveShadow = true; return m }
    const gAnel = anelGeo()
    const base = sombra(new THREE.Mesh(gAnel, metal)); c.add(base)
    const movel = new THREE.Group(); movel.matrixAutoUpdate = false; c.add(movel)
    movel.add(sombra(new THREE.Mesh(gAnel, metal)))
    // ossos REAIS do atlas (tíbia e fíbula direitas, Z-Anatomy / BodyParts3D) cortados na osteotomia; o fragmento de
    // cima anda com o anel móvel. Enquanto a malha carrega, nada de cilindro: só os anéis.
    const alvoMat = new THREE.MeshBasicMaterial({ color: 0x5fd0a0, transparent: true, opacity: 0.13, depthWrite: false })
    let vivo = true
    novoCarregadorGltf().load(ativo('ossos/membro_d.glb'), (g) => {
      if (!vivo) return
      const tib = g.scene.getObjectByName('tibia_r') as THREE.Mesh | undefined, fib = g.scene.getObjectByName('fibula_r') as THREE.Mesh | undefined
      if (!tib) return
      g.scene.updateMatrixWorld(true)
      const paraHex = atlasParaHexapode(tib)
      const fixar = (m: THREE.Mesh) => { const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld).applyMatrix4(paraHex); return geo }
      for (const m of [tib, fib]) {
        if (!m) continue
        const cort = cortarEmZ(fixar(m), Z_OSTEO)
        const distal = sombra(new THREE.Mesh(cort.abaixo, osso)); c.add(distal)
        c.add(new THREE.Mesh(cort.tampaAbaixo, corte))
        cort.acima.translate(0, 0, -H); cort.tampaAcima.translate(0, 0, -H)
        const prox = sombra(new THREE.Mesh(cort.acima, osso)); movel.add(prox)
        movel.add(new THREE.Mesh(cort.tampaAcima, corte))
        // alvo: o fragmento de cima na posição corrigida, verde translúcido
        const alvo = new THREE.Mesh(cort.acima, alvoMat); alvo.position.z = H; alvo.renderOrder = 2; c.add(alvo)
      }
      // fios de Kirschner tensionados: dois por anel, cruzados, presos ao anel por parafusos de fixação
      const tibGeo = fixar(tib)
      const centroEm = (zz: number) => {
        const pz = tibGeo.getAttribute('position'), cc = new THREE.Vector2(); let n = 0
        for (let i = 0; i < pz.count; i++) if (Math.abs(pz.getZ(i) - zz) < 4) { cc.x += pz.getX(i); cc.y += pz.getY(i); n++ }
        return n ? cc.multiplyScalar(1 / n) : cc
      }
      fiosDoAnel(c, centroEm(0), 0, [8, -62], metalFio, metalEscuro)
      fiosDoAnel(movel, centroEm(H), 0, [-14, 58], metalFio, metalEscuro)
      tibGeo.dispose()
      palco.ambientar()
      palco.render()
      setOssoCarga(100)
    }, (ev) => { if (vivo && ev.total > 0) setOssoCarga(Math.min(99, Math.round((100 * ev.loaded) / ev.total))) }, () => { if (vivo) setOssoCarga(100) })
    // hastes telescópicas: corpo colorido fixo + haste interna metálica que corre; juntas esféricas; número
    const corpoGeo = new THREE.CylinderGeometry(4.6, 4.6, 1, 24), varaGeo = new THREE.CylinderGeometry(2.3, 2.3, 1, 16), juntaGeo = new THREE.SphereGeometry(5.2, 20, 14)
    const hastes = CORES_HASTES.map((cor, i) => {
      const corpo = sombra(new THREE.Mesh(corpoGeo, new THREE.MeshStandardMaterial({ color: cor, metalness: 0.25, roughness: 0.38 })))
      const vara = sombra(new THREE.Mesh(varaGeo, metal))
      const jb = sombra(new THREE.Mesh(juntaGeo, metalEscuro)), jt = sombra(new THREE.Mesh(juntaGeo, metalEscuro))
      const rot = rotuloNumero(String(i + 1), cor, 16)
      c.add(corpo, vara, jb, jt, rot)
      jb.position.set(...HEX.b[i])
      return { corpo, vara, jt, rot }
    })
    const cimaY = new THREE.Vector3(0, 1, 0)
    const atualizar = (p: Pose) => {
      movel.matrix.copy(m4(p)); movel.matrixWorldNeedsUpdate = true
      HEX.b.forEach((b, i) => {
        const a = new THREE.Vector3(...b)
        const q = matvec(p.r, HEX.p[i]); const t = new THREE.Vector3(q[0] + p.t[0], q[1] + p.t[1], q[2] + p.t[2])
        const dir = t.clone().sub(a); const L = dir.length(); dir.normalize()
        const h = hastes[i], quat = new THREE.Quaternion().setFromUnitVectors(cimaY, dir)
        h.vara.position.copy(a).addScaledVector(dir, L / 2); h.vara.scale.set(1, L, 1); h.vara.quaternion.copy(quat)
        const lc = Math.min(74, L - 22)
        h.corpo.position.copy(a).addScaledVector(dir, 8 + lc / 2); h.corpo.scale.set(1, lc, 1); h.corpo.quaternion.copy(quat)
        h.jt.position.copy(t)
        const meio = a.clone().addScaledVector(dir, 8 + lc * 0.55)
        const fora = new THREE.Vector3(meio.x, meio.y, 0).normalize().multiplyScalar(11)
        h.rot.position.copy(meio).add(fora)
      })
      palco.render()
    }
    atualizar(ini)
    const caixa = new THREE.Box3(new THREE.Vector3(-RB - 14, -RB - 14, -120), new THREE.Vector3(RB + 14, RB + 14, H + 120))
    palco.iluminar(caixa)
    palco.ambientar()
    palco.enquadrar(QUADRO, DIRS.tres)
    cena.current = { palco, atualizar, caixa };
    (window as unknown as Record<string, unknown>).__hexapode = palco
    return () => { vivo = false; palco.desmontar(); cena.current = {} }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { cena.current.atualizar?.(atual) }, [atual])
  const verDe = (v: Vista) => {
    setVista(v)
    const p = cena.current.palco
    if (p) p.enquadrar(QUADRO, DIRS[v], true)
  }

  // ---------------------------------------------------------------- painel
  const deslizar = (k: keyof Deformidade, rot: string, dica: string, lim: number) => {
    const valor = valorHexapode(k, d[k])
    return (
      <label className="v-hx-campo">
        <span><Termo t={rot} dica={dica} /></span>
        <b>{valor}</b>
        <input type="range" min={-lim} max={lim} step={1} value={d[k]} onChange={(e) => mudar(k, { [k]: +e.target.value, progresso: 0 })} aria-label={rot} aria-valuetext={valor} />
      </label>
    )
  }
  const zerado = Object.values(d).every((x) => x === 0)
  let painel
  if (etapa === 0) painel = <>
    <Instrucao n={1} titulo="Marcar" frase={<>Mova o fragmento proximal da tíbia direita em torno do <Termo t="CORA" dica={DICA.cora} />. Leia a direção do distal em relação ao proximal, um eixo por vez.</>} />
    <div role="note"><p className="v-nota"><span className="v-conferir">conferir</span> O sentido dos eixos é uma regra do modelo, sem fonte.</p></div>
    <p className="v-nota">Este módulo 3D não usa radiografia de exemplo.</p>
    <div className="v-bloco"><h3>Angulação</h3>
      {deslizar('angCoronal', 'Coronal', 'De frente, o distal aponta para medial no varo e para lateral no valgo.', 30)}
      {deslizar('angSagital', 'Sagital', 'De perfil, o ápice é anterior no antecurvato e posterior no recurvato.', 30)}
      {deslizar('rotAxial', 'Rotação', 'Rotação em torno do eixo do osso.', 30)}
    </div>
    <div className="v-bloco"><h3>Translação</h3>
      {deslizar('transML', 'Mediolateral', 'Deslocamento de lado.', 20)}
      {deslizar('transAP', 'Anteroposterior', 'Deslocamento para frente ou para trás.', 20)}
      {deslizar('transAxial', 'Axial', 'Encurtamento ou alongamento ao longo do eixo do osso.', 20)}
    </div>
    <div className="v-hx-acoes">
      <button type="button" className="v-btn borda" onClick={() => hv.editar('tudo', { numeros: { ...EXEMPLO_HEXAPODE.numeros, taxa: n.taxa }, opcoes: {} })}>Exemplo</button>
      <button type="button" className="v-btn borda" disabled={zerado} onClick={() => hv.editar('tudo', { numeros: { ...n, angCoronal: 0, angSagital: 0, rotAxial: 0, transML: 0, transAP: 0, transAxial: 0, progresso: 0 }, opcoes: {} })}>Zerar</button>
    </div>
  </>
  else if (etapa === 1) painel = <>
    <Instrucao n={2} titulo="Plano" frase={<>Hastes: seis <Termo t="hastes" dica={DICA.haste} />, uma cor cada. Veja quanto cada uma muda.</>} />
    <div className="v-hx-hastes">
      {lIni.map((l, i) => {
        const delta = lFim[i] - l
        return (
          <div key={i} className="v-hx-haste">
            <i style={{ background: CORES_HASTES[i] }}>{i + 1}</i>
            <span className="v-hx-de">{f1(l)}<small>→</small>{f1(lFim[i])}<small> mm</small></span>
            <b className={Math.abs(delta) < 0.05 ? '' : delta > 0 ? 'alonga' : 'encurta'}>{Math.abs(delta) < 0.05 ? '0' : `${delta > 0 ? '+' : '−'}${f1(Math.abs(delta))}`} mm</b>
          </div>
        )
      })}
    </div>
    <p className="v-nota">Centro a centro das juntas. Verde alonga; vermelho encurta.</p>
  </>
  else painel = <>
    <Instrucao n={3} titulo="Conferir" frase="Correção: corra os dias na linha do tempo. O anel volta ao alvo verde." />
    <Cartoes itens={[
      { rot: 'Dias', val: String(cron.dias), destaque: true, nota: `a ${String(n.taxa).replace('.', ',')} mm/dia no ponto que mais anda` },
      { rot: 'Maior passo de haste', val: f1(cron.maiorVariacaoBarra), un: 'mm/dia' },
      { rot: 'Mudam de sentido', val: String(cron.barrasQueInvertem), nota: cron.barrasQueInvertem === 1 ? 'haste' : 'hastes' },
    ]} />
    <Passo rot={<Termo t="Ritmo" dica={DICA.ritmo} />} val={`${String(n.taxa).replace('.', ',')} mm/dia`}
      menos={() => mudar('taxa', { taxa: Math.max(0.25, n.taxa - 0.25), progresso: 0 })} mais={() => mudar('taxa', { taxa: Math.min(3, n.taxa + 0.25), progresso: 0 })} />
    <GraficoHastes linhas={cron.comprimentos} dia={dia} aoDia={irDia} />
    <p className="v-hx-discreto">Modelo sintético e didático. Não gera prescrição.</p>
  </>

  const rodape = etapa < 2
    ? <button type="button" className="v-btn primario" onClick={() => { feitos.marcar(etapa); setEtapa(etapa + 1) }}>{PASSOS[etapa + 1]}<Icone nome="seta" tam={18} /></button>
    : <button type="button" className="v-btn primario" onClick={() => { if (dia >= cron.dias) irDia(0); setTocando((t) => !t) }}>{tocando ? 'Pausar' : dia >= cron.dias ? 'Rever a correção' : 'Correr os dias'}<Icone nome={tocando ? 'menos' : 'seta'} tam={18} /></button>

  const visor = <>
    <div ref={raiz} className="v-3d" aria-label="Fixador hexápode em 3D: arraste para girar, pinça ou roda para aproximar" role="img" />
    {ossoCarga < 100 && <div className="v-carregando3d com-poster" role="status"><span>Carregando a tíbia do atlas{ossoCarga > 0 ? ` · ${ossoCarga}%` : '…'}</span></div>}
    <span className="v-selo"><i />Modelo sintético</span>
    <div className="v-vistas" role="group" aria-label="Vista">
      {(['tres', 'frente', 'lado'] as Vista[]).map((v) => <button key={v} type="button" className={vista === v ? 'on' : ''} aria-pressed={vista === v} onClick={() => verDe(v)}>{v === 'tres' ? '3/4' : v === 'frente' ? 'Frente' : 'Lado'}</button>)}
    </div>
    <div className="v-hx-tempo" aria-label="Linha do tempo da correção">
      <button type="button" className="v-hx-play" aria-label={tocando ? 'Pausar' : 'Correr os dias'} onClick={() => { if (dia >= cron.dias) irDia(0); setTocando((t) => !t) }}>
        {tocando ? <svg width="16" height="16" viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
          : <svg width="16" height="16" viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor" /></svg>}
      </button>
      <div className="v-hx-trilho">
        <div className="v-hx-marcas" aria-hidden="true">
          {Array.from({ length: cron.dias + 1 }, (_, k) => k).filter((k) => cron.dias <= 30 || k % 5 === 0 || k === cron.dias).map((k) => <i key={k} style={{ left: `${(k / cron.dias) * 100}%` }} className={k <= dia ? 'feito' : ''} />)}
        </div>
        <div className="v-hx-feito" style={{ width: `${(dia / cron.dias) * 100}%` }} />
        <input type="range" min={0} max={cron.dias} step={1} value={dia} onChange={(e) => { setTocando(false); irDia(+e.target.value) }} aria-label="Dia da correção" />
      </div>
      <span className="v-hx-dia"><b>Dia {dia}</b><small>de {cron.dias}</small></span>
    </div>
  </>

  const [comoUsar, setComoUsar] = useState(false)
  useEffect(() => {
    if (!comoUsar) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setComoUsar(false) }
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc)
  }, [comoUsar])
  const botaoComoUsar = <button type="button" className={`v-btn borda tu-botao${comoUsar ? ' on' : ''}`} onClick={() => setComoUsar((v) => !v)} aria-label="Como usar (T)" title="Como usar (T)"><Icone nome="info" tam={18} /><span className="rot">Como usar</span></button>
  return <><Tela rota="hexapode" lacunas={LACUNAS} acoesExtras={botaoComoUsar} aoTeclaT={() => setComoUsar((v) => !v)} passos={PASSOS.map((x, i) => ({ rot: x, feito: feitos.feito(i) }))} passo={etapa} aoPasso={setEtapa} visor={visor} painel={painel} rodape={rodape}
    resumo={`Dia ${dia} de ${cron.dias} · ${resumoHastes(lAtual)}`}
    desfazer={hv.desfazer} refazer={hv.refazer} podeDesfazer={hv.podeDesfazer} podeRefazer={hv.podeRefazer} />
    {comoUsar && <div className="v-menu-fundo" onClick={() => setComoUsar(false)}>
      <div className="v-menu" role="dialog" aria-label="Como usar o hexápode" onClick={(e) => e.stopPropagation()}>
        <div className="v-confirma">
          <h4>Como usar o hexápode</h4>
          {COMO_USAR.map(([t, x], i) => <p key={t}><b>{i + 2}. {t}.</b> {x}</p>)}
          <div className="v-confirma-botoes"><button type="button" className="v-btn primario" autoFocus onClick={() => setComoUsar(false)}>Entendi</button></div>
        </div>
      </div>
    </div>}</>
}

/** As seis hastes ao longo dos dias: uma linha por haste, na cor dela; toque escolhe o dia. */
function GraficoHastes({ linhas, dia, aoDia }: { linhas: number[][]; dia: number; aoDia: (d: number) => void }) {
  const W = 300, Hh = 132, m = { e: 30, d: 8, t: 8, b: 20 }
  const todos = linhas.flat(), lo = Math.floor(Math.min(...todos) - 2), hi = Math.ceil(Math.max(...todos) + 2)
  const nd = Math.max(1, linhas.length - 1)
  const x = (k: number) => m.e + (k / nd) * (W - m.e - m.d)
  const y = (l: number) => m.t + (1 - (l - lo) / (hi - lo)) * (Hh - m.t - m.b)
  const ref = useRef<SVGSVGElement>(null)
  const escolher = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const k = Math.round((((e.clientX - r.left) / r.width) * W - m.e) / (W - m.e - m.d) * nd)
    aoDia(Math.max(0, Math.min(nd, k)))
  }
  return (
    <figure className="v-hx-grafico">
      <figcaption>Comprimento das hastes por dia (mm)</figcaption>
      <svg ref={ref} viewBox={`0 0 ${W} ${Hh}`} onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); escolher(e) }} onPointerMove={(e) => { if (e.buttons) escolher(e) }} role="img" aria-label="Gráfico do comprimento das seis hastes ao longo dos dias">
        {[lo, (lo + hi) / 2, hi].map((v) => <g key={v}><line x1={m.e} x2={W - m.d} y1={y(v)} y2={y(v)} stroke="#dce2e0" /><text x={m.e - 5} y={y(v) + 3.5} textAnchor="end" fontSize="9.5" fill="#5b686c">{Math.round(v)}</text></g>)}
        <text x={m.e} y={Hh - 5} fontSize="9.5" fill="#5b686c">dia 0</text>
        <text x={W - m.d} y={Hh - 5} fontSize="9.5" fill="#5b686c" textAnchor="end">dia {nd}</text>
        {CORES_HASTES.map((c, i) => <polyline key={i} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" points={linhas.map((l, k) => `${x(k).toFixed(1)},${y(l[i]).toFixed(1)}`).join(' ')} />)}
        <line x1={x(dia)} x2={x(dia)} y1={m.t - 4} y2={Hh - m.b} stroke="#12181a" strokeWidth={1.4} />
        {CORES_HASTES.map((c, i) => <circle key={i} cx={x(dia)} cy={y(linhas[dia][i])} r={3.4} fill={c} stroke="#fff" strokeWidth={1.2} />)}
      </svg>
    </figure>
  )
}
