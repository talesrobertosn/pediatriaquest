/**
 * Ossos 3D na v2: as malhas do atlas (Z-Anatomy / BodyParts3D, CC BY-SA) numa cena de estúdio (luz suave,
 * osso marfim fosco, sombra de contato, câmera orbital com limites e enquadramento automático).
 * Os números vêm das MESMAS funções do módulo anterior (montarATJ, posicionarComponentes, montarSchatzker,
 * cortarPorPlano): cortes da ATJ perpendiculares ao eixo mecânico e redução da Schatzker II sintética por ICP.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { ORIGENS_ATJ_3D } from '../../modulos/referenciasAtj3d'
import { novoCarregadorGltf } from '../../modulos/gltf'
import { ativo } from '../../ativos'
import { EXEMPLO_ATLAS, LIMITES_ATLAS, montarATJ, montarSchatzker, posicionarComponentes, type ComponentesATJ3D, type DadosATJ, type ResATJ, type Schatzker3D } from '../../modulos/Modulo3D'
import { cortarPorPlano, type ResultadoCorte } from '../../nucleo/booleanas'
import { useHistoricoValores } from '../../modulos/historicoValores'
import { Cartoes, Instrucao, Passo, Seg, Tela, Termo, useFeitos } from '../Tela'
import { Icone } from '../icones'
import { criarPalco, type Palco } from '../tres'
import { aparelhoModesto, femoralGenerico } from '../../modulos/implantes3d'

type Caso = 'atj' | 'schatzker'
const CHAVE_MODO = 'oq-sp-atlas3d:modo'
const f1 = (x: number) => x.toFixed(1).replace('.', ',')
const limitar = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, v))
const PASSOS: Record<Caso, string[]> = { atj: ['Cortes', 'Componentes'], schatzker: ['Redução', 'Parafusos'] }
type Vista = 'frente' | 'lado' | 'tres' | 'inteiro'
// eixos do atlas: X mediolateral (lateral = −X no lado direito), Y longitudinal (proximal = −Y), Z anteroposterior (anterior = −Z)
const CIMA = new THREE.Vector3(0, -1, 0)
const DIRS: Record<Vista, THREE.Vector3> = {
  frente: new THREE.Vector3(0, -0.05, -1), lado: new THREE.Vector3(-1, -0.05, 0), tres: new THREE.Vector3(-0.62, -0.22, -0.76), inteiro: new THREE.Vector3(-0.25, -0.08, -1),
}
const DICA = {
  eixo: 'Linha do centro da cabeça femoral ao centro do joelho (fêmur) e do centro do joelho ao do tornozelo (tíbia).',
  icp: 'Iterative closest point: encaixa o fragmento no molde do outro lado, repetindo "achar o ponto mais próximo e ajustar".',
  molde: 'A tíbia do outro lado, espelhada: é a forma que a redução procura.',
}

function casoInicial(c?: Caso): Caso {
  if (c) return c
  try { const s = sessionStorage.getItem(CHAVE_MODO); if (s === 'schatzker' || s === 'atj') return s } catch { /* sem sessão */ }
  return 'atj'
}

/** osso: marfim fosco, levemente quente; nada de plástico brilhante */
const materialOsso = () => new THREE.MeshStandardMaterial({ color: 0xe3d6bb, roughness: 0.68, metalness: 0, side: THREE.DoubleSide })

