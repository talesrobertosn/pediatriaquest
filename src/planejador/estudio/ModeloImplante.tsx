/**
 * Seção "Modelo 3D" do Estúdio: importa STL, OBJ, GLB ou GLTF, tudo lido SÓ no navegador.
 * Este módulo (e o three.js) só é carregado quando a aba é aberta (lazy em Estudio.tsx).
 * Medidas e projeções vêm do núcleo puro (nucleo/malhaImplante.ts).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { teclaDesfazer, useHistorico } from './memoria'
import { blocoReferencia, conferirDimensoes, girarZ, malhaReferencia, NOME_REFERENCIA, paraGlb, paraObj, paraStlBinario, REFERENCIA_MM, ROTULO_REFERENCIA } from '../nucleo/referenciaSintetica'
import * as THREE from 'three'
import { novoCarregadorGltf } from '../modulos/gltf'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import {
  aplicarUnidade, ErroMalha, lerMalha, malhaDeGltf, medirMalha, PROCEDENCIA_IMPORTADO, projecoesImplante, ROTULO_UNIDADE,
  type MalhaLida, type Projecao, type Unidade,
} from '../nucleo/malhaImplante'

const f1 = (x: number) => x.toFixed(1).replace('.', ',')
const f0 = (x: number) => Math.round(x).toLocaleString('pt-BR')

/** glTF/GLB: junta os triângulos de todas as malhas, já na posição do mundo. */
export async function lerGltf(dados: ArrayBuffer): Promise<MalhaLida> {
  const gltf = await new Promise<{ scene: THREE.Group }>((ok, nok) => novoCarregadorGltf().parse(dados, '', ok, (e) => nok(new ErroMalha(`glTF/GLB malformado: ${(e as { message?: string }).message ?? 'não consegui ler o arquivo'}.`))))
  gltf.scene.updateMatrixWorld(true)
  const out: number[] = []
  const v = new THREE.Vector3()
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const pos = m.geometry.getAttribute('position'), idx = m.geometry.getIndex()
    const n = idx ? idx.count : pos.count
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z) }
  })
  if (!out.length) throw new ErroMalha('O glTF/GLB não tem nenhuma malha de triângulos.')
  return malhaDeGltf(Float32Array.from(out))
}

/** Visualização 3D (mm) com OrbitControls e metal PBR com reflexo de estúdio (mesmo padrão do Modulo3D). */
export function Visao3D({ tri, transparente = false }: { tri: Float32Array; transparente?: boolean }) {
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = raiz.current!
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparente })
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setClearColor(0x050807, transparente ? 0 : 1)
    el.appendChild(renderer.domElement)
    const cena = new THREE.Scene()
    const pm = new THREE.PMREMGenerator(renderer)
    cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    cena.add(new THREE.HemisphereLight(0xffffff, 0x223330, 0.6))
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(tri.slice(), 3))
    geo.computeVertexNormals()
    geo.computeBoundingBox(); geo.computeBoundingSphere()
    const c = geo.boundingBox!.getCenter(new THREE.Vector3())
    geo.translate(-c.x, -c.y, -c.z)
    const malha = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xb9c3c8, metalness: 0.9, roughness: 0.32, side: THREE.DoubleSide, envMapIntensity: 1.1 }))
    cena.add(malha)
    const raio = geo.boundingSphere!.radius || 1
    const cam = new THREE.PerspectiveCamera(30, 1, raio / 100, raio * 100)
    // enquadra a peça inteira pelo menor campo de visão (vertical ou horizontal): a vista em retrato estreita não corta
    const direcao = new THREE.Vector3(2.2, 1.4, 3.2).normalize()
    const enquadrar = () => { const v = THREE.MathUtils.degToRad(cam.fov), hz = 2 * Math.atan(Math.tan(v / 2) * cam.aspect); cam.position.copy(direcao).multiplyScalar((raio / Math.sin(Math.min(v, hz) / 2)) * 1.08); cam.lookAt(0, 0, 0) }
    let movido = false
    const ctl = new OrbitControls(cam, renderer.domElement)
    ctl.addEventListener('start', () => { movido = true })
    ctl.enableDamping = false
    const render = () => renderer.render(cena, cam)
    ctl.addEventListener('change', render)
    const tamanho = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!movido) { enquadrar(); ctl.update() } render() }
    const ro = new ResizeObserver(tamanho); ro.observe(el)
    tamanho()
    // teclado: setas giram 15°, + e − aproximam, 0 volta à vista inicial (o toque e o mouse usam o OrbitControls)
    const tecla = (e: KeyboardEvent) => {
      const sph = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target))
      const passo = Math.PI / 12
      if (e.key === 'ArrowLeft') sph.theta -= passo
      else if (e.key === 'ArrowRight') sph.theta += passo
      else if (e.key === 'ArrowUp') sph.phi = Math.max(0.05, sph.phi - passo)
      else if (e.key === 'ArrowDown') sph.phi = Math.min(Math.PI - 0.05, sph.phi + passo)
      else if (e.key === '+' || e.key === '=') sph.radius = Math.max(raio * 0.6, sph.radius / 1.2)
      else if (e.key === '-' || e.key === '_') sph.radius = Math.min(raio * 20, sph.radius * 1.2)
      else if (e.key === '0') { movido = false; ctl.target.set(0, 0, 0); enquadrar(); ctl.update(); render(); e.preventDefault(); return }
      else return
      e.preventDefault(); movido = true
      cam.position.copy(new THREE.Vector3().setFromSpherical(sph).add(ctl.target)); cam.lookAt(ctl.target); ctl.update(); render()
    }
    el.addEventListener('keydown', tecla)
    return () => { el.removeEventListener('keydown', tecla); ro.disconnect(); ctl.dispose(); geo.dispose(); (malha.material as THREE.Material).dispose(); pm.dispose(); renderer.dispose(); el.innerHTML = '' }
  }, [tri, transparente])
  return <div ref={raiz} className="vis3d" tabIndex={0} role="img" aria-label="Modelo 3D: arraste ou use as setas para girar; pinça, roda do mouse ou + e − para aproximar; 0 volta à vista inicial" />
}

