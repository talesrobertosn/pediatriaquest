// Prévia do ultrassom de uma região sem navegador: decodifica as camadas do Atlas 3D (Draco), monta o volume como o
// trabalhador da página faz e grava um PNG de cada corte clássico, o corte anatômico do mesmo plano
// (<corte>-anatomia.png) e os dois juntos (<corte>-sobreposicao.png). Serve para ajustar tecidos, cores e cortes.
// Uso: REGIAO=punho node scripts/ultrassom/previa.mjs [pasta de saída]   (padrão: .oq/ultrassom-previa/<região>, fora do git)
// Sem REGIAO, o ombro. VISTA=<id> grava só um corte.
// Com CLASSES=1 grava também o mapa de tecidos de cada corte e conta as bolsas.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { deflateSync } from 'node:zlib'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const RAIZ = resolve(import.meta.dirname, '..', '..')
const ATLAS = join(RAIZ, 'public', 'atlas3d', 'v1')
const SAIDA = resolve(process.argv[2] ?? join(RAIZ, '.oq', 'ultrassom-previa', process.env.REGIAO ?? 'ombro'))
mkdirSync(SAIDA, { recursive: true })

// 1. Os módulos da cena, empacotados como no teste.
const temp = join(tmpdir(), `previa-us-${process.pid}.mjs`)
await build({
  stdin: {
    contents: `export * from './src/ultrassom/cena/voxelizar'; export { regiaoPorId } from './src/ultrassom/regioes/index.ts'; export { pintarModelo } from './src/ultrassom/cena/obstetricia'; export { modeloPorChave } from './src/ultrassom/regioes/modelos'; export * from './src/ultrassom/cena/tecidos';
      export { PROBES } from './src/ultrassom/motor/probe'; export { buildSurfaceMap, SkinSurface } from './src/ultrassom/motor/surface'; export { frameFromPose } from './src/ultrassom/motor/probe';
      export { UltrasoundSimulator, DEFAULT_SETTINGS, pixelToPlane } from './src/ultrassom/motor/simulate'; export { planeToWorld } from './src/ultrassom/motor/probe';
      export { desenharCorte, paletaDoCorte } from './src/ultrassom/cena/corte'; export { campoDosNervos } from './src/ultrassom/cena/fasciculos';
      export { comprimirVeias, voxelsDeVeia } from './src/ultrassom/cena/compressao'; export { pontoDePeleMaisPerto, pontoDeFrente } from './src/ultrassom/cena/mira'; export { medirFibras, aplicarAnisotropia } from './src/ultrassom/cena/anisotropia'; export { realcarRefletores } from './src/ultrassom/cena/realce'; export { girarPosicoes } from './src/ultrassom/regioes/giro'; export { campoDeFluxoDosMembros, vasosComoIliacas } from './src/ultrassom/cena/fluxo'`,
    resolveDir: RAIZ, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: temp, logLevel: 'error',
})
const m = await import(temp)
// LINHAS=<n>: quantas linhas de varredura a sonda usa (para comparar a nitidez da imagem).
if (process.env.LINHAS) { m.PROBES.linear.lines = Number(process.env.LINHAS); m.PROBES.curvilinear.lines = Math.round(Number(process.env.LINHAS) * 1.2) }
rmSync(temp)

// 2. Draco, com o decodificador que o próprio site serve.
const require = createRequire(import.meta.url)
// O pacote é "type": "module"; uma cópia .cjs deixa o require tratar o decodificador como CommonJS.
const copia = join(tmpdir(), `draco-${process.pid}.cjs`)
writeFileSync(copia, readFileSync(join(ATLAS, 'draco', 'draco_decoder.js')))
const Modulo = require(copia)
rmSync(copia)
const draco = await new Promise((ok) => Modulo({ onModuleLoaded: (d) => ok(d) }))

function lerGlb(arquivo, querer) {
  const buf = readFileSync(join(ATLAS, 'modelos', arquivo))
  const tamJson = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + tamJson).toString('utf8'))
  const bin = buf.subarray(20 + tamJson + 8)
  const saida = new Map()
  for (const no of json.nodes ?? []) {
    if (no.mesh === undefined || !no.name || !querer.has(no.name)) continue
    if (no.matrix || no.translation || no.rotation || no.scale) throw new Error(`nó com transformação: ${no.name}`)
    const prim = json.meshes[no.mesh].primitives[0]
    const ext = prim.extensions?.KHR_draco_mesh_compression
    if (!ext) throw new Error(`sem Draco: ${no.name}`)
    const bv = json.bufferViews[ext.bufferView]
    const bytes = new Int8Array(bin.buffer, bin.byteOffset + (bv.byteOffset ?? 0), bv.byteLength)
    const dec = new draco.Decoder()
    const db = new draco.DecoderBuffer()
    db.Init(bytes, bytes.length)
    const malha = new draco.Mesh()
    const st = dec.DecodeBufferToMesh(db, malha)
    if (!st.ok()) throw new Error(st.error_msg())
    const atr = dec.GetAttributeByUniqueId(malha, ext.attributes.POSITION)
    const nPontos = malha.num_points()
    const nVal = nPontos * 3
    let p = draco._malloc(nVal * 4)
    dec.GetAttributeDataArrayForAllPoints(malha, atr, draco.DT_FLOAT32, nVal * 4, p)
    const posicoes = new Float32Array(draco.HEAPF32.buffer, p, nVal).slice()
    draco._free(p)
    const nInd = malha.num_faces() * 3
    p = draco._malloc(nInd * 4)
    dec.GetTrianglesUInt32Array(malha, nInd * 4, p)
    const indices = new Uint32Array(draco.HEAPU32.buffer, p, nInd).slice()
    draco._free(p)
    draco.destroy(malha); draco.destroy(db); draco.destroy(dec)
    saida.set(no.name, { posicoes, indices })
  }
  return saida
}