export function Ossos3D({ caso: casoUrl }: { caso?: Caso }) {
  const [caso] = useState<Caso>(() => casoInicial(casoUrl))
  useEffect(() => { try { sessionStorage.setItem(CHAVE_MODO, caso) } catch { /* sem sessão */ } }, [caso])
  const hAtj = useHistoricoValores('atlas:atj', EXEMPLO_ATLAS.atj(), LIMITES_ATLAS.atj)
  const hSch = useHistoricoValores('atlas:schatzker', EXEMPLO_ATLAS.schatzker(), LIMITES_ATLAS.schatzker)
  const hv = caso === 'atj' ? hAtj : hSch
  const espF = hAtj.v.numeros.femurDistal, espT = hAtj.v.numeros.tibia, verComp = hAtj.v.opcoes.componentes === 'sim'
  const reducao = hSch.v.numeros.reducao
  const ultimos = useRef({ espF, espT, reducao }); ultimos.current = { espF, espT, reducao }
  const setEsp = (k: 'femurDistal' | 'tibia', x: number) => { if (Number.isFinite(x)) hAtj.editar(k, { numeros: { ...hAtj.v.numeros, [k]: limitar(x, LIMITES_ATLAS.atj.numeros[k]) }, opcoes: hAtj.v.opcoes }) }
  const setVerComp = (b: boolean) => hAtj.editar('componentes', { numeros: hAtj.v.numeros, opcoes: { componentes: b ? 'sim' : 'nao' } })
  const setReducao = (x: number, grupo = 'reducao') => hSch.editar(grupo, { numeros: { reducao: limitar(x, [0, 1]) }, opcoes: {} })
  const setReducaoRef = useRef(setReducao); setReducaoRef.current = setReducao

  const [explodida, setExplodida] = useState(false)
  const [inserto, setInserto] = useState<number | null | undefined>(undefined)
  const [falha, setFalha] = useState(false)
  const [res, setRes] = useState<ResATJ | null>(null)
  const [vol, setVol] = useState<{ f?: ResultadoCorte; t?: ResultadoCorte; erro?: string } | null>(null)
  const [icpInfo, setIcpInfo] = useState('')
  const [parafusos, setParafusos] = useState<Schatzker3D['parafusos']>([])
  const [carregando, setCarregando] = useState(true)
  const [progresso, setProgresso] = useState(0)
  const [vista, setVista] = useState<Vista>('tres')
  const [etapa, setEtapa] = useState(0)
  const feitos = useFeitos()
  const est = useRef<{ palco?: Palco; foco?: THREE.Box3; inteiro?: THREE.Box3; aplicarATJ?: (a: number, b: number) => ResATJ; dados?: DadosATJ; comps?: ComponentesATJ3D; geoF?: THREE.BufferGeometry; geoT?: THREE.BufferGeometry; sz?: Schatzker3D }>({})

  useEffect(() => {
    const palco = criarPalco(raiz.current!, { cima: CIMA, frente: DIRS.tres.clone().normalize(), fov: 28 })
    est.current.palco = palco
    const { cena, render } = palco
    const loader = novoCarregadorGltf()
    let vivo = true
    const sombrear = (o: THREE.Object3D) => o.traverse((x) => { if ((x as THREE.Mesh).isMesh) { x.castShadow = true; x.receiveShadow = true } })
    loader.load(caso === 'atj' ? ativo('ossos/membro_d.glb') : ativo('ossos/schatzker_d.glb'), (g) => {
      if (!vivo) return
      g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = materialOsso(); m.geometry.computeVertexNormals() } })
      cena.add(g.scene)
      if (caso === 'atj') {
        const { dados, aplicar } = montarATJ(cena, g.scene)
        Object.assign(est.current, { aplicarATJ: aplicar, dados, geoF: dados.femur.geometry, geoT: dados.tibia.geometry })
        setRes(aplicar(ultimos.current.espF, ultimos.current.espT))
        // componentes genéricos (Blender): cromo-cobalto acetinado, bandeja de titânio, polietileno fosco
        const metal = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e7, metalness: 1, roughness: 0.2, clearcoat: 0.25 })
        const tray = new THREE.MeshPhysicalMaterial({ color: 0xc3c9ce, metalness: 1, roughness: 0.34 })
        const pe = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.45, metalness: 0 })
        const pecas: Partial<ComponentesATJ3D> = {}
        const pegar = (nome: keyof ComponentesATJ3D, mat: THREE.Material) => loader.load(ativo(`implantes/joelho-${nome}.glb`), (gc) => {
          if (!vivo) return
          gc.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat })
          sombrear(gc.scene)
          pecas[nome] = gc.scene
          if (pecas.femur && pecas.tibia && pecas.inserto) {
            const c = pecas as ComponentesATJ3D
            cena.add(c.femur, c.tibia, c.inserto)
            est.current.comps = c
            palco.ambientar()
            setRes((r) => (r ? { ...r } : r))
          }
        }, undefined, () => { if (vivo) setFalha(true) })
        // Côndilos, flange anterior e sulco troclear. Incisura aberta para o inserto sem poste.
        const gFem = new THREE.Group(), mFem = new THREE.Mesh(femoralGenerico(aparelhoModesto()), metal)
        mFem.name = 'femur'; gFem.add(mFem); sombrear(gFem); pecas.femur = gFem
        pegar('tibia', tray); pegar('inserto', pe)
        const meio = dados.joelhoF.clone().lerp(dados.joelhoT, 0.5)
        est.current.foco = new THREE.Box3().setFromCenterAndSize(meio, new THREE.Vector3(110, 200, 110))
      } else {
        const sz = montarSchatzker(cena, g.scene, loader, render, { setIcpInfo, setReducao: (x, gr) => setReducaoRef.current(x, gr) }, ultimos.current.reducao)
        // cores mais calmas que as do módulo anterior (só aparência)
        ;(sz.frags.lat.material as THREE.MeshStandardMaterial).color.set(0xe6c27a)
        ;(sz.frags.dep.material as THREE.MeshStandardMaterial).color.set(0xe39a7e)
        est.current.sz = sz
        setParafusos(sz.parafusos)
        est.current.foco = new THREE.Box3().setFromCenterAndSize(sz.alvo.clone().add(new THREE.Vector3(5, 5, 0)), new THREE.Vector3(120, 150, 90))
      }
      sombrear(g.scene)
      const inteiro = new THREE.Box3().setFromObject(g.scene)
      est.current.inteiro = inteiro
      palco.iluminar(inteiro)
      palco.ambientar()
      palco.enquadrar(est.current.foco!, DIRS.tres)
      ;(window as unknown as Record<string, unknown>).__cena3d = { cena, cam: palco.cam, ctl: palco.ctl, render, renderer: palco.renderer }
      setCarregando(false)
    }, (ev) => { if (vivo && ev.total > 0) setProgresso(Math.round((100 * ev.loaded) / ev.total)) }, () => { if (vivo) setCarregando(false) })
    return () => { vivo = false; palco.desmontar(); est.current = {} }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caso])

  useEffect(() => { if (est.current.aplicarATJ) { setRes(est.current.aplicarATJ(espF, espT)); est.current.palco?.render() } }, [espF, espT])
  useEffect(() => {
    const { comps, dados } = est.current
    if (!comps || !dados || !res) return
    const ajuste = posicionarComponentes(comps, dados, res.planos, explodida && etapa === 1)
    setInserto(ajuste?.alturaInserto ?? null)
    const verPeca = !!ajuste && verComp && etapa === 1
    const separadas = verPeca && explodida
    for (const o of [comps.femur, comps.tibia, comps.inserto]) o.visible = verPeca
    // Na vista explodida as peças se afastam dos planos de corte apenas para inspeção.
    if (dados.femur.parent) dados.femur.parent.visible = !separadas
    est.current.palco?.cena.children.forEach(o => {
      if (o instanceof THREE.Line || (o instanceof THREE.Mesh && o.material.wireframe)) o.visible = !separadas
    })
    // a patela do atlas atravessaria o escudo femoral: some enquanto os componentes estão à vista
    const patela = est.current.palco?.cena.getObjectByName('patella_r')
    if (patela) patela.visible = !verPeca
    // só o corte distal é modelado: no passo dos componentes o fêmur fica translúcido para a peça aparecer inteira
    const mf = dados.femur.material as THREE.MeshStandardMaterial

    if (mf.transparent !== verPeca) { mf.transparent = verPeca; mf.opacity = verPeca ? 0.16 : 1; mf.depthWrite = !verPeca; mf.needsUpdate = true }
    // no passo dos componentes, o osso que sai (vermelho translúcido) dá lugar às peças
    est.current.palco?.cena.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.isMeshStandardMaterial && m.transparent && m.clippingPlanes?.length && m.color.getHex() === 0xff7a70) o.visible = !verPeca
    })
    est.current.palco?.render()
  }, [res, verComp, etapa, explodida])
  // volume ressecado (malha fechada, manifold-3d), recalculado quando o plano muda
  useEffect(() => {
    const { geoF, geoT } = est.current
    if (!res || !geoF || !geoT) return
    let vivo = true
    const pos = (g: THREE.BufferGeometry) => g.getAttribute('position').array as Float32Array
    const idx = (g: THREE.BufferGeometry) => (g.index ? Uint32Array.from(g.index.array as ArrayLike<number>) : undefined)
    const t = setTimeout(() => {
      Promise.all([cortarPorPlano(pos(geoF), idx(geoF), res.planos.nF, res.planos.dF), cortarPorPlano(pos(geoT), idx(geoT), res.planos.nT, res.planos.dT)])
        .then(([f, tb]) => vivo && setVol({ f, t: tb }))
        .catch((e) => vivo && setVol({ erro: String(e) }))
    }, 250)
    return () => { vivo = false; clearTimeout(t) }
  }, [res])
  useEffect(() => {
    const sz = est.current.sz
    if (!sz) return
    sz.atualizar(reducao)
    sz.placa.visible = reducao > 0.99
    est.current.palco?.render()
  }, [reducao, carregando])
  // passo Parafusos: os parafusos ficam DENTRO do osso; a tíbia e os fragmentos ficam translúcidos (como o fêmur no
  // passo Componentes da ATJ) e a linha tocada na tabela acende o parafuso correspondente (só aparência)
  const [aceso, setAceso] = useState<number | null>(null)
  useEffect(() => {
    const { sz, palco } = est.current
    if (!sz || !palco) return
    const ver = etapa === 1
    const restante = palco.cena.getObjectByName('tibia_restante') as THREE.Mesh | undefined
    for (const m of [restante, sz.frags.lat, sz.frags.dep]) {
      const mat = m?.material as THREE.MeshStandardMaterial | undefined
      if (!mat || mat.transparent === ver) continue
      mat.transparent = ver; mat.opacity = ver ? 0.3 : 1; mat.depthWrite = !ver; mat.needsUpdate = true
    }
    sz.placa.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || !m.name.startsWith('parafuso-')) return
      if (!m.userData.matOriginal) {
        m.userData.matOriginal = m.material
        const quente = (m.material as THREE.MeshStandardMaterial).clone(); quente.color.set(0xd9a441); quente.emissive = new THREE.Color(0x5a3a00)
        m.userData.matAceso = quente
      }
      const dy = Number(m.name.slice('parafuso-'.length))
      m.material = ver && dy === aceso ? m.userData.matAceso : m.userData.matOriginal
      m.renderOrder = ver ? 2 : 0
    })
    palco.render()
  }, [etapa, aceso, carregando, reducao])

  const raiz = useRef<HTMLDivElement>(null)
  const verDe = (v: Vista) => {
    setVista(v)
    const { palco, foco, inteiro } = est.current
    if (palco && foco && inteiro) palco.enquadrar(v === 'inteiro' ? inteiro : foco, DIRS[v], true)
  }

  // ---------------------------------------------------------------- painel
  let painel
  if (caso === 'atj') {
    if (etapa === 0) painel = <>
      <Instrucao n={1} titulo="Cortes" frase={<>Perpendiculares ao <Termo t="eixo mecânico" dica={DICA.eixo} />. Em vermelho, o osso que sai.</>} />
      <Passo rot="Fêmur distal" val={`${f1(espF)} mm`} menos={() => setEsp('femurDistal', espF - 0.5)} mais={() => setEsp('femurDistal', espF + 0.5)} />
      <Passo rot="Tíbia" val={`${f1(espT)} mm`} menos={() => setEsp('tibia', espT - 0.5)} mais={() => setEsp('tibia', espT + 0.5)} />
      {res && <Cartoes itens={[
        { ...ORIGENS_ATJ_3D.femur, rot: 'Fêmur', val: `${f1(res.femurM)} · ${f1(res.femurL)}`, un: 'mm', nota: 'medial · lateral' },
        { ...ORIGENS_ATJ_3D.tibia, rot: 'Tíbia', val: `${f1(res.tibiaM)} · ${f1(res.tibiaL)}`, un: 'mm', nota: 'medial · lateral' },
        { ...ORIGENS_ATJ_3D.volume, rot: 'Volume que sai', val: vol?.f && vol?.t ? `${f1(vol.f.removidoMm3 / 1000)} · ${f1(vol.t.removidoMm3 / 1000)}` : '—', un: 'cm³', nota: 'fêmur · tíbia' },
        { ...ORIGENS_ATJ_3D.eixo, rot: 'Eixo do modelo', val: `${f1(res.hka)}°`, nota: 'HKA coronal' },
      ]} />}
      {vol?.erro && <p className="v-aviso">Volume indisponível neste aparelho.</p>}
      <p className="v-nota">A espessura vale no lado mais saliente. Modelo do atlas, não é paciente.</p>
    </>
    else painel = <>
      <Instrucao n={2} titulo="Componentes" frase="Compare o componente femoral, o inserto e a bandeja com quilha." />
      <Seg cheio rotulo="Componentes" valor={verComp ? 'sim' : 'nao'} aoMudar={(v) => setVerComp(v === 'sim')} opcoes={[{ v: 'sim', r: 'Mostrar' }, { v: 'nao', r: 'Esconder' }]} />
      {verComp && inserto != null && <Seg cheio rotulo="Montagem" valor={explodida ? 'sim' : 'nao'} aoMudar={v => setExplodida(v === 'sim')} opcoes={[{ v: 'nao', r: 'Montada' }, { v: 'sim', r: 'Explodida' }]} />}
      {res && <Cartoes itens={[
        { ...ORIGENS_ATJ_3D.resseccao, rot: 'Ressecção tibial', val: f1(espT), un: 'mm', nota: 'osso retirado no ponto mais saliente' },
        { ...ORIGENS_ATJ_3D.inserto, rot: 'Altura do inserto', tamanho: 'atj-inserto', val: inserto != null ? f1(inserto) : '—', un: 'mm', nota: 'máxima na malha, independente do corte' },
      ]} />}
      {falha ? <p className="v-aviso">Não foi possível carregar os componentes.</p>
        : inserto === null && <p className="v-aviso">Sem contorno central para apoiar a bandeja neste corte. Peças ocultas. Revise a ressecção.</p>}
      <div role="note" aria-label="Limites do molde" style={{ display: 'grid', gap: 8 }}>
        {verComp && inserto != null && <p className="v-nota">{explodida
          ? 'Vista explodida. Gire para ver os dois côndilos, a flange anterior com sulco, o inserto claro e a quilha sob a bandeja. A separação é só visual.'
          : 'A bandeja fica dentro do contorno e pode deixar parte do osso exposta. No fêmur só simulamos o corte distal. Veja a quilha na vista explodida.'}</p>}
        <p className="v-nota"><strong>Conferir · molde genérico (forma aproximada).</strong> Proporções do modelo, sem fonte clínica. Não simula o encaixe nem seleciona tamanho comercial.</p>
        <a className="v-nota" target="_blank" rel="noreferrer" href="https://www.zimmerbiomet.com/content/dam/zb-corporate/en/education-resources/surgical-techniques/specialties/knee/persona-the-personalized-knee/persona-the-personalized-knee-surgical-technique1.pdf">Referência anatômica · Zimmer Biomet, Persona, pp. 25, 29, 33 e 45–46</a>
      </div>
    </>
  } else {
    if (etapa === 0) painel = <>
      <Instrucao n={1} titulo="Redução" frase={<>Reduza à mão ou pelo <Termo t="molde" dica={DICA.molde} /> com <Termo t="ICP" dica={DICA.icp} />.</>} />
      <label className="v-campo"><span style={{ fontWeight: 600, minWidth: 64 }}>Manual</span>
        <input type="range" min={0} max={1} step={0.01} value={reducao} onChange={(e) => setReducao(+e.target.value)} aria-label="Redução manual" />
        <b style={{ minWidth: 44, textAlign: 'right' }}>{Math.round(reducao * 100)}%</b></label>
      <button type="button" className="v-btn verde largo" onClick={() => est.current.sz?.rodarICP()}><Icone nome="varinha" tam={18} />Reduzir pelo molde</button>
      <Cartoes itens={[
        { rot: 'Afundamento', val: f1(8 * (1 - reducao)), un: 'mm', destaque: true, nota: 'depressão articular' },
        { rot: 'Cunha lateral', val: f1(5 * (1 - reducao)), un: 'mm', nota: 'descida' },
      ]} />
      {icpInfo && <ul className="v-o3-icp">{icpInfo.split(' · ').map((l) => <li key={l}>{l}</li>)}</ul>}
    </>
    else painel = <>
      <Instrucao n={2} titulo="Parafusos" frase="Comprimento de cada parafuso até a cortical oposta, com a fratura reduzida." />
      {reducao < 0.99 ? <p className="v-aviso">Reduzindo a fratura para mostrar a placa e os parafusos…</p> : (
        <table className="v-tabela">
          <thead><tr><th>Altura</th><th>Osso</th><th>Parafuso</th></tr></thead>
          <tbody>{parafusos.map((p) => <tr key={p.y} className={aceso === p.y ? 'on' : ''} style={{ cursor: 'pointer', background: aceso === p.y ? 'rgba(217,164,65,.18)' : undefined }}
            tabIndex={0} aria-pressed={aceso === p.y} onClick={() => setAceso(aceso === p.y ? null : p.y)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAceso(aceso === p.y ? null : p.y) } }}><td>{p.y} mm <small style={{ color: 'var(--v-suave)' }}>{p.y < 25 ? 'jangada' : 'bicortical'}</small></td><td>{f1(p.medido)}</td><td><b>{p.sugerido} mm</b></td></tr>)}</tbody>
        </table>
      )}
      <p className="v-nota">Osso translúcido neste passo; toque numa linha para acender o parafuso. Jangada para 5 mm antes da cortical; diáfise bicortical. Catálogo genérico.</p>
    </>
  }
  const rodape = etapa < PASSOS[caso].length - 1
    ? <button type="button" className="v-btn primario" onClick={() => { feitos.marcar(etapa); setEtapa(etapa + 1); if (caso === 'schatzker' && reducao < 0.99) est.current.sz?.rodarICP() }}>{PASSOS[caso][etapa + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn primario" href={caso === 'atj' ? '#/atlas-3d?caso=schatzker' : '#/atlas-3d?caso=atj'}>{caso === 'atj' ? 'Schatzker II em 3D' : 'Cortes da ATJ em 3D'}<Icone nome="seta" tam={18} /></a>

  const visor = <>
    <div ref={raiz} className="v-3d" role="img" aria-label="Ossos em 3D: arraste para girar, pinça ou roda para aproximar" />
    {/* pôster (imagem parada da mesma cena) enquanto a malha comprimida baixa; o 3D só carrega ao abrir esta tela */}
    {carregando && <div className="v-carregando3d com-poster" role="status">
      <img src={ativo(`posteres/atlas-3d-${caso}.webp`)} alt="" decoding="async" />
      <span>Carregando os ossos do atlas{progresso > 0 && progresso < 100 ? ` · ${progresso}%` : '…'}</span>
    </div>}
    <span className="v-selo"><i />{caso === 'atj' ? 'Ossos do atlas · não é paciente' : 'Fratura sintética'}</span>
    <div className="v-vistas" role="group" aria-label="Vista">
      {(['tres', 'frente', 'lado', 'inteiro'] as Vista[]).map((v) => <button key={v} type="button" className={vista === v ? 'on' : ''} aria-pressed={vista === v} onClick={() => verDe(v)}>{{ tres: '3/4', frente: 'Frente', lado: 'Lado', inteiro: 'Inteiro' }[v]}</button>)}
    </div>
    <div className="v-o3-legenda" aria-hidden="true">
      {caso === 'atj' ? (etapa === 1 && verComp && inserto != null
        ? <span>{explodida ? 'Peças separadas' : 'Montagem didática'}</span>
        : <><span><i style={{ background: '#ff7a70' }} />Osso que sai</span><span><i style={{ background: '#4fb3a5' }} />Eixos</span></>)
        : <><span><i style={{ background: '#e6c27a' }} />Cunha lateral</span><span><i style={{ background: '#e39a7e' }} />Depressão</span></>}
    </div>
    <span className="v-credito">Malhas: Z-Anatomy / BodyParts3D, CC BY-SA</span>
  </>

  const resumo = caso === 'atj' ? (res ? `Fêmur ${f1(res.femurM)} · ${f1(res.femurL)} mm · tíbia ${f1(res.tibiaM)} · ${f1(res.tibiaL)} mm` : undefined)
    : `Afundamento ${f1(8 * (1 - reducao))} mm · redução ${Math.round(reducao * 100)}%`
  return <Tela rota="atlas-3d" casoAtual={caso} passos={PASSOS[caso].map((x, i) => ({ rot: x, feito: feitos.feito(i) }))} passo={etapa} aoPasso={(i) => { setEtapa(i); if (caso === 'schatzker' && i === 1 && reducao < 0.99) est.current.sz?.rodarICP() }} visor={visor} painel={painel} rodape={rodape} resumo={resumo}
    desfazer={hv.desfazer} refazer={hv.refazer} podeDesfazer={hv.podeDesfazer} podeRefazer={hv.podeRefazer} />
}