/** Projeção em SVG, escala 1 px = 1 unidade de mm (viewBox em mm), grade de 10 mm e barra de escala. */
export function SvgProjecao({ p, titulo }: { p: Projecao; titulo: string }) {
  const m = 6
  const W = p.larguraMm + 2 * m, H = p.alturaMm + 2 * m
  const tick = p.alturaMm > 60 || p.larguraMm > 60 ? 10 : 5
  const linhasX = Array.from({ length: Math.floor(p.larguraMm / tick) + 1 }, (_, i) => i * tick)
  const linhasY = Array.from({ length: Math.floor(p.alturaMm / tick) + 1 }, (_, i) => i * tick)
  const pts = (q: { x: number; y: number }[]) => q.map((a) => `${(m + a.x).toFixed(2)},${(m + p.alturaMm - a.y).toFixed(2)}`).join(' ')
  const barra = tick * 2
  return (
    <figure className="proj">
      <figcaption>{titulo} · {f1(p.larguraMm)} × {f1(p.alturaMm)} mm</figcaption>
      <svg viewBox={`0 0 ${W} ${H + 10}`} role="img" aria-label={`${titulo}: ${f1(p.larguraMm)} por ${f1(p.alturaMm)} milímetros`}>
        <g stroke="#2b3836" strokeWidth={0.15}>
          {linhasX.map((x) => <line key={`x${x}`} x1={m + x} y1={m} x2={m + x} y2={m + p.alturaMm} />)}
          {linhasY.map((y) => <line key={`y${y}`} x1={m} y1={m + p.alturaMm - y} x2={m + p.larguraMm} y2={m + p.alturaMm - y} />)}
        </g>
        <polygon points={pts(p.casco)} fill="none" stroke="#a9b5b3" strokeWidth={0.25} strokeDasharray="1.2 1" />
        <polygon points={pts(p.contorno)} fill="rgba(79,179,165,.22)" stroke="#4fb3a5" strokeWidth={0.5} strokeLinejoin="round" />
        <g stroke="#f4cf7c" strokeWidth={0.6}><line x1={m} y1={H + 4} x2={m + barra} y2={H + 4} /><line x1={m} y1={H + 2.5} x2={m} y2={H + 5.5} /><line x1={m + barra} y1={H + 2.5} x2={m + barra} y2={H + 5.5} /></g>
        <text x={m + barra + 2} y={H + 5.2} fill="#f4cf7c" fontSize={3.6}>{barra} mm</text>
      </svg>
      <p className="nota">Contorno real da silhueta (resolução {f1(p.resolucaoMm)} mm); linha tracejada = casco convexo.</p>
    </figure>
  )
}

export const baixar = (nome: string, dados: BlobPart, tipo: string) => {
  const url = URL.createObjectURL(new Blob([dados], { type: tipo }))
  const a = document.createElement('a'); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url)
}
export const ALERTA_GENERICO = 'Modelo genérico ou importado: não corresponde a produto comercial validado. Dimensões a conferir; não serve para escolher implante nem para medir paciente.'