const R = m.regiaoPorId(process.env.REGIAO, process.env.SEMANAS)
const cat = JSON.parse(readFileSync(join(ATLAS, 'estruturas.json'), 'utf8'))
const escolhidas = R.modelo ? [] : cat.estruturas.map((e) => ({ e, papel: R.papel(e) })).filter((x) => x.papel)
const querer = new Set(escolhidas.map((x) => x.e.id))
const geo = new Map()
for (const c of R.camadas) for (const [k, v] of lerGlb(cat.camadas[c].arquivo, querer)) geo.set(k, R.giro ? { ...v, posicoes: m.girarPosicoes(R.giro, v.posicoes) } : v)
const malhas = escolhidas.filter((x) => geo.has(x.e.id)).map(({ e, papel }) => ({
  id: e.id, papel, tendaoAteMm: R.tendoes[e.id]?.ateMm, tendaoAteAbaixoDoTopoMm: R.tendoes[e.id]?.abaixoDoTopoMm,
  tecido: R.orgaos?.[e.id]?.tecido, tecidoCasca: R.orgaos?.[e.id]?.casca, prioridade: R.orgaos?.[e.id]?.prioridade, tubo: R.orgaos?.[e.id]?.tubo, paredeMm: R.orgaos?.[e.id]?.paredeMm, ...geo.get(e.id),
}))
console.log(`${R.nome}: ${malhas.length} malhas (${escolhidas.length} escolhidas)${malhas.length > 250 ? ' ACIMA DE 250 RÓTULOS' : ''}`)
const SONDA = R.sonda ?? 'linear'
const CONVEXO = SONDA === 'curvilinear' ? { raioMm: m.PROBES.curvilinear.faceRadiusMm, meioAnguloRad: (m.PROBES.curvilinear.fovDeg * Math.PI) / 360 } : null

// 3. O volume, como no trabalhador.
let t = performance.now()
const cena = R.modelo ? m.pintarModelo(m.modeloPorChave(R.modelo)) : m.voxelizarCena(malhas, process.env.ESPACAMENTO ? { ...R.caixa, espacamentoMm: Number(process.env.ESPACAMENTO) } : R.caixa, { umero: R.osso, glenoide: R.articulacao, bolsa: R.bolsa, tendaoRaioMm: R.tendaoRaioMm, tecidoDoVao: R.tecidoDoVao, subcutaneoMm: R.subcutaneoMm, liquidoLivre: R.liquidoLivre })
for (const b of R.liquidoLivre ?? []) { const r = cena.ids.indexOf(b.comoRotulo ?? b.id) + 1; let n = 0, nb = 0; if (r) for (let k = 0; k < cena.rotulos.length; k++) if (cena.rotulos[k] === r) { n++; if (cena.volume.data[k] === b.tecido) nb++ }; console.log(`líquido ${b.id}: ${n} voxels (${nb} com o tecido)${b.comoRotulo ? ` (com ${b.comoRotulo})` : ''}`) }
console.log(`volume ${cena.volume.dims.join('×')} em ${((performance.now() - t) / 1000).toFixed(1)} s`)
const contagem = {}
for (const c of cena.volume.data) contagem[c] = (contagem[c] ?? 0) + 1
console.log('voxels por classe', contagem)
if (process.env.CLASSES) {
  const porRotulo = {}
  for (let i = 0; i < cena.volume.data.length; i++) if (cena.volume.data[i] === m.TECIDO.bursa) porRotulo[cena.ids[cena.rotulos[i] - 1]] = (porRotulo[cena.ids[cena.rotulos[i] - 1]] ?? 0) + 1
  console.log('bolsas', porRotulo)
}
const pele = new m.SkinSurface(m.buildSurfaceMap(cena.volume, 240))
const sim = new m.UltrasoundSimulator(cena.volume)
// DOPPLER=1: Doppler colorido com o fluxo dos membros (Etapa G4).
if (process.env.DOPPLER) { const t0 = performance.now(); const f = m.campoDeFluxoDosMembros(cena.volume, cena.rotulos); sim.setFlow(f); m.vasosComoIliacas(cena.volume); console.log(`fluxo: ${f.count} voxels em ${(performance.now() - t0).toFixed(0)} ms`) }
sim.setTissues(m.AJUSTES_MSK)
const paleta = m.paletaDoCorte(cena.ids)
const vol0 = cena.volume
const nervos = m.campoDosNervos(vol0.dims, vol0.spacing[0], vol0.origin, (i) => vol0.data[i] === m.TECIDO.nervo || vol0.data[i] === m.TECIDO.epineuro, cena.rotulos)
const veias = m.voxelsDeVeia(vol0, cena.rotulos, paleta.veia)
const fibras = m.medirFibras(vol0, cena.rotulos)
const RAIO = CONVEXO ? CONVEXO.raioMm : 0
const MEIA_FACE = CONVEXO ? RAIO * Math.sin(CONVEXO.meioAnguloRad) : m.PROBES.linear.widthMm / 2
const tempos = []

// O mesmo que o trabalhador faz (trabalhador.ts, 'mirar').
function mirar({ alvo, soTendao, caminhoMaisCurto: maisPerto, deFrente, recorte: rc, phiDeg, zPeleMm }) {
  const r = cena.ids.indexOf(alvo) + 1
  const v = cena.volume
  const [nx, ny] = v.dims
  const dentro = (i) => {
    if (!rc) return true
    const x = -(v.origin[0] + (i % nx) * v.spacing[0]), y = -(v.origin[1] + (Math.floor(i / nx) % ny) * v.spacing[1])
    const z = v.origin[2] + Math.floor(i / (nx * ny)) * v.spacing[2]
    return (!rc.x || (x >= rc.x[0] && x <= rc.x[1])) && (!rc.y || (y >= rc.y[0] && y <= rc.y[1])) && (!rc.z || (z >= rc.z[0] && z <= rc.z[1]))
  }
  let sx = 0, sy = 0, sz = 0, n = 0
  for (const so of soTendao ? [true, false] : [false]) {
    for (let i = 0; i < v.data.length; i++) {
      if (cena.rotulos[i] !== r || (so && v.data[i] !== m.TECIDO.tendao && v.data[i] !== m.TECIDO.tendinose) || !dentro(i)) continue
      sx += i % nx; sy += Math.floor(i / nx) % ny; sz += Math.floor(i / (nx * ny)); n++
    }
    if (n) { if (so === false && soTendao) console.log(`  ${alvo}: sem tendão no recorte, mira a estrutura inteira`); break }
  }
  if (!r || !n) return null
  const centro = [v.origin[0] + (sx / n) * v.spacing[0], v.origin[1] + (sy / n) * v.spacing[1], v.origin[2] + (sz / n) * v.spacing[2]]
  const l = phiDeg !== undefined ? { phiDeg, zMm: zPeleMm ?? centro[2] } : deFrente ? m.pontoDeFrente(pele, centro) : maisPerto ? m.pontoDePeleMaisPerto(pele, centro) : pele.locate(centro)
  const ponto = pele.at(l.phiDeg, l.zMm).position
  console.log(`  ${alvo}: a ${Math.hypot(ponto[0] - centro[0], ponto[1] - centro[1], ponto[2] - centro[2]).toFixed(0)} mm da pele`)
  return { ...l, alvoMm: Math.hypot(ponto[0] - centro[0], ponto[1] - centro[1], ponto[2] - centro[2]) }
}