/** O que o Desfazer volta: o modelo aberto, a unidade e as medidas de referência, juntos. Só na memória da página. */
interface Estado3D { nome: string; lida: MalhaLida | null; unidade: Unidade; esperado: [number, number, number] | null }
const VAZIO_3D: Estado3D = { nome: '', lida: null, unidade: 'mm', esperado: null }

export default function ModeloImplante() {
  const h = useHistorico<Estado3D>('estudio:3d', VAZIO_3D)
  const { nome, lida, unidade, esperado } = h.atual
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState('')
  const pedido = useRef(0)
  useEffect(() => { const k = (e: KeyboardEvent) => teclaDesfazer(e, h); document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) })
  // acesso direto à peça: depois de abrir, a página vai até a peça e as medidas (foco no título);
  // "Voltar aos arquivos" devolve o foco ao botão "Ver peça e medidas"
  const tituloPeca = useRef<HTMLHeadingElement>(null), botaoVer = useRef<HTMLButtonElement>(null), irParaPeca = useRef(false)
  const verPeca = () => { const t = tituloPeca.current; if (!t) return; t.scrollIntoView({ block: 'start' }); t.focus({ preventScroll: true }) }
  const voltarArquivos = () => { const b = botaoVer.current; if (!b) return; b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }) }
  useEffect(() => { if (irParaPeca.current && h.atual.lida) { irParaPeca.current = false; requestAnimationFrame(verPeca) } })

  const abrir = async (f: File) => {
    const n = ++pedido.current
    setErro(''); setOcupado(f.name)
    try {
      const dados = await f.arrayBuffer()
      const ext = f.name.toLowerCase().split('.').pop()
      let m: MalhaLida
      if (ext === 'glb' || ext === 'gltf') {
        if (dados.byteLength > 60 * 1024 * 1024) throw new ErroMalha('Arquivo grande demais (limite 60 MB).')
        m = await lerGltf(dados)
      } else m = lerMalha(f.name, dados)
      if (n !== pedido.current) return
      // a referência conhecida continua valendo se o arquivo for a peça de referência baixada daqui
      irParaPeca.current = true
      h.definir({ nome: f.name, lida: m, unidade: m.unidadeAssumida, esperado: f.name.startsWith(NOME_REFERENCIA) ? REFERENCIA_MM : esperado })
    } catch (e) { if (n === pedido.current) setErro(`${e instanceof ErroMalha ? e.message : `Não consegui ler o arquivo: ${String(e)}`} O modelo anterior foi mantido.`) }
    finally { if (n === pedido.current) setOcupado('') }
  }
  const referencia = () => { ++pedido.current; setErro(''); setOcupado(''); irParaPeca.current = true; h.definir({ nome: `${NOME_REFERENCIA} (sintética, sem arquivo)`, lida: malhaReferencia(), unidade: 'mm', esperado: REFERENCIA_MM }) }

  const tri = useMemo(() => (lida ? aplicarUnidade(lida.tri, unidade) : null), [lida, unidade])
  const medidas = useMemo(() => (tri ? medirMalha(tri) : null), [tri])
  const proj = useMemo(() => (tri && medidas ? projecoesImplante(tri, medidas) : null), [tri, medidas])
  // a escala nunca é corrigida sozinha: a conferência só aponta a unidade ou a peça girada; quem troca é o usuário
  const conf = medidas && esperado ? conferirDimensoes([medidas.comprimentoMm, medidas.larguraMm, medidas.espessuraMm], esperado, unidade, 1, medidas.estanque ? medidas.volumeMm3 : undefined) : null
  const ehReferencia = lida?.formato === 'referencia'
  const proximo = !lida ? <>toque em <b>Abrir a peça de referência sintética</b> (sem enviar nada) ou abra um STL, OBJ ou GLB seu.</>
    : !esperado ? <>informe uma medida conhecida da peça em <b>Conferir escala</b>: é assim que se descobre se a unidade do arquivo está certa.</>
    : conf && !conf.confere ? <>as medidas não batem com a referência{conf.sugestao ? <>: troque a unidade para <b>{ROTULO_UNIDADE[conf.sugestao]}</b></> : conf.girada ? ': a peça parece girada no arquivo (o volume confere). Alinhe-a no programa de origem' : '; confira a unidade e a medida informada'}.</>
    : ehReferencia ? <>veja a peça e as medidas; depois baixe a peça em <b>STL</b>, <b>OBJ</b> ou <b>GLB</b> e reabra o arquivo com “Abrir modelo 3D”: as medidas devem continuar 40 × 20 × 10 mm.</>
    : <>escala conferida. Veja a peça e as medidas; se quiser, gire (arraste ou setas) e compare as projeções AP e lateral.</>

  return (
    <>
      <p className="proximo-estudio" role="status"><b>Próximo passo:</b> {proximo}</p>
      <div className="acoes desfazer-estudio">
        <button className="botao" disabled={!h.podeDesfazer} onClick={h.desfazer} title="Ctrl+Z">↶ Desfazer</button>
        <button className="botao" disabled={!h.podeRefazer} onClick={h.refazer} title="Ctrl+Shift+Z">↷ Refazer</button>
      </div>
      <section className="cartao">
        <h2>Modelo 3D do implante</h2>
        <p>Abra um modelo em STL, OBJ, GLB ou GLTF (até 60 MB). O arquivo é processado <b>só neste navegador</b>: nada é enviado a servidor nem guardado (recarregar a página o descarta).</p>
        <div className="acoes">
          <button className={lida ? 'botao' : 'botao primario'} onClick={referencia}>Abrir a peça de referência sintética</button>
          {lida && <button ref={botaoVer} className="botao primario" onClick={verPeca}>Ver peça e medidas</button>}
          <label className="botao">Abrir modelo 3D<input type="file" accept=".stl,.obj,.glb,.gltf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void abrir(f); e.target.value = '' }} /></label>
          {(nome || ocupado) && <span className="arquivo">{ocupado ? `${ocupado} · lendo…` : `${nome}${lida ? ` · ${lida.formato === 'referencia' ? 'gerada por código' : lida.formato}` : ''}`}</span>}
        </div>
        {erro && <p className="aviso" role="alert">{erro}</p>}
      </section>

      {lida && tri && medidas && proj && (
        <>
          <section className="cartao peca-medidas" aria-labelledby="titulo-peca">
            <div className="titulo-peca">
              <h2 id="titulo-peca" ref={tituloPeca} tabIndex={-1}>Peça e medidas</h2>
              <span className="chip-peca">{ehReferencia ? 'Sintético · não é implante' : 'Genérico · validação pendente'}</span>
              <button className="botao" onClick={voltarArquivos}>↑ Voltar aos arquivos</button>
            </div>
            <p className="selo-proc">{ehReferencia ? ROTULO_REFERENCIA : PROCEDENCIA_IMPORTADO}</p>
            <p className="alerta-generico" role="note">{ehReferencia ? 'Bloco sintético gerado por código para conferir escala e unidades; não é implante nem produto comercial.' : ALERTA_GENERICO}</p>
            <p className="medida-resumo"><b>{f1(medidas.comprimentoMm)} × {f1(medidas.larguraMm)} × {f1(medidas.espessuraMm)} mm</b> <span>nos eixos do arquivo ({medidas.eixos.comprimento.toUpperCase()}, {medidas.eixos.largura.toUpperCase()}, {medidas.eixos.espessura.toUpperCase()}), em {ROTULO_UNIDADE[unidade]}</span></p>
            {conf && !conf.confere && <p className="aviso" role="status">{conf.sugestao ? `Unidade incorreta? Com ${ROTULO_UNIDADE[conf.sugestao]} as medidas conferem com a referência.` : conf.girada ? 'Peça girada no arquivo: o volume confere, mas as medidas da caixa não. Nada foi corrigido.' : 'As medidas não conferem com a referência.'} Veja “Conferir escala” abaixo.</p>}
            <div className="duas">
              <Visao3D tri={tri} />
              <table className="tab-imp medidas">
                <caption>Medidas nos eixos do arquivo (a peça não é girada)</caption>
                <tbody>
                  <tr><th>Comprimento</th><td>{f1(medidas.comprimentoMm)} mm <small>(eixo {medidas.eixos.comprimento.toUpperCase()} do arquivo)</small></td></tr>
                  <tr><th>Largura</th><td>{f1(medidas.larguraMm)} mm <small>(eixo {medidas.eixos.largura.toUpperCase()} do arquivo)</small></td></tr>
                  <tr><th>Espessura</th><td>{f1(medidas.espessuraMm)} mm <small>(eixo {medidas.eixos.espessura.toUpperCase()} do arquivo)</small></td></tr>
                  <tr><th>Caixa delimitadora</th><td>{medidas.caixaMm.tamanho.map(f1).join(' × ')} mm</td></tr>
                  <tr><th>Triângulos</th><td>{f0(medidas.triangulos)}</td></tr>
                  <tr><th>Área de superfície</th><td>{f0(medidas.areaMm2)} mm²</td></tr>
                  <tr><th>Volume</th><td>{medidas.estanque ? `${f0(medidas.volumeMm3)} mm³ (${f1(medidas.volumeMm3 / 1000)} cm³)` : <span className="aviso-in">não confiável (malha aberta)</span>}</td></tr>
                  <tr><th>Malha estanque</th><td>{medidas.estanque ? 'sim' : `não (${medidas.arestasAbertas} arestas abertas)`}</td></tr>
                </tbody>
              </table>
            </div>
            <p className="nota">Comprimento, largura e espessura vêm da caixa delimitadora <b>nos eixos do arquivo</b> (maior, médio, menor). O Estúdio não gira a peça nem corrige a escala sozinho: se a peça estiver inclinada no arquivo, as medidas da caixa crescem; alinhe-a no programa de origem.</p>
            <div className="conferir">
              <label className="unid">Unidade do arquivo
                <select value={unidade} onChange={(e) => h.definir({ ...h.atual, unidade: e.target.value as Unidade })}>
                  {(Object.keys(ROTULO_UNIDADE) as Unidade[]).map((u) => <option key={u} value={u}>{ROTULO_UNIDADE[u]}</option>)}
                </select>
              </label>
              <fieldset className="esperado">
                <legend>Conferir escala: medidas conhecidas da peça (mm)</legend>
                {(['comprimento', 'largura', 'espessura'] as const).map((rot, i) => (
                  <label key={rot}>{rot}<input type="number" inputMode="decimal" min={0} step={0.1} value={esperado?.[i] ?? ''} onFocus={h.marcar}
                    onChange={(e) => { const v = [...(esperado ?? [0, 0, 0])] as [number, number, number]; v[i] = Number(e.target.value); h.definir({ ...h.atual, esperado: v.some((x) => x > 0) ? v : null }, false) }} /></label>
                ))}
              </fieldset>
            </div>
            {conf && <p className={conf.confere ? 'ok' : 'aviso'} role="status">{conf.confere
              ? `Escala conferida: medidas dentro de 1% da referência (${esperado!.join(' × ')} mm).`
              : `Não confere: diferença de ${conf.desviosPct.map((d) => `${d > 0 ? '+' : ''}${f1(d)}%`).join(', ')}.${conf.sugestao ? ` Com ${ROTULO_UNIDADE[conf.sugestao]} as medidas conferem.` : conf.girada ? ' Nenhuma unidade explica a diferença, mas o volume confere: a peça deve estar girada no arquivo. A escala não foi mudada; alinhe a peça no programa de origem.' : ''}`}
              {!conf.confere && conf.sugestao && <> <button className="botao" onClick={() => h.definir({ ...h.atual, unidade: conf.sugestao! })}>Usar {ROTULO_UNIDADE[conf.sugestao]}</button></>}</p>}
            <p className="nota">Assumi <b>{ROTULO_UNIDADE[lida.unidadeAssumida]}</b> para este formato. Se as dimensões não fizerem sentido para a peça, troque a unidade: tudo é recalculado e o Desfazer volta.</p>
            {[...lida.avisos, ...medidas.avisos].length > 0 && <ul className="problemas">{[...lida.avisos, ...medidas.avisos].map((a, k) => <li key={k}>{a}</li>)}</ul>}
            {ehReferencia && <div className="acoes">
              <span className="nota">Testar a reabertura:</span>
              <button className="botao" onClick={() => baixar(`${NOME_REFERENCIA}-mm.stl`, paraStlBinario(blocoReferencia()), 'model/stl')}>Baixar STL (mm)</button>
              <button className="botao" onClick={() => baixar(`${NOME_REFERENCIA}-mm.obj`, paraObj(blocoReferencia()), 'model/obj')}>Baixar OBJ (mm)</button>
              <button className="botao" onClick={() => baixar(`${NOME_REFERENCIA}.glb`, paraGlb(blocoReferencia()), 'model/gltf-binary')}>Baixar GLB (m)</button>
              <button className="botao" onClick={() => baixar(`${NOME_REFERENCIA}-girada-30-graus-mm.stl`, paraStlBinario(girarZ(blocoReferencia(), 30)), 'model/stl')}>Baixar STL girado 30°</button>
            </div>}
          </section>

          <section className="cartao">
            <h2>Projeções ortográficas (template)</h2>
            <p className="selo-proc">{ehReferencia ? ROTULO_REFERENCIA : PROCEDENCIA_IMPORTADO}</p>
            <div className="duas proj-par">
              <SvgProjecao p={proj.ap} titulo="AP (largura × comprimento)" />
              <SvgProjecao p={proj.lateral} titulo="Lateral (espessura × comprimento)" />
            </div>
          </section>
        </>
      )}
    </>
  )
}