function png(caminho, rgba, w, h) {
  const linhas = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(linhas, y * (w * 4 + 1) + 1)
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) } return ~c >>> 0 }
  const bloco = (tipo, dados) => { const l = Buffer.alloc(4); l.writeUInt32BE(dados.length); const td = Buffer.concat([Buffer.from(tipo), dados]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  writeFileSync(caminho, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(linhas)), bloco('IEND', Buffer.alloc(0))]))
}

const LADO = 480
if (process.env.CLASSES_DE) {
  // As classes dos voxels de uma estrutura (para conferir o enchimento de um órgão).
  const r = cena.ids.indexOf(process.env.CLASSES_DE) + 1
  const n = new Map()
  for (let i = 0; i < cena.volume.data.length; i++) if (cena.rotulos[i] === r) n.set(cena.volume.data[i], (n.get(cena.volume.data[i]) ?? 0) + 1)
  console.log(process.env.CLASSES_DE, Object.fromEntries(n))
  if (process.env.LINHA) {
    // As classes ao longo de y (atlas), em x e z dados: LINHA="x,z".
    const [ax, az] = process.env.LINHA.split(',').map(Number)
    const v = cena.volume, [nx, ny] = v.dims
    const i0 = Math.round((-ax - v.origin[0]) / v.spacing[0]), k0 = Math.round((az - v.origin[2]) / v.spacing[2])
    const fila = []
    for (let j = 0; j < ny; j++) { const q = i0 + nx * (j + ny * k0); fila.push(`${(-(v.origin[1] + j * v.spacing[1])).toFixed(0)}:${v.data[q]}/${cena.rotulos[q]}`) }
    console.log(fila.join(' '))
  }
}
if (process.env.NERVOS) {
  // Tamanho de cada nervo e vaso no volume (voxels), para escolher os cortes.
  const n = new Map()
  for (let i = 0; i < cena.volume.data.length; i++) {
    const c = cena.volume.data[i]
    if (c !== m.TECIDO.nervo && c !== m.TECIDO.epineuro && c !== m.TECIDO.sangue && c !== m.TECIDO.veia && c !== m.TECIDO.parede) continue
    const id = cena.ids[cena.rotulos[i] - 1]
    n.set(id, (n.get(id) ?? 0) + 1)
  }
  console.log([...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('\n'))
}
for (const v of R.vistas.filter((x) => !process.env.VISTA || x.id === process.env.VISTA)) {
  const alvo = mirar(v)
  if (!alvo) { console.log(`${v.id}: alvo não encontrado`); continue }
  const frame = m.frameFromPose(pele, { phiDeg: alvo.phiDeg, zMm: alvo.zMm, rotationDeg: v.rotacaoDeg, tiltDeg: v.inclinacaoDeg ?? 0, rockDeg: 0 }, R.pressaoNoMotor ? 0.3 : 0)
  if (process.env.DESLOCAR) {
    // Trilho: o transdutor anda ao longo da elevação (mm, + = distal no membro, caudal no tronco) e, em cada parada,
    // o corte anatômico e as estruturas que mais aparecem nele.
    const sinal = frame.elevation[2] > 0 ? -1 : 1
    for (const mm of process.env.DESLOCAR.split(',').map(Number)) {
      const alvoMundo = [0, 1, 2].map((e) => frame.origin[e] + frame.elevation[e] * mm * sinal)
      const l = pele.locate(alvoMundo)
      const fr = m.frameFromPose(pele, { phiDeg: l.phiDeg, zMm: l.zMm, rotationDeg: v.rotacaoDeg, tiltDeg: v.inclinacaoDeg ?? 0, rockDeg: 0 }, R.pressaoNoMotor ? 0.3 : 0)
      const img = new Uint8ClampedArray(LADO * LADO * 4)
      const inf = sim.render(fr, { ...m.DEFAULT_SETTINGS, probe: SONDA, frequencyMHz: v.frequenciaMHz, depthMm: v.profundidadeMm, noise: true, doppler: 'off' }, { width: LADO, height: LADO, rgba: img })
      const an = new Uint8ClampedArray(LADO * LADO * 4)
      const ic = m.desenharCorte({ volume: cena.volume, rotulos: cena.rotulos, paleta, frame: fr, view: inf.view, profundidadeMm: v.profundidadeMm, nervos, convexo: CONVEXO }, an)
      const cont = new Map()
      for (const c of ic.chaves) if (c >= 0) { const id = cena.ids[(c >>> 8) - 1] ?? `r${c >>> 8}`; cont.set(id, (cont.get(id) ?? 0) + 1) }
      console.log(`${v.id} ${mm >= 0 ? '+' : ''}${mm} mm (z ${l.zMm.toFixed(0)}):`, [...cont].filter(([, n]) => n > 400).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, n]) => `${k}:${n}`).join(' '))
      png(join(SAIDA, `${v.id}-d${mm}-anatomia.png`), an, LADO, LADO)
    }
    continue
  }
  const rgba = new Uint8ClampedArray(LADO * LADO * 4)
  t = performance.now()
  const ajustes = { ...m.DEFAULT_SETTINGS, probe: SONDA, frequencyMHz: v.frequenciaMHz, depthMm: v.profundidadeMm, gainDb: v.ganhoDb ?? 0, focusMm: Math.round(Math.min(v.profundidadeMm - 4, Math.max(6, alvo.alvoMm))), dynamicRangeDb: Number(process.env.FAIXA ?? 60), speckleReduction: Number(process.env.SRI ?? 2), persistence: 1, noise: true, doppler: process.env.DOPPLER ? 'color' : 'off', colorBox: { center: 0.5, width: 0.7, top: 2, bottom: v.profundidadeMm * 0.9 }, scaleCmS: 25, timeMs: Number(process.env.DOPPLER) || 120, pressure: R.pressaoNoMotor ? 0.3 : 0 }
  // Como no aparelho: a anisotropia escurece o tendão fora do ângulo e fica até o quadro seguinte.
  const aniso = m.aplicarAnisotropia(cena.volume, fibras, frame, v.profundidadeMm, MEIA_FACE, RAIO)
  const info = sim.render(frame, ajustes, { width: LADO, height: LADO, rgba })
  if (process.env.REALCE) m.realcarRefletores(rgba, LADO, LADO, info.view.mmPerPixel, info.view.dTop, v.profundidadeMm)
  if (process.env.TEMPO) { const t0 = performance.now(); for (let k = 0; k < 5; k++) sim.render(frame, ajustes, { width: LADO, height: LADO, rgba: new Uint8ClampedArray(LADO * LADO * 4) }); console.log(`  ${v.id}: ${((performance.now() - t0) / 5).toFixed(0)} ms por quadro`) }
  aniso.desfazer()

  if (process.env.FIBRAS) console.log(`  ${v.id}: fibras ${aniso.voxelsNoPlano}, escuro ${(aniso.fracaoEscura * 100).toFixed(0)}%`)
  if (aniso.fracaoEscura > 0.4) console.log(`  ${v.id}: anisotropia ${(aniso.fracaoEscura * 100).toFixed(0)}% do tendão do plano`)
  if (process.env.INCLINAR || process.env.BALANCAR) {
    // O mesmo corte inclinado (graus): o tendão deve escurecer.
    const fi = m.frameFromPose(pele, { phiDeg: alvo.phiDeg, zMm: alvo.zMm, rotationDeg: v.rotacaoDeg, tiltDeg: (v.inclinacaoDeg ?? 0) + Number(process.env.INCLINAR ?? 0), rockDeg: Number(process.env.BALANCAR ?? 0) }, R.pressaoNoMotor ? 0.3 : 0)
    const a2 = m.aplicarAnisotropia(cena.volume, fibras, fi, v.profundidadeMm, MEIA_FACE, RAIO)
    const img = new Uint8ClampedArray(LADO * LADO * 4)
    sim.render(fi, ajustes, { width: LADO, height: LADO, rgba: img })
    a2.desfazer()
    console.log(`  ${v.id} inclinado ${process.env.INCLINAR ?? 0}°, balançado ${process.env.BALANCAR ?? 0}°: anisotropia ${(a2.fracaoEscura * 100).toFixed(0)}%`)
    png(join(SAIDA, `${v.id}-inclinado.png`), img, LADO, LADO)
  }
  const msUltrassom = performance.now() - t
  png(join(SAIDA, `${v.id}.png`), rgba, LADO, LADO)
  // O corte anatômico do mesmo plano e a sobreposição (metade de cada, como o modo Juntos no padrão).
  const anat = new Uint8ClampedArray(LADO * LADO * 4)
  const infoCorte = m.desenharCorte({ volume: cena.volume, rotulos: cena.rotulos, paleta, frame, view: info.view, profundidadeMm: v.profundidadeMm, nervos, convexo: CONVEXO }, anat)
  if (process.env.ROTULOS) {
    const cont = new Map()
    for (const c of infoCorte.chaves) if (c >= 0) { const id = cena.ids[(c >>> 8) - 1] ?? `r${c >>> 8}`; cont.set(id, (cont.get(id) ?? 0) + 1) }
    console.log('   ', [...cont].filter(([, n]) => n > 300).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}:${n}`).join(' '))
  }
  // A medida é a mediana de 5 vezes (a primeira paga a compilação do laço).
  const medidas = [...Array(5)].map(() => m.desenharCorte({ volume: cena.volume, rotulos: cena.rotulos, paleta, frame, view: info.view, profundidadeMm: v.profundidadeMm, nervos, convexo: CONVEXO }, anat).ms).sort((a, b) => a - b)
  const ms = medidas[2]
  tempos.push(ms)
  png(join(SAIDA, `${v.id}-anatomia.png`), anat, LADO, LADO)
  const juntos = new Uint8ClampedArray(rgba)
  for (let p = 0; p < LADO * LADO; p++) {
    const alfa = (anat[p * 4 + 3] / 255) * 0.5
    for (let c = 0; c < 3; c++) juntos[p * 4 + c] = rgba[p * 4 + c] * (1 - alfa) + anat[p * 4 + c] * alfa
  }
  png(join(SAIDA, `${v.id}-sobreposicao.png`), juntos, LADO, LADO)
  // Com pressão firme: as veias do plano colapsam (imagem e corte).
  {
    const desfazer = m.comprimirVeias(cena.volume, cena.rotulos, veias, frame, 1, v.profundidadeMm)
    const img = new Uint8ClampedArray(LADO * LADO * 4)
    const inf = sim.render(frame, ajustes, { width: LADO, height: LADO, rgba: img })
    const an = new Uint8ClampedArray(LADO * LADO * 4)
    m.desenharCorte({ volume: cena.volume, rotulos: cena.rotulos, paleta, frame, view: inf.view, profundidadeMm: v.profundidadeMm, nervos, convexo: CONVEXO }, an)
    desfazer()
    png(join(SAIDA, `${v.id}-pressao.png`), img, LADO, LADO)
    png(join(SAIDA, `${v.id}-pressao-anatomia.png`), an, LADO, LADO)
  }
  if (process.env.CLASSES) {
    // Mapa de classes do mesmo plano, para conferir o que o motor atravessa.
    const cores = { 0: [0, 0, 0], 3: [240, 220, 90], 5: [200, 60, 60], 6: [255, 255, 255], 8: [60, 60, 220], 60: [90, 220, 255], 61: [255, 160, 200], 62: [120, 200, 120], 63: [40, 120, 40], 64: [160, 80, 255], 65: [255, 120, 0], 66: [0, 160, 160] }
    const mapa = new Uint8ClampedArray(LADO * LADO * 4)
    const vol = cena.volume
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
      const { a, d } = m.pixelToPlane(info.view, x, y)
      const w = m.planeToWorld(frame, a, d)
      const i = Math.round((w[0] - vol.origin[0]) / vol.spacing[0]), j = Math.round((w[1] - vol.origin[1]) / vol.spacing[1]), k = Math.round((w[2] - vol.origin[2]) / vol.spacing[2])
      const dentro = i >= 0 && j >= 0 && k >= 0 && i < vol.dims[0] && j < vol.dims[1] && k < vol.dims[2]
      const c = cores[dentro ? vol.data[i + vol.dims[0] * (j + vol.dims[1] * k)] : 0] ?? [128, 128, 128]
      mapa.set([...c, 255], (y * LADO + x) * 4)
    }
    png(join(SAIDA, `${v.id}-classes.png`), mapa, LADO, LADO)
  }
  console.log(`${v.id}: φ ${alvo.phiDeg.toFixed(0)}° z ${alvo.zMm.toFixed(0)} contato ${info.contact.toFixed(2)} ultrassom ${msUltrassom.toFixed(0)} ms, corte ${ms.toFixed(0)} ms`)
}
const pior = Math.max(...tempos)
console.log(`corte anatômico em ${LADO} px: média ${(tempos.reduce((a, b) => a + b, 0) / tempos.length).toFixed(0)} ms, pior ${pior.toFixed(0)} ms (alvo: menos de 60 ms)${pior < 60 ? '' : ' ACIMA DO ALVO'}`)
console.log(`PNGs em ${SAIDA}`)
