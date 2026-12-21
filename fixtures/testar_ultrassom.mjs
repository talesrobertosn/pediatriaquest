// Ultrassom do ombro (03/12/2026): a montagem do volume a partir de malhas e o motor do Insonate num fantoma
// simples: um bloco de músculo com uma esfera de osso dentro e uma bolsa fina por cima. Confere os tecidos de
// cada região, a pele, o tendão junto ao osso, e que a imagem mostra a cortical brilhante com sombra embaixo.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

const { outputFiles } = await build({
  stdin: {
    contents: `
      export { voxelizarCena, paraMotor, ROTULO } from './src/ultrassom/cena/voxelizar.ts'
      export { TECIDO, AJUSTES_MSK } from './src/ultrassom/cena/tecidos.ts'
      export { papelNoOmbro, VISTAS_OMBRO, CAIXA_OMBRO, NERVOS_OMBRO, OMBRO } from './src/ultrassom/regioes/ombro/index.ts'
      export { UltrasoundSimulator, DEFAULT_SETTINGS } from './src/ultrassom/motor/simulate.ts'
      export { buildSurfaceMap, SkinSurface } from './src/ultrassom/motor/surface.ts'
      export { frameFromPose } from './src/ultrassom/motor/probe.ts'
      export { desenharCorte, paletaDoCorte, COR_CORTE, estruturaNoPonto } from './src/ultrassom/cena/corte.ts'
      export { planeToWorld } from './src/ultrassom/motor/probe.ts'
      export { pixelToPlane } from './src/ultrassom/motor/simulate.ts'
      export { comprimirVeias, voxelsDeVeia } from './src/ultrassom/cena/compressao.ts'
      export { campoDosNervos, FRACAO_EPINEURO } from './src/ultrassom/cena/fasciculos.ts'
      export { REGIOES, regiaoPorId } from './src/ultrassom/regioes/index.ts'
      export { NUMEROS_ULTRASSOM } from './src/ultrassom/numeros.ts'
      export { ULTRASSOM_DO_ATLAS, ATLAS_DO_ULTRASSOM, atlasDoUltrassom } from './src/ultrassom/ligacoes.ts'
      export { papelPadrao } from './src/ultrassom/regioes/papel.ts'
      export { VALORES_NORMAIS, valorNormal } from './src/ultrassom/regioes/normais.ts'
      export { TISSUE } from './src/ultrassom/motor/tissues.ts'
      export { medirFibras, aplicarAnisotropia } from './src/ultrassom/cena/anisotropia.ts'
      export { CLASSE_DO_CORTE, filtrarCorte, GRUPOS_DO_CORTE, PINTAR_TUDO, grupoDaChave } from './src/ultrassom/cena/corte.ts'
      export { pontosDosRotulos, nomeCurto } from './src/ultrassom/cena/rotulos.ts'
      export { distribuirNomes, palavraDaDirecao } from './src/ultrassom/ui/nomesNoCorte.ts'
      export { pintarModelo } from './src/ultrassom/cena/obstetricia.ts'
      export { modeloQuadrilBebe, classificarGraf, TIPOS_DE_GRAF } from './src/ultrassom/regioes/quadril-bebe/modelo.ts'
      export { noPlanoDeGraf } from './src/ultrassom/ui/grafNaTela.ts'
      export { modeloObstetrico, perimetro } from './src/ultrassom/regioes/obstetricia/modelo.ts'
      export { p50, linhaDaTabela, TABELAS, SEMANAS_DO_SIMULADOR, pesoHadlock, textoDoPeso } from './src/ultrassom/regioes/obstetricia/biometria.ts'
      export { compararPoses, poseInicialDoDesafio, interpolarPose, difAngulo, NOTA_DE_ACERTO, fraseDaNota } from './src/ultrassom/ui/desafio.ts'
      export { gruposDoVolume } from './src/ultrassom/cena/corte.ts'
      export { realcarRefletores } from './src/ultrassom/cena/realce.ts'
      export { comPatologia, REGIOES_COM_PATOLOGIA } from './src/ultrassom/regioes/patologias.ts'
      export { girarPonto, girarCaixa, girarRecorte } from './src/ultrassom/regioes/giro.ts'
      export { aplicarManobra } from './src/ultrassom/cena/manobra.ts'
      export { agulhaAteOAlvo, inserirAgulha, pontaDaAgulha, pontaNoPlano, trechoVisivelMm, avaliarPonta } from './src/ultrassom/ui/agulha.ts'
    `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})
const m = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)

/** Uma caixa fechada (12 triângulos) entre dois cantos, em mm do atlas. */
function caixa([x0, y0, z0], [x1, y1, z1]) {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
  return { posicoes: Float32Array.from(v.flat()), indices: Uint32Array.from(f.flat()) }
}
/** Uma esfera fechada (UV), em mm do atlas. */
function esfera([cx, cy, cz], r, faixas = 24) {
  const pos = []
  const idx = []
  for (let i = 0; i <= faixas; i++) {
    const t = (Math.PI * i) / faixas
    for (let j = 0; j < faixas * 2; j++) {
      const p = (Math.PI * j) / faixas
      pos.push(cx + r * Math.sin(t) * Math.cos(p), cy + r * Math.sin(t) * Math.sin(p), cz + r * Math.cos(t))
    }
  }
  const w = faixas * 2
  for (let i = 0; i < faixas; i++) {
    for (let j = 0; j < w; j++) {
      const a = i * w + j, b = i * w + ((j + 1) % w), c = (i + 1) * w + j, d = (i + 1) * w + ((j + 1) % w)
      if (i > 0) idx.push(a, b, c)
      if (i < faixas - 1) idx.push(b, d, c)
    }
  }
  return { posicoes: Float32Array.from(pos), indices: Uint32Array.from(idx) }
}

/** Um cilindro fechado ao longo de y (de y0 a y1), centro (cx, cz), em mm do atlas. */
function cilindro(cx, cz, r, y0, y1, lados = 32) {
  const pos = [cx, y0, cz, cx, y1, cz]
  const idx = []
  for (let k = 0; k < lados; k++) {
    const t = (2 * Math.PI * k) / lados
    pos.push(cx + r * Math.cos(t), y0, cz + r * Math.sin(t), cx + r * Math.cos(t), y1, cz + r * Math.sin(t))
  }
  for (let k = 0; k < lados; k++) {
    const a = 2 + 2 * k, b = 2 + 2 * ((k + 1) % lados)
    idx.push(0, b, a, 1, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1)
  }
  return { posicoes: Float32Array.from(pos), indices: Uint32Array.from(idx) }
}

// Fantoma em coordenadas do atlas, no ombro direito (x negativo). A face lateral do bloco fica em x = -190.
const caixaCena = { min: [-215, -40, 1300], max: [-125, 40, 1390], espacamentoMm: 0.8 }
const malhas = [
  { id: 'musculo', papel: 'musculo', tendaoAteMm: 6, ...caixa([-190, -30, 1310], [-130, 30, 1380]) },
  { id: 'osso', papel: 'osso', ...esfera([-160, 0, 1345], 14) },
  { id: 'bolsa', papel: 'bursa', ...caixa([-184, -20, 1325], [-182.5, 20, 1365]) },
]
const cena = m.voxelizarCena(malhas, caixaCena, { umero: 'osso', subcutaneoMm: 5, peleMm: 1.6 })
const v = cena.volume
const classeEm = (p) => classeDe(cena, p)
function classeDe(c, p) {
  const v = c.volume
  const [x, y, z] = m.paraMotor(p)
  const i = Math.round((x - v.origin[0]) / v.spacing[0])
  const j = Math.round((y - v.origin[1]) / v.spacing[1])
  const k = Math.round((z - v.origin[2]) / v.spacing[2])
  return v.data[i + v.dims[0] * (j + v.dims[1] * k)]
}

assert.equal(classeEm([-160, 0, 1345]), m.TECIDO.osso, 'o centro da esfera é osso')
assert.equal(classeEm([-138, 20, 1320]), m.TECIDO.musculo, 'longe do osso, o bloco é músculo')
assert.equal(classeEm([-160, 0, 1363]), m.TECIDO.tendao, 'junto ao osso (até 6 mm), o músculo vira tendão')
assert.equal(classeEm([-183.4, 0, 1345]), m.TECIDO.bursa, 'a bolsa fina (1,5 mm) não some na grade de 0,8 mm')
assert.equal(classeEm([-193, 0, 1345]), m.TECIDO.gorduraSubcutanea, 'logo por fora do corpo, tecido subcutâneo')
assert.equal(classeEm([-196, 0, 1345]), m.TECIDO.pele, 'e por fora dele, a pele')
assert.equal(classeEm([-205, 0, 1345]), m.TECIDO.fora, 'longe do corpo, fora (gel)')
assert.ok(cena.ids.length === 3 && cena.rotulos.some((r) => r === m.ROTULO.pele), 'rótulos das malhas e da pele')

// Vãos entre malhas: dois blocos de músculo a 4 mm um do outro. Cada um cresce para o vão, que fica com uma
// linha de fáscia no meio; com a bolsa de interface, o lado do "manguito" vira bolsa e o do "deltoide", septo.
{
  const blocos = (bolsa) => m.voxelizarCena([
    { id: 'deltoide', papel: 'musculo', ...caixa([-190, -30, 1310], [-162, 30, 1380]) },
    { id: 'manguito', papel: 'musculo', ...caixa([-158, -30, 1310], [-130, 30, 1380]) },
    { id: 'bolsa-velha', papel: 'bursa', ...caixa([-140, -20, 1325], [-138.5, 20, 1365]) },
  ], caixaCena, { bolsa })
  const linha = (c) => { const r = []; for (let x = -164; x <= -156; x += 0.8) r.push(classeDe(c, [x, 0, 1345])); return r }
  const sem = blocos(undefined)
  const semLinha = linha(sem)
  assert.ok(!semLinha.includes(m.TECIDO.fora), `o vão entre os músculos fica preenchido (${semLinha})`)
  assert.equal(semLinha.filter((t) => t === m.TECIDO.septo).length, 1, `uma linha de fáscia de um voxel no vão (${semLinha})`)
  const com = blocos({ id: 'bolsa-velha', omitir: ['bolsa-velha'], de: ['deltoide'], para: ['manguito'] })
  const comLinha = linha(com)
  assert.ok(comLinha.includes(m.TECIDO.bursa) && comLinha.includes(m.TECIDO.septo), `bolsa entre deltoide e manguito (${comLinha})`)
  assert.ok(comLinha.indexOf(m.TECIDO.septo) < comLinha.indexOf(m.TECIDO.bursa), 'gordura peribursal do lado do deltoide')
  assert.equal(classeDe(com, [-139.2, 0, 1345]), m.TECIDO.musculo, 'a malha da bolsa omitida não é pintada')
}

// O motor: transdutor linear na face lateral do bloco, na altura do centro da esfera. (A face medial encosta na
// borda da caixa, como o tórax na cena do ombro: ali o fechamento do corpo não deixa pele.)
const pele = new m.SkinSurface(m.buildSurfaceMap(v, 180))
const alvo = m.paraMotor([-185, 0, 1345])
const { phiDeg, zMm } = pele.locate(alvo)
const frame = m.frameFromPose(pele, { phiDeg, zMm, rotationDeg: 90, tiltDeg: 0, rockDeg: 0 })
const sim = new m.UltrasoundSimulator(v, 7)
sim.setTissues(m.AJUSTES_MSK)
const largura = 200
const altura = 200
const rgba = new Uint8ClampedArray(largura * altura * 4)
const configuracao = { ...m.DEFAULT_SETTINGS, probe: 'linear', frequencyMHz: 10, depthMm: 50, focusMm: 20, noise: false, speckleReduction: 0, persistence: 0 }
const info = sim.render(frame, configuracao, { width: largura, height: altura, rgba })
assert.ok(info.contact > 0.9, `o transdutor encosta na pele (${info.contact})`)
// Brilho médio de uma faixa horizontal da imagem, na coluna central (a esfera fica no meio).
const faixa = (y0, y1) => {
  let s = 0, n = 0
  for (let y = y0; y < y1; y++) for (let x = 90; x < 110; x++) { s += rgba[(y * largura + x) * 4]; n++ }
  return s / n
}
// A esfera está a ~30 mm da pele (16 mm de bloco + 6,6 de subcutâneo e pele, mais o raio). Escala: 50 mm em 200 px.
const mmPx = altura / 50
const cortical = Math.round((30 - 14 + 6.6) * mmPx)
let pico = 0
for (let y = cortical - 12; y < cortical + 12; y++) pico = Math.max(pico, faixa(y, y + 2))
const sombra = faixa(Math.round(40 * mmPx), Math.round(48 * mmPx))
const musculo = faixa(Math.round(10 * mmPx), Math.round(16 * mmPx))
assert.ok(pico > 120, `a cortical do osso é brilhante (${pico.toFixed(0)})`)
assert.ok(sombra < 12, `sombra acústica atrás do osso (${sombra.toFixed(0)})`)
assert.ok(pico > musculo * 1.6, `cortical (e tendão sobre ela) mais brilhante que o músculo (${pico.toFixed(0)} x ${musculo.toFixed(0)})`)

// O corte anatômico do mesmo plano (Etapa 1): a prancha de atlas que se sobrepõe à imagem.
const paleta = m.paletaDoCorte(cena.ids)
const anat = new Uint8ClampedArray(largura * altura * 4)
const corte = m.desenharCorte({ volume: v, rotulos: cena.rotulos, paleta, frame, view: info.view, profundidadeMm: 50 }, anat)
const px = (x, y) => [anat[(y * largura + x) * 4], anat[(y * largura + x) * 4 + 1], anat[(y * largura + x) * 4 + 2], anat[(y * largura + x) * 4 + 3]]
const chave = (x, y) => corte.chaves[y * largura + x]
// Fora do campo do linear (40 mm de 50 de largura na tela): transparente.
assert.equal(px(2, 100)[3], 0, 'fora do campo do transdutor, o corte é transparente')
assert.equal(px(197, 100)[3], 0, 'dos dois lados')
assert.equal(px(100, 100)[3], 255, 'dentro do campo, opaco')
// Músculo: vermelho, com o rótulo do bloco.
{
  const y = Math.round(12 * mmPx)
  const [r, g, b] = px(100, y)
  assert.equal(chave(100, y) & 0xff, m.TECIDO.musculo, 'a 12 mm, músculo')
  assert.equal(cena.ids[(chave(100, y) >>> 8) - 1], 'musculo', 'com o rótulo do bloco de músculo')
  assert.ok(r > g * 1.6 && r > b * 1.6, `músculo vermelho (${r},${g},${b})`)
}
// Medular no centro da esfera (a ~36,6 mm da pele): castanha, não cortical.
{
  const y = Math.round((30 + 6.6) * mmPx)
  assert.equal(chave(100, y) & 0xff, m.TECIDO.osso, 'o centro da esfera é osso no corte')
  assert.equal(corte.cortical[y * largura + 100], 0, 'e é medular')
  // Média numa janela: o esponjoso tem células castanhas e traves claras (a média fica castanha).
  let r = 0, g = 0, b = 0, n = 0
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const c = px(100 + dx, y + dy); r += c[0]; g += c[1]; b += c[2]; n++ }
  r /= n; g /= n; b /= n
  assert.ok(r > g && g > b && r < 225, `medular castanha (${r.toFixed(0)},${g.toFixed(0)},${b.toFixed(0)})`)
}
// A cortical do corte alinhada com o eco mais forte do ultrassom (±1 mm).
{
  let yCortical = -1
  for (let y = 0; y < altura && yCortical < 0; y++) if (corte.cortical[y * largura + 100]) yCortical = y
  // O eco do osso é o último pico antes da sombra acústica (no fantoma o tendão por cima também brilha).
  let ySombra = -1
  for (let y = cortical - 16; y < altura - 8 && ySombra < 0; y++) if ([...Array(8).keys()].every((k) => faixa(y + k, y + k + 1) < 15)) ySombra = y
  let yEco = -1, eco = -1
  for (let y = ySombra - Math.round(4 * mmPx); y < ySombra; y++) { const b = faixa(y, y + 1); if (b > eco) { eco = b; yEco = y } }
  const difMm = Math.abs(yCortical - yEco) / mmPx
  assert.ok(yCortical > 0 && difMm <= 1, `cortical do corte (${(yCortical / mmPx).toFixed(1)} mm) no eco mais forte (${(yEco / mmPx).toFixed(1)} mm)`)
  const [r, g, b] = px(100, yCortical + 2)
  assert.ok(Math.min(r, g, b) > 215, `cortical branca (${r},${g},${b})`)
}
// Contornos ao longo da coluna central: gel|pele, subcutâneo|músculo, a bolsa, tendão e osso. Entre a pele e o
// subcutâneo, nenhum.
{
  let trechos = 0
  for (let y = 1; y < altura; y++) if (corte.contorno[y * largura + 100] && !corte.contorno[(y - 1) * largura + 100]) trechos++
  assert.ok(trechos >= 5, `contornos ao longo da coluna (${trechos})`)
  for (let y = 1; y < altura; y++) {
    const t1 = chave(100, y - 1) & 0xff, t2 = chave(100, y) & 0xff
    if ((t1 === m.TECIDO.pele && t2 === m.TECIDO.gorduraSubcutanea) || (t1 === m.TECIDO.gorduraSubcutanea && t2 === m.TECIDO.pele)) {
      assert.equal(corte.contorno[y * largura + 100] | corte.contorno[(y - 1) * largura + 100], 0, 'sem contorno entre a pele e o subcutâneo')
    }
  }
}
// O toque na imagem dá o nome da cor que está ali: a mesma votação do corte, pixel a pixel, inclusive nas bordas.
{
  let conferidos = 0
  for (let y = 0; y < altura; y += 3) {
    for (const x of [60, 100, 140]) {
      const c = chave(x, y)
      if (c < 0) continue
      const { a, d } = m.pixelToPlane(info.view, x + 0.5, y + 0.5)
      assert.equal(m.estruturaNoPonto(v, cena.rotulos, m.planeToWorld(frame, a, d)), c, `toque e corte concordam em (${x}, ${y})`)
      conferidos++
    }
  }
  assert.ok(conferidos > 100, `pontos conferidos (${conferidos})`)
}
// Tons: um por músculo, veia azul e artéria vermelha.
{
  const ids = ['deltoid_muscle_r', 'supraspinatus_muscle_r', 'infraspinatus_muscle_r', 'axillary_vein_r', 'axillary_artery_r']
  const t = m.paletaDoCorte(ids)
  const tom = (arr, r) => [...arr.subarray(r * 3, r * 3 + 3)]
  const musc = [1, 2, 3].map((r) => tom(t.musculo, r).join())
  assert.equal(new Set(musc).size, 3, `tons diferentes por músculo (${musc.join(' | ')})`)
  for (const r of [1, 2, 3]) { const [R, G, B] = tom(t.musculo, r); assert.ok(R > G * 1.5 && R > B * 1.4, `músculo vermelho (${R},${G},${B})`) }
  const [vr, vg, vb] = tom(t.vaso, 4)
  assert.ok(vb > vr * 1.4 && vb > vg, `veia azul (${vr},${vg},${vb})`)
  const [ar, ag, ab] = tom(t.vaso, 5)
  assert.ok(ar > ag * 2 && ar > ab * 2, `artéria vermelha (${ar},${ag},${ab})`)
}

// Etapa 2: nervo, artéria e veia num bloco de músculo, tubos ao longo de y a 12 mm da face lateral (x = -190).
{
  const tubos = m.voxelizarCena([
    { id: 'musculo', papel: 'musculo', ...caixa([-190, -30, 1310], [-130, 30, 1380]) },
    { id: 'median_nerve_r', papel: 'nervo', ...cilindro(-178, 1330, 4, -25, 25) },
    { id: 'axillary_artery_r', papel: 'arteria', ...cilindro(-178, 1345, 4, -25, 25) },
    { id: 'axillary_vein_r', papel: 'veia', ...cilindro(-178, 1360, 4, -25, 25) },
    { id: 'circumflex_artery_r', papel: 'arteria', ...cilindro(-160, 1372, 0.9, -25, 25) },
  ], caixaCena, {})
  const cl = (p) => classeDe(tubos, p)
  const T = m.TECIDO
  // Nervo: a casca é epineuro; o interior, fascículos com ~25% de trama, e o padrão corre ao longo do nervo.
  assert.equal(cl([-181.6, 0, 1330]), T.epineuro, 'a borda do nervo é epineuro')
  let nervo = 0, epi = 0, iguais = 0, pares = 0
  for (let x = -180.4; x <= -175.6; x += 0.8) {
    for (let z = 1327.6; z <= 1332.4; z += 0.8) {
      let antes = -1
      for (let y = -15; y <= 15; y += 0.8) {
        const c = cl([x, y, z])
        if (c === T.nervo) nervo++
        else if (c === T.epineuro) epi++
        if (antes >= 0) { pares++; if (c === antes) iguais++ }
        antes = c
      }
    }
  }
  const fracao = epi / (nervo + epi)
  assert.ok(nervo > 0 && fracao > 0.12 && fracao < 0.4, `o interior do nervo tem ~25% de epineuro (${(fracao * 100).toFixed(0)}%)`)
  assert.ok(iguais / pares > 0.9, `fascículos contínuos ao longo do nervo: faixas no eixo longo (${(100 * iguais / pares).toFixed(0)}%)`)
  // Vasos: luz anecoica com parede por fora; o vaso fino fica só com a luz.
  assert.equal(cl([-178, 0, 1345]), T.sangue, 'a luz da artéria é sangue')
  assert.equal(cl([-178, 0, 1360]), T.veia, 'a luz da veia é sangue de veia')
  assert.equal(cl([-181.6, 0, 1345]), T.parede, 'a artéria tem parede')
  assert.equal(cl([-181.6, 0, 1360]), T.parede, 'a veia tem parede')
  assert.ok([T.sangue].includes(cl([-160, 0, 1372])), 'o vaso fino (1,8 mm) fica só com a luz')

  // A pressão: com o transdutor no eixo curto dos três tubos, a veia colapsa e a artéria não muda.
  const vt = tubos.volume
  const peleT = new m.SkinSurface(m.buildSurfaceMap(vt, 180))
  const lugar = peleT.locate(m.paraMotor([-185, 0, 1345]))
  const quadro = m.frameFromPose(peleT, { phiDeg: lugar.phiDeg, zMm: lugar.zMm, rotationDeg: 0, tiltDeg: 0, rockDeg: 0 })
  const paletaT = m.paletaDoCorte(tubos.ids)
  const veias = m.voxelsDeVeia(vt, tubos.rotulos, paletaT.veia)
  assert.ok(veias.length > 500, `voxels de veia (${veias.length})`)
  const contar = (classe, z) => { let n = 0; for (let x = -182; x <= -174; x += 0.8) for (let zz = z - 4; zz <= z + 4; zz += 0.8) if (classeDe(tubos, [x, 0, zz]) === classe) n++; return n }
  const original = Uint8Array.from(vt.data)
  const rotOriginal = Uint8Array.from(tubos.rotulos)
  const veiaAntes = contar(T.veia, 1360), arteriaAntes = contar(T.sangue, 1345)
  const meia = m.comprimirVeias(vt, tubos.rotulos, veias, quadro, 0.5, 40)
  const veiaMeia = contar(T.veia, 1360)
  meia()
  const desfazer = m.comprimirVeias(vt, tubos.rotulos, veias, quadro, 1, 40)
  const veiaDepois = contar(T.veia, 1360), arteriaDepois = contar(T.sangue, 1345)
  assert.ok(veiaMeia < veiaAntes * 0.75 && veiaMeia > 0, `pressão leve: a veia achata (${veiaAntes} → ${veiaMeia} voxels de luz)`)
  assert.ok(veiaDepois <= veiaAntes * 0.1, `pressão firme: a veia colapsa (${veiaAntes} → ${veiaDepois})`)
  assert.equal(arteriaDepois, arteriaAntes, 'a artéria não colapsa')
  assert.equal(classeDe(tubos, [-178, 30 - 50, 1360]), T.veia, 'longe do plano do transdutor, a veia segue aberta')
  desfazer()
  assert.ok(vt.data.every((c, i) => c === original[i]) && tubos.rotulos.every((r, i) => r === rotOriginal[i]), 'desfazer devolve o volume como era')

  // O corte: nervo amarelo-ouro com favo de mel (fascículos e trama), vaso sem contorno por dentro.
  const simT = new m.UltrasoundSimulator(vt, 7)
  simT.setTissues(m.AJUSTES_MSK)
  const imgT = new Uint8ClampedArray(largura * altura * 4)
  const infoT = simT.render(quadro, { ...configuracao, depthMm: 40 }, { width: largura, height: altura, rgba: imgT })
  const nervos = m.campoDosNervos(vt.dims, vt.spacing[0], vt.origin, (i) => vt.data[i] === T.nervo || vt.data[i] === T.epineuro, tubos.rotulos)
  const anatT = new Uint8ClampedArray(largura * altura * 4)
  const corteT = m.desenharCorte({ volume: vt, rotulos: tubos.rotulos, paleta: paletaT, frame: quadro, view: infoT.view, profundidadeMm: 40, nervos }, anatT)
  let ouro = 0, claro = 0, contornoDentro = 0
  const rNervo = tubos.ids.indexOf('median_nerve_r') + 1
  for (let p = 0; p < largura * altura; p++) {
    const c = corteT.chaves[p]
    if (c < 0 || c >>> 8 !== rNervo) continue
    assert.equal(c & 0xff, T.nervo, 'o nervo inteiro tem uma chave só no corte')
    const r = anatT[p * 4], g = anatT[p * 4 + 1], b = anatT[p * 4 + 2]
    assert.ok(r > g && g > b * 1.2, `nervo amarelo (${r},${g},${b})`)
    if (b < 110) ouro++
    else claro++
    const x = p % largura, y = Math.floor(p / largura)
    if (x > 0 && corteT.chaves[p - 1] === c && y > 0 && corteT.chaves[p - largura] === c && corteT.contorno[p]) contornoDentro++
  }
  const fracaoCorte = claro / (ouro + claro)
  assert.ok(ouro > 50 && fracaoCorte > 0.2 && fracaoCorte < 0.6, `fascículos e trama no corte (${ouro} px de fascículo, ${(fracaoCorte * 100).toFixed(0)}% de epineuro com a bainha)`)
  const rVeia = tubos.ids.indexOf('axillary_vein_r') + 1
  const chavesVeia = new Set([...corteT.chaves].filter((c) => c >= 0 && c >>> 8 === rVeia))
  assert.deepEqual([...chavesVeia], [T.sangue | (rVeia << 8)], 'luz e parede da veia: uma chave só no corte')
}

// A seleção do ombro: osso, músculo, bolsa e ligamento entram; cápsula e o lado esquerdo ficam de fora.
const e = (id, k, en, s = 'd', b = [-200, 0, 1350, -150, 40, 1400]) => ({ id, k, en, s, b })
assert.equal(m.papelNoOmbro(e('humerus_r', 'bone', 'Humerus')), 'osso')
assert.equal(m.papelNoOmbro(e('x', 'fascia', 'Subacromial bursa')), 'bursa')
assert.equal(m.papelNoOmbro(e('x', 'fascia', 'Subcutaneous acromial bursa')), null)
assert.equal(m.papelNoOmbro(e('x', 'connective', 'Articular capsule of glenohumeral joint')), null)
assert.equal(m.papelNoOmbro(e('x', 'connective', 'Glenoid labrum')), 'labio')
assert.equal(m.papelNoOmbro(e('x', 'bone', 'Humerus', 'e')), null)
assert.equal(m.papelNoOmbro(e('x', 'bone', 'Femur', 'd', [-120, 0, 500, -80, 40, 900])), null)
assert.ok(m.VISTAS_OMBRO.length >= 5 && m.VISTAS_OMBRO.every((x) => x.nome && x.procure && x.alvo))
// Etapa 2: nervos, artéria × veia e os vasos do pulmão de fora; a região no molde.
assert.equal(m.papelNoOmbro(e('axillary_nerve_r', 'nerve', 'Axillary nerve')), 'nervo')
assert.equal(m.papelNoOmbro(e('axillary_vein_r', 'vessel', 'Axillary vein')), 'veia')
assert.equal(m.papelNoOmbro(e('axillary_artery_r', 'vessel', 'Axillary artery')), 'arteria')
assert.equal(m.papelNoOmbro(e('apical_vein_of_right_lung', 'vessel', 'Apical vein of right lung')), null)
{
  const todos = m.NERVOS_OMBRO.flatMap((g) => g.ids)
  assert.equal(todos.length, 31, 'os 31 nervos do ombro direito')
  assert.equal(new Set(todos).size, 31, 'sem repetir')
  assert.ok(m.OMBRO.camadas.includes('nerve') && m.OMBRO.versao === 'ombro-v4', 'a camada de nervos e a versão nova do volume')
  assert.ok(m.OMBRO.vistas.some((x) => x.id === m.OMBRO.vistaInicial), 'o corte inicial existe')
  for (const x of m.OMBRO.vistas.filter((v) => /nerve|trunk/.test(v.alvo))) assert.ok(todos.includes(x.alvo), `corte de nervo com alvo da lista (${x.alvo})`)
}

// As regiões (04/12/2026): o molde comum (papelPadrao), o tendão pela espessura, a bainha só de superfície, o órgão
// com casca, e cada região com cortes de alvo que existe no catálogo e entra na própria cena.
{
  const T = m.TECIDO
  const cx = { min: [-200, -50, 800], max: [-100, 50, 950], espacamentoMm: 1 }
  const papel = m.papelPadrao({ caixa: cx, bolsas: /suprapatellar/, orgaos: { liver: { tecido: m.TISSUE.liver } } })
  const b = [-160, 0, 850, -150, 10, 860]
  assert.equal(papel(e('femur_r', 'bone', 'Femur', 'd', b)), 'osso')
  assert.equal(papel(e('femur_l', 'bone', 'Femur', 'e', b)), null, 'o lado esquerdo fica de fora no membro direito')
  assert.equal(papel(e('femur_r', 'bone', 'Femur', 'd', [-160, 0, 100, -150, 10, 200])), null, 'fora da caixa')
  assert.equal(papel(e('calcaneal_tendon_r', 'muscle', 'Calcaneal tendon', 'd', b)), 'tendao')
  assert.equal(papel(e('x_r', 'fascia', 'Tendon sheath of flexor', 'd', b)), 'bainha')
  assert.equal(papel(e('suprapatellar_bursa_r', 'fascia', 'Suprapatellar bursa', 'd', b)), 'bursa')
  assert.equal(papel(e('prepatellar_bursa_r', 'fascia', 'Prepatellar bursa', 'd', b)), null, 'bolsa vazia não aparece')
  assert.equal(papel(e('medial_meniscus_r', 'connective', 'Medial meniscus', 'd', b)), 'labio')
  assert.equal(papel(e('popliteal_vein_r', 'vessel', 'Popliteal vein', 'd', b)), 'veia')
  assert.equal(papel(e('liver', 'organ', 'Liver', 'm', b)), 'orgao')
  assert.equal(papel(e('stomach', 'organ', 'Stomach', 'm', b)), null, 'órgão não listado fica de fora')

  // Um músculo com ventre grosso (raio 8 mm) e tendão fino (raio 2 mm): o tendão sai pela espessura.
  const ventre = cilindro(-150, 880, 8, -40, 0)
  const fino = cilindro(-150, 880, 2, -2, 40)
  const junto = { posicoes: Float32Array.from([...ventre.posicoes, ...fino.posicoes]), indices: Uint32Array.from([...ventre.indices, ...[...fino.indices].map((i) => i + ventre.posicoes.length / 3)]) }
  const bainha = cilindro(-125, 880, 4, -30, 30)
  const tendaoSolto = cilindro(-125, 880, 2.5, -35, 35)
  const orgao = esfera([-150, 0, 830], 15)
  const c2 = m.voxelizarCena([
    { id: 'musculo_r', papel: 'musculo', ...junto },
    { id: 'bainha_r', papel: 'bainha', ...bainha },
    { id: 'tendao_r', papel: 'tendao', ...tendaoSolto },
    { id: 'liver', papel: 'orgao', tecido: m.TISSUE.liver, tecidoCasca: m.TISSUE.liverCapsule, ...orgao },
  ], cx, { tendaoRaioMm: 4 })
  assert.equal(classeDe(c2, [-150, -20, 880]), T.musculo, 'o ventre grosso continua músculo')
  assert.equal(classeDe(c2, [-150, 25, 880]), T.tendao, 'a parte fina do mesmo músculo vira tendão')
  assert.equal(classeDe(c2, [-125, 0, 880]), T.tendao, 'dentro da bainha, o tendão (a bainha não enche)')
  assert.equal(classeDe(c2, [-150, 0, 830]), m.TISSUE.liver, 'o miolo do órgão é o tecido dele')
  // Subindo do centro, o último voxel do órgão (antes do vão) é cápsula.
  let ultimo = null
  for (let z = 830; z < 850; z += 0.5) {
    const c = classeDe(c2, [-150, 0, z])
    if (c !== m.TISSUE.liver && c !== m.TISSUE.liverCapsule) break
    ultimo = c
  }
  assert.equal(ultimo, m.TISSUE.liverCapsule, 'a casca do órgão é a cápsula')

  const cat = JSON.parse(readFileSync('public/atlas3d/v1/estruturas.json', 'utf8'))
  const porId = new Map(cat.estruturas.map((x) => [x.id, x]))
  assert.equal(new Set(m.REGIOES.map((r) => r.id)).size, m.REGIOES.length, 'regiões sem id repetido')
  assert.equal(m.regiaoPorId('nada').id, 'ombro', 'rota desconhecida abre o ombro')
  // Valores de referência: só com fonte (autor, revista e ano) e de estrutura que existe no atlas.
  const idsDeRegiao = new Set(m.REGIOES.map((r) => r.id))
  for (const [id, lista] of Object.entries(m.VALORES_NORMAIS)) {
    assert.ok(porId.get(id), `valor normal de ${id}: a estrutura existe no catálogo`)
    for (const v of [lista].flat()) {
      assert.match(v.fonte, /, .+, (19|20)\d\d$/, `valor normal de ${id}: fonte com autor, revista e ano`)
      for (const r of v.regioes ?? []) assert.ok(idsDeRegiao.has(r), `valor normal de ${id}: a região ${r} existe`)
    }
  }
  // O mesmo nervo muda de valor entre o cotovelo e o punho; a cartilagem só no tecido dela; o tendão só no tendão.
  assert.match(m.valorNormal('ulnar_nerve_r', 'cotovelo', m.TECIDO.nervo).texto, /epicôndilo/)
  assert.match(m.valorNormal('ulnar_nerve_r', 'punho', m.TECIDO.nervo).texto, /punho/)
  assert.equal(m.valorNormal('femur_r', 'joelho', m.TECIDO.osso), undefined, 'o osso do fêmur não mostra a cartilagem')
  assert.ok(m.valorNormal('femur_r', 'joelho', m.TECIDO.cartilagem), 'a cartilagem do fêmur no joelho')
  assert.equal(m.valorNormal('supraspinatus_muscle_r', 'ombro', m.TECIDO.musculo), undefined, 'o ventre não mostra o tendão')
  for (const r of m.REGIOES) {
    assert.ok(r.vistas.some((x) => x.id === r.vistaInicial), `${r.id}: o corte inicial existe`)
    assert.equal(new Set(r.vistas.map((x) => x.id)).size, r.vistas.length, `${r.id}: cortes sem id repetido`)
    let n = 0
    for (const x of cat.estruturas) if (r.papel(x)) n++
    assert.ok(n <= 250, `${r.id}: ${n} estruturas cabem nos 250 rótulos`)
    for (const x of r.vistas) {
      assert.ok(x.nome && x.procure && x.profundidadeMm > 0 && x.frequenciaMHz > 0, `${r.id}/${x.id}: corte completo`)
      if (r.modelo) { assert.ok(r.nomes?.[x.alvo], `${r.id}/${x.id}: o alvo ${x.alvo} está no modelo`); continue }
      const alvo = porId.get(x.alvo)
      assert.ok(alvo, `${r.id}/${x.id}: o alvo ${x.alvo} existe no catálogo`)
      assert.ok(r.papel(alvo), `${r.id}/${x.id}: o alvo ${x.alvo} entra na cena`)
      if (x.soTendao) assert.ok(r.tendaoRaioMm || r.tendoes[x.alvo], `${r.id}/${x.id}: corte de tendão com regra de tendão`)
    }
    for (const v of Object.values(r.valores ?? {})) assert.match(v.fonte, /, .+, (19|20)\d\d$/, `${r.id}: valor do cartão com fonte`)
    for (const id of r.nervos.flatMap((g) => g.ids)) assert.ok(porId.get(id) && r.papel(porId.get(id)) === 'nervo', `${r.id}: o nervo ${id} entra na cena`)
    for (const id of Object.keys(r.orgaos ?? {})) assert.ok(porId.get(id) && r.papel(porId.get(id)) === 'orgao', `${r.id}: o órgão ${id} entra na cena`)
    // Etapa D: cada procedimento começa num corte que existe e aponta estruturas que entram na cena.
    for (const p of r.procedimentos ?? []) {
      assert.ok(r.vistas.some((x) => x.id === p.vista), `${r.id}/${p.id}: o corte do procedimento existe`)
      assert.ok(p.alvos?.length || p.perto?.ids.length, `${r.id}/${p.id}: tem alvo`)
      for (const id of [...(p.alvos ?? []), ...(p.perto?.ids ?? []), ...(p.evitar ?? []).flatMap((e) => e.ids)]) {
        assert.ok(porId.get(id) && r.papel(porId.get(id)), `${r.id}/${p.id}: ${id} entra na cena`)
      }
      assert.ok(!/\d+\s*(ml|mg)\b/i.test(p.texto + p.certo), `${r.id}/${p.id}: sem dose nem volume`)
    }
    // Etapa G6: cada manobra começa num corte que existe e mexe estruturas que entram na cena.
    for (const mb of r.manobras ?? []) {
      assert.ok(r.vistas.some((x) => x.id === mb.vista), `${r.id}/${mb.id}: o corte da manobra existe`)
      for (const id of mb.movimentos.flatMap((x) => x.ids)) assert.ok(porId.get(id) && r.papel(porId.get(id)), `${r.id}/${mb.id}: ${id} entra na cena`)
    }
  }
}

// Etapa E: o seletor "Paciente" troca a região por uma patologia; o corte dela existe, o líquido aponta estruturas da
// cena, a versão muda (o volume é refeito) e o normal continua igual ao de sempre.
{
  const cat = JSON.parse(readFileSync('public/atlas3d/v1/estruturas.json', 'utf8'))
  const porId = new Map(cat.estruturas.map((e) => [e.id, e]))
  for (const id of m.REGIOES_COM_PATOLOGIA) {
    const normal = m.regiaoPorId(id)
    assert.equal(normal.variantes?.rotulo, 'Paciente', `${id}: seletor de paciente`)
    assert.equal(normal.variantes.atual, 'normal', `${id}: começa normal`)
    for (const o of normal.variantes.opcoes.filter((x) => x.valor !== 'normal')) {
      const r = m.regiaoPorId(id, o.valor)
      assert.equal(r.variantes.atual, o.valor, `${id}/${o.valor}: escolhida`)
      assert.notEqual(r.versao, normal.versao, `${id}/${o.valor}: outra versão refaz o volume`)
      assert.ok(r.vistas.some((x) => x.id === r.vistaInicial), `${id}/${o.valor}: abre num corte que existe`)
      const novos = (r.liquidoLivre ?? []).filter((b) => !(normal.liquidoLivre ?? []).includes(b))
      assert.ok(novos.length, `${id}/${o.valor}: tem líquido`)
      for (const b of novos) {
        for (const lid of [...b.perto.flat(), ...(b.em ?? []), ...(b.comoRotulo ? [b.comoRotulo] : [])]) {
          assert.ok(porId.get(lid) && r.papel(porId.get(lid)), `${id}/${o.valor}: ${lid} entra na cena`)
        }
        assert.ok(b.comoRotulo || r.nomes?.[b.id], `${id}/${o.valor}: o líquido tem nome`)
      }
    }
  }
}

// Etapa E: o peso de Hadlock (1985) com as medidas do P50 da OMS cresce a cada semana e fica na ordem de grandeza da
// curva de peso da própria OMS (cerca de 300 g com 20 semanas e 2,2 kg com 34); o cartão do fêmur o mostra com fonte.
{
  const peso = (s) => m.pesoHadlock(m.p50('dbp', s), m.p50('cc', s), m.p50('ca', s), m.p50('cf', s))
  let antes = 0
  for (const s of m.SEMANAS_DO_SIMULADOR) { const g = peso(s); assert.ok(g > antes, `peso cresce na semana ${s}`); antes = g }
  assert.ok(peso(20) > 250 && peso(20) < 450, `20 semanas: ${Math.round(peso(20))} g`)
  assert.ok(peso(34) > 1900 && peso(34) < 2700, `34 semanas: ${Math.round(peso(34))} g`)
  const f = m.regiaoPorId('obstetricia', '28').valores.femur_direito
  assert.match(f.texto, /Hadlock/)
  assert.match(f.fonte, /Hadlock et al\., American Journal of Obstetrics and Gynecology, 1985$/)
  console.log(`Peso de Hadlock: 20 sem ${Math.round(peso(20))} g, 28 sem ${Math.round(peso(28))} g, 34 sem ${Math.round(peso(34))} g`)
}

// Etapa G: o pé girado 90° em volta do eixo x. A sola (z baixo) vira para trás (y alto), o calcâneo (y alto) sobe,
// e a caixa e os recortes continuam caixas, coerentes com os pontos girados.
{
  const g = { graus: 90, centro: [0, 0, 0] }
  assert.deepEqual(m.girarPonto(g, [5, 0, -10]).map((x) => Math.round(x)), [5, 10, 0], 'a sola vai para trás')
  assert.deepEqual(m.girarPonto(g, [5, 30, 0]).map((x) => Math.round(x)), [5, 0, 30], 'o calcâneo sobe')
  const c = m.girarCaixa(g, { min: [0, -100, 0], max: [10, 50, 20], espacamentoMm: 1 })
  assert.deepEqual([c.min, c.max], [[0, -20, -100], [10, 0, 50]])
  const r = m.girarRecorte(g, { y: [20, 40] })
  assert.deepEqual(r, { z: [20, 40] }, 'o recorte em y vira recorte em z, sem os outros eixos')
  const pe = m.regiaoPorId('pe')
  assert.ok(pe.giro && pe.caixa.max[2] - pe.caixa.min[2] > 200, 'o pé fica de pé: o eixo dele é o z da caixa')
}

// Obstetrícia (Etapa 5): a tabela da OMS lida inteira, o feto desenhado com o percentil 50 da semana (a régua no corte
// dá o número da tabela) e o volume pintado com cada alvo dos cortes presente, em três semanas.
{
  for (const t of Object.values(m.TABELAS)) {
    for (let sem = 14; sem <= 34; sem++) {
      const l = t.get(sem)
      assert.equal(l?.length, 9, `semana ${sem}: nove percentis`)
      for (let k = 1; k < 9; k++) assert.ok(l[k] >= l[k - 1], `semana ${sem}: percentis em ordem`)
    }
  }
  assert.equal(m.p50('dbp', 20), 47); assert.equal(m.p50('cc', 28), 264); assert.equal(m.p50('ca', 32), 279); assert.equal(m.p50('cf', 18), 26)
  for (const sem of [14, 20, 34]) {
    const mod = m.modeloObstetrico(sem)
    for (const x of ['dbp', 'cc', 'ca', 'cf']) assert.ok(Math.abs(mod.medidas[x] - m.p50(x, sem)) < 0.6, `${sem} sem: ${x} desenhado ${mod.medidas[x].toFixed(1)} = OMS ${m.p50(x, sem)}`)
    // O fêmur desenhado (eixo da cápsula mais as duas pontas arredondadas) mede o P50 de ponta a ponta.
    for (const lado of ['direito', 'esquerdo']) {
      const f = mod.partes.find((p) => p.id === `femur_${lado}`).forma
      const pontaAPonta = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]) + 2 * f.r
      assert.ok(Math.abs(pontaAPonta - m.p50('cf', sem)) < 0.6, `${sem} sem: fêmur ${lado} de ponta a ponta ${pontaAPonta.toFixed(1)} = OMS ${m.p50('cf', sem)}`)
    }
    assert.ok(mod.medidas.ofd > mod.medidas.dbp, `${sem} sem: a cabeça é oval (OFD maior que o DBP)`)
    const t0 = performance.now()
    const c = m.pintarModelo(mod)
    const ms = performance.now() - t0
    const n = c.volume.data.length
    assert.ok(n < 32e6, `${sem} sem: volume de ${(n / 1e6).toFixed(1)} milhões de voxels`)
    assert.ok(c.ids.length < 250, `${sem} sem: rótulos cabem em 8 bits`)
    const cont = new Map()
    for (const r of c.rotulos) cont.set(r, (cont.get(r) ?? 0) + 1)
    const R = m.regiaoPorId('obstetricia', String(sem))
    for (const v of R.vistas) assert.ok((cont.get(c.ids.indexOf(v.alvo) + 1) ?? 0) > 20, `${sem} sem: o alvo ${v.alvo} está no volume`)
    // O feto fica dentro da cavidade: nenhum voxel do feto fora do útero (a parede e o que fica por fora dela).
    const [nx, ny] = c.volume.dims
    const s = c.volume.spacing[0], o = c.volume.origin
    const fetais = new Set(c.ids.map((id, i) => (Object.keys(mod.nomes).includes(id) && !['alcas', 'coluna_materna', 'psoas', 'aorta_materna', 'maternal_cava_vein', 'miometrio', 'bexiga_materna', 'liquido_amniotico', 'placenta', 'reto_do_abdome', 'linha_alba'].includes(id) ? i + 1 : 0)).filter(Boolean))
    const cav = mod.partes.find((p) => p.id === 'liquido_amniotico').forma
    let fora = 0, total = 0
    for (let i = 0; i < n; i++) {
      if (!fetais.has(c.rotulos[i])) continue
      total++
      const x = o[0] + (i % nx) * s, y = o[1] + (Math.floor(i / nx) % ny) * s, z = o[2] + Math.floor(i / (nx * ny)) * s
      const d = [(x - cav.c[0]) / cav.r[0], (y - cav.c[1]) / cav.r[1], (z - cav.c[2]) / cav.r[2]]
      if (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 > 1.02) fora++
    }
    assert.ok(fora / total < 0.002, `${sem} sem: ${fora} de ${total} voxels do feto fora da cavidade`)
    console.log(`Obstetrícia ${sem} semanas: ${(n / 1e6).toFixed(1)} M voxels em ${(ms / 1000).toFixed(1)} s`)
  }
}

// Quadril do bebê (Etapa B): os ângulos desenhados caem na faixa de Graf de cada tipo, o volume tem a cabeça, o lábio,
// o ílio e a borda inferior, e as linhas só valem no plano padrão.
{
  const esperado = { I: /^Tipo Ia/, IIa: /^Tipo IIa/, IIc: /^Tipo IIc/, D: /^Tipo D/, III: /^Tipo III/ }
  for (const tipo of m.TIPOS_DE_GRAF) {
    const mod = m.modeloQuadrilBebe(tipo)
    const { alfa, beta } = mod.graf
    assert.match(m.classificarGraf(alfa, beta), esperado[tipo], `tipo ${tipo}: α ${alfa.toFixed(1)}°, β ${beta.toFixed(1)}° → ${m.classificarGraf(alfa, beta)}`)
    if (tipo !== 'I') continue
    const t0 = performance.now()
    const c = m.pintarModelo(mod)
    const ms = performance.now() - t0
    assert.ok(c.volume.data.length < 20e6, `quadril do bebê: ${(c.volume.data.length / 1e6).toFixed(1)} M voxels`)
    const cont = new Map()
    for (const r of c.rotulos) cont.set(r, (cont.get(r) ?? 0) + 1)
    for (const id of ['cabeca_femoral', 'labio_acetabular', 'ilio', 'teto_cartilaginoso', 'capsula_articular', 'trocanter_maior', 'femur', 'isquio', 'gluteo_minimo']) {
      assert.ok((cont.get(c.ids.indexOf(id) + 1) ?? 0) > 50, `quadril do bebê: ${id} no volume`)
    }
    // A pele por fora do quadril (o transdutor de lado) e a cabeça a menos de 3 cm dela.
    const R = m.regiaoPorId('quadril-bebe', 'I')
    const mapa = m.buildSurfaceMap(c.volume, 240)
    const pele = new m.SkinSurface(mapa)
    const pose = { phiDeg: 90, zMm: mod.cabeca[2], rotationDeg: 0, tiltDeg: 0, rockDeg: 0 }
    const q = m.frameFromPose(pele, pose)
    const prof = (mod.cabeca[0] - q.origin[0]) * q.beam[0] + (mod.cabeca[1] - q.origin[1]) * q.beam[1] + (mod.cabeca[2] - q.origin[2]) * q.beam[2]
    assert.ok(prof > 8 && prof < 30, `a cabeça a ${prof.toFixed(1)} mm da pele`)
    assert.ok(m.noPlanoDeGraf(mod.graf, q), 'o corte longitudinal de lado é o plano padrão')
    assert.ok(!m.noPlanoDeGraf(mod.graf, m.frameFromPose(pele, { ...pose, rotationDeg: 90 })), 'girado 90°, não é')
    assert.ok(!m.noPlanoDeGraf(mod.graf, m.frameFromPose(pele, { ...pose, phiDeg: 100 })), 'deslizado para a frente, não é')
    assert.equal(R.vistas[0].alvo, 'cabeca_femoral')
    console.log(`Quadril do bebê: ${(c.volume.data.length / 1e6).toFixed(1)} M voxels em ${(ms / 1000).toFixed(1)} s; α ${mod.graf.alfa.toFixed(0)}°, β ${mod.graf.beta.toFixed(0)}°`)
  }
}

// Agulha (Etapa D): no plano, a haste inteira fica na espessura do feixe e a ponta aparece; fora do plano, só o
// ponto onde cruza; girar o transdutor 90° tira a agulha no plano da imagem. A ponta é avaliada pelo procedimento.
{
  const q = { origin: [0, 0, 0], beam: [0, 0, -1], lateral: [1, 0, 0], elevation: [0, 1, 0] }
  const a = { ...m.inserirAgulha(q, 'no-plano', 30, 19, 1), inseridaMm: 40 }
  const ponta = m.pontaDaAgulha(a)
  assert.ok(ponta[2] < -15 && ponta[2] > -25, `a 30°, 40 mm de agulha descem 20 mm (${ponta[2].toFixed(1)})`)
  assert.ok(Math.abs(ponta[0] - (22 - 40 * Math.cos(Math.PI / 6))) < 0.01, 'anda por baixo da face, do lado do marcador para dentro')
  assert.ok(m.pontaNoPlano(a, q) && m.trechoVisivelMm(a, q) >= 39, 'no plano: a agulha inteira aparece')
  // Com a vista (40 mm de largura e de fundo), a ponta precisa cair dentro do campo, não só na espessura do feixe.
  const vista = { width: 400, height: 400, mmPerPixel: 0.1, aLeft: 20, dTop: 0 }
  assert.ok(m.pontaNoPlano(a, q, vista, 40), 'a 40 mm, a ponta está na tela')
  assert.ok(!m.pontaNoPlano({ ...a, inseridaMm: 90 }, q, vista, 40), 'a 90 mm, a ponta passa da borda e do fundo da tela')
  const girado = { ...q, lateral: [0, 1, 0], elevation: [-1, 0, 0] }
  assert.ok(!m.pontaNoPlano(a, girado) && m.trechoVisivelMm(a, girado) < 3, 'girado 90°: só um ponto da agulha cruza o feixe')
  const f = { ...m.inserirAgulha(q, 'fora-do-plano', 45, 19), inseridaMm: 10 }
  assert.ok(m.pontaNoPlano(f, q), 'fora do plano: com 10 mm a 45°, a ponta chega ao plano (7 mm antes da face)')
  assert.ok(m.trechoVisivelMm(f, q) < 3, 'fora do plano: só um ponto aparece')
  // Mirando um alvo a 4 mm do meio e 12 mm de fundo: a agulha passa por ele (a menos de 1 mm).
  const mira = m.agulhaAteOAlvo(q, -4, 12, 19, 1)
  const alvoW = [-4, 0, -12]
  let perto = Infinity
  for (let t = 0; t < 60; t += 0.25) { const pt = m.pontaDaAgulha({ ...mira, inseridaMm: t }); perto = Math.min(perto, Math.hypot(pt[0] - alvoW[0], pt[1] - alvoW[1], pt[2] - alvoW[2])) }
  assert.ok(perto < 1, `a agulha mirada passa no alvo (${perto.toFixed(2)} mm)`)
  const ombro = m.regiaoPorId('ombro').procedimentos[0]
  assert.equal(m.avaliarPonta(ombro, { id: 'subdeltoid_bursa_r', nome: 'Bolsa' }).estado, 'certo')
  assert.equal(m.avaliarPonta(ombro, { id: 'supraspinatus_muscle_r', nome: 'Tendão' }).estado, 'perigo')
  assert.equal(m.avaliarPonta(ombro, { id: 'deltoid_r', nome: 'Deltoide' }).estado, 'andando')
  const femoral = m.regiaoPorId('quadril').procedimentos[0]
  assert.equal(m.avaliarPonta(femoral, { id: 'iliacus_r', nome: 'Ilíaco', distanciaMm: 2 }).estado, 'certo', 'a 2 mm do nervo, fora dele')
  assert.equal(m.avaliarPonta(femoral, { id: 'femoral_nerve_r', nome: 'Nervo', distanciaMm: 0 }).estado, 'perigo', 'dentro do nervo')
  assert.equal(m.avaliarPonta(femoral, { id: 'femoral_artery_r', nome: 'Artéria' }).estado, 'perigo', 'na artéria')
  assert.match(m.avaliarPonta(femoral, { id: 'iliacus_r', nome: 'Ilíaco', distanciaMm: 9 }).texto, /9 mm do alvo/)
}

// Realce (Etapa F): contas brilhantes sobre sombra viram linha contínua; as mesmas contas sobre tecido, não.
{
  const W = 120, H = 200, mm = 0.1
  const img = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < W * H; i++) { const v = 90; img[i * 4] = v; img[i * 4 + 1] = v; img[i * 4 + 2] = v; img[i * 4 + 3] = 255 }
  const pinta = (x, y, v) => { const q = (y * W + x) * 4; img[q] = v; img[q + 1] = v; img[q + 2] = v }
  // Abaixo da linha 60, sombra (escuro, mas não preto); na linha 60, contas de 4 px a cada 10 px; na linha 30, o mesmo sobre tecido.
  for (let y = 61; y < H; y++) for (let x = 0; x < W; x++) pinta(x, y, 8)
  for (let x = 0; x < W; x++) { const conta = x % 10 < 4 ? 230 : 40; pinta(x, 60, conta); pinta(x, 30, conta) }
  m.realcarRefletores(img, W, H, mm, 0, 20)
  const lum = (x, y) => img[(y * W + x) * 4]
  assert.ok(lum(57, 60) > 150, `entre as contas sobre a sombra, a linha fica brilhante (${lum(57, 60)})`)
  assert.equal(lum(57, 30), 40, 'sobre o tecido, nada muda')
  assert.equal(lum(57, 80), 8, 'a sombra fica escura')
}

// Anisotropia: um tendão reto ao longo de x num bloco de músculo. Feixe perpendicular às fibras: tudo brilhante;
// inclinado 30°: tudo escuro (nos dois eixos); 16°: parte. Desfazer devolve o volume; corte e toque seguem tendão.
{
  const T = m.TECIDO
  const dims = [60, 30, 30], n = 60 * 30 * 30
  const data = new Uint8Array(n).fill(T.musculo), rot = new Uint8Array(n).fill(2)
  for (let z = 12; z <= 18; z++) for (let y = 12; y <= 18; y++) for (let x = 0; x < 60; x++) { const i = x + 60 * (y + 30 * z); data[i] = T.tendao; rot[i] = 1 }
  const vol = { dims, spacing: [1, 1, 1], origin: [0, 0, 0], data }
  const fibras = m.medirFibras(vol, rot)
  assert.equal(fibras.lista.length, 60 * 49, 'lista os voxels do tendão')
  const original = Uint8Array.from(data)
  const plano = (grau, longo) => {
    const a = (grau * Math.PI) / 180
    const beam = [Math.sin(a), 0, -Math.cos(a)], inclinado = [Math.cos(a), 0, Math.sin(a)]
    const pele = { skinNormal: [0, 0, 1] }
    return longo ? { origin: [30, 15, 29], beam, lateral: inclinado, elevation: [0, 1, 0], ...pele } : { origin: [30, 15, 29], beam, lateral: [0, 1, 0], elevation: inclinado, ...pele }
  }
  for (const longo of [true, false]) {
    const reto = m.aplicarAnisotropia(vol, fibras, plano(0, longo), 30, 20)
    assert.equal(reto.fracaoEscura, 0, `feixe perpendicular: o tendão brilha (eixo ${longo ? 'longo' : 'curto'})`)
    reto.desfazer()
    const torto = m.aplicarAnisotropia(vol, fibras, plano(30, longo), 30, 20)
    assert.ok(torto.fracaoEscura > 0.95, `inclinado 30°: o tendão escurece (${(torto.fracaoEscura * 100).toFixed(0)}%)`)
    assert.ok(data.some((c) => c === T.tendaoAnisotropico), 'o tecido vira tendão anisotrópico')
    assert.equal(m.CLASSE_DO_CORTE[T.tendaoAnisotropico], T.tendao, 'no corte e no toque continua tendão')
    torto.desfazer()
    assert.ok(data.every((c, i) => c === original[i]), 'desfazer devolve o tendão')
  }
  const meio = m.aplicarAnisotropia(vol, fibras, plano(16, true), 30, 20)
  assert.ok(meio.fracaoEscura > 0.2 && meio.fracaoEscura < 0.8, `16°: escurece em parte (${(meio.fracaoEscura * 100).toFixed(0)}%)`)
  meio.desfazer()
  // Pintar só nervos e vasos: o resto do corte fica transparente.
  const ch = Int32Array.from([T.nervo | (1 << 8), T.sangue | (2 << 8), T.musculo | (3 << 8), T.tendao | (4 << 8), -1])
  const px = new Uint8ClampedArray(5 * 4).fill(255)
  const bit = (id) => 1 << m.GRUPOS_DO_CORTE.findIndex((g) => g.id === id)
  m.filtrarCorte({ chaves: ch }, px, bit('nervos') | bit('vasos'))
  assert.deepEqual([px[3], px[7], px[11], px[15]], [255, 255, 0, 0], 'pintar só nervos e vasos apaga músculo e tendão')
  const tudo = new Uint8ClampedArray(5 * 4).fill(255)
  m.filtrarCorte({ chaves: ch }, tudo, m.PINTAR_TUDO)
  assert.ok(tudo.every((x) => x === 255), 'com tudo ligado o corte não muda')
  assert.ok(m.AJUSTES_MSK.some((t) => t.tissue === T.tendaoAnisotropico && t.props.backscatter < 0.3), 'tendão anisotrópico hipoecoico no motor')
}


// Nomes no corte: o ponto do nome cai dentro da estrutura (também numa em C), sem sobreposição, e a orientação.
{
  const W = 120, H = 80
  const ch = new Int32Array(W * H).fill(5 << 8)
  // Um "C": um anel aberto à direita, centro (40, 40), raio de 12 a 24.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = Math.hypot(x - 40, y - 40)
    if (r >= 12 && r <= 24 && x < 52) ch[y * W + x] = 7 << 8
  }
  // Um círculo cheio de raio 14 em (95, 40).
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 95, y - 40) <= 14) ch[y * W + x] = 9 << 8
  const pts = m.pontosDosRotulos(ch, W, H)
  const doC = pts.find((p) => p.chave === 7 << 8), circ = pts.find((p) => p.chave === 9 << 8)
  const dentro = (p, k) => ch[Math.floor(p.y * H) * W + Math.floor(p.x * W)] === k
  assert.ok(doC && dentro(doC, 7 << 8), 'o ponto do nome do C fica no próprio C, não no vazio do meio')
  assert.ok(circ && Math.abs(circ.x * W - 95) <= 4 && Math.abs(circ.y * H - 40) <= 4, 'no círculo, o ponto é o centro')
  assert.ok(circ.raio * W > 9 && circ.raio * W < 17, `raio livre do círculo perto de 14 (${(circ.raio * W).toFixed(1)})`)
  const medir = (t) => t.length * 6
  const muitos = Array.from({ length: 30 }, (_, i) => ({ texto: `nome ${i}`, x: 50 + (i % 3), y: 50 + (i % 2), raio: 2, prioridade: i }))
  const postos = m.distribuirNomes(muitos, medir, 10, { x0: 0, y0: 0, x1: 200, y1: 120 })
  assert.equal(postos[0].texto, 'nome 0', 'o mais importante entra primeiro')
  for (let a = 0; a < postos.length; a++) for (let b = a + 1; b < postos.length; b++) {
    const A = postos[a], B = postos[b]
    assert.ok(Math.abs(A.cx - B.cx) * 2 >= A.largura + B.largura - 1e-6 || Math.abs(A.cy - B.cy) * 2 >= A.altura + B.altura - 1e-6, 'nomes não se sobrepõem')
  }
  assert.ok(postos.length < muitos.length, 'num corte cheio, alguns nomes ficam de fora')
  const grande = m.distribuirNomes([{ texto: 'n. mediano', x: 100, y: 60, raio: 40, prioridade: 0 }], medir, 10, { x0: 0, y0: 0, x1: 200, y1: 120 })
  assert.equal(grande[0].ancora, null, 'cabendo, o nome fica dentro, sem linha')
  assert.equal(m.nomeCurto('Nervo mediano direito'), 'n. mediano')
  assert.equal(m.nomeCurto('Tendão do músculo flexor radial do carpo'), 't. flexor radial do carpo')
  assert.equal(m.palavraDaDirecao([0, 0, 1], 'tronco', false), 'cranial')
  assert.equal(m.palavraDaDirecao([1, 0, 0], 'punho', true), 'radial')
  assert.equal(m.palavraDaDirecao([-1, 0, 0], 'membro', true), 'medial')
  assert.equal(m.palavraDaDirecao([0, 1, 0], 'punho', true), 'palmar')
  assert.equal(m.grupoDaChave(m.TECIDO.nervo), 0, 'nervo é o primeiro grupo')
}

// Etapa A: desafio "encontre o corte" e "Me leva ao corte".
{
  const alvo = { phiDeg: 30, zMm: 100, rotationDeg: 90, tiltDeg: 0, rockDeg: 0 }
  const perfeito = m.compararPoses(alvo, alvo, 1.5)
  assert.equal(perfeito.nota, 100)
  assert.deepEqual(perfeito.dicas, [], 'no corte, nenhuma dica')
  assert.equal(m.difAngulo(350, 10), 20)
  assert.equal(m.difAngulo(10, 350), -20)
  // 20 mm para baixo e girado 30°: a primeira dica é deslizar para cima; a nota cai, mas não zera.
  const longe = m.compararPoses({ ...alvo, zMm: 80, rotationDeg: 60 }, alvo, 1.5)
  assert.match(longe.dicas[0], /Deslize para cima cerca de 20 mm/)
  assert.ok(longe.dicas.some((d) => /Gire cerca de 30° no sentido do \+/.test(d)), longe.dicas.join(' | '))
  assert.ok(longe.nota > 30 && longe.nota < NOTA(), `nota ${longe.nota}`)
  // Girado 180°: o mesmo plano, espelhado; perde pouco e avisa.
  const espelhado = m.compararPoses({ ...alvo, rotationDeg: 270 }, alvo, 1.5)
  assert.ok(espelhado.invertido && espelhado.nota >= 85 && espelhado.nota < 100, `espelhado ${espelhado.nota}`)
  assert.ok(espelhado.dicas.some((d) => /espelhada/.test(d)))
  // Girado 180°, inclinar e balançar trocam de sinal: o plano da bexiga (90°, 30°) é o mesmo em (270°, −30°).
  const bexiga = { ...alvo, tiltDeg: 30 }
  const igual = m.compararPoses({ ...bexiga, rotationDeg: 270, tiltDeg: -30 }, bexiga, 1.5)
  const torto = m.compararPoses({ ...bexiga, rotationDeg: 270, tiltDeg: 30 }, bexiga, 1.5)
  assert.ok(igual.inclinacaoDeg === 0 && igual.nota >= 85, `espelhado com inclinação: ${igual.nota}`)
  assert.ok(torto.inclinacaoDeg === 60 && torto.nota < igual.nota - 15, `plano 60° fora: ${torto.nota}`)
  // A frente e trás usa os mm de pele por grau.
  const frente = m.compararPoses({ ...alvo, phiDeg: 20 }, alvo, 2)
  assert.match(frente.dicas[0], /Deslize para a frente cerca de 20 mm/)
  // A pose inicial do desafio fica longe (nota baixa) e dentro dos limites da pele.
  let k = 0
  const fixo = [0.1, 0.9, 0.3, 0.7, 0.5, 0.2, 0.8]
  const inicio = m.poseInicialDoDesafio(alvo, 1.5, [60, 140], () => fixo[k++ % fixo.length])
  assert.ok(inicio.zMm >= 60 && inicio.zMm <= 140)
  assert.ok(m.compararPoses(inicio, alvo, 1.5).nota < 60, 'o desafio começa longe do corte')
  // O caminho do "Me leva" começa e termina nas poses certas e gira pelo lado mais curto.
  const de = { phiDeg: 0, zMm: 0, rotationDeg: 350, tiltDeg: 10, rockDeg: 0 }
  const ate = { phiDeg: 10, zMm: 20, rotationDeg: 10, tiltDeg: 0, rockDeg: 0 }
  assert.deepEqual(m.interpolarPose(de, ate, 0), de)
  assert.equal(m.interpolarPose(de, ate, 1).rotationDeg, 10)
  const meio = m.interpolarPose(de, ate, 0.5).rotationDeg
  assert.ok(meio < 1 || meio > 359, `giro pelo lado curto: ${meio}`)
  assert.match(m.fraseDaNota(100), /perfeito/)
  function NOTA() { return m.NOTA_DE_ACERTO }
  // Pintar: só os grupos que o volume tem.
  const vol = new Uint8Array(1000).fill(m.TECIDO.musculo)
  vol.fill(m.TECIDO.nervo, 0, 60)
  const bits = m.gruposDoVolume(vol)
  assert.ok(bits & 1, 'nervo presente')
  assert.ok(!(bits & 2), 'sem vasos')
  vol.fill(m.TECIDO.musculo, 0, 960); vol.fill(m.TECIDO.nervo, 960, 1000)
  assert.ok(!(m.gruposDoVolume(vol) & 1), 'menos de 50 voxels não conta')
}

console.log(`Ultrassom: fantoma, motor e corte anatômico ok (corte ${corte.ms.toFixed(0)} ms; cortical ${pico.toFixed(0)}, sombra ${sombra.toFixed(0)}, músculo ${musculo.toFixed(0)}).`)

// Etapa G6: a manobra desloca a estrutura de voxels inteiros (atlas → motor troca o sinal de x e y) e desfazer
// devolve o volume exatamente como era.
{
  const dims = [10, 10, 10]
  const data = new Uint8Array(1000).fill(m.TECIDO.musculo)
  const rot = new Uint8Array(1000)
  rot[5 + 10 * (5 + 10 * 5)] = 1
  data[5 + 10 * (5 + 10 * 5)] = m.TECIDO.osso
  const antes = data.slice()
  const volta = m.aplicarManobra({ dims, spacing: [1, 1, 1], origin: [0, 0, 0], data }, rot, ['talus_r'], [{ ids: ['talus_r'], mm: [-2, 0, 1] }], 1)
  assert.equal(data[7 + 10 * (5 + 10 * 6)], m.TECIDO.osso, 'manobra: o osso andou 2 voxels em x do motor e 1 em z')
  assert.equal(data[5 + 10 * (5 + 10 * 5)], m.TECIDO.septo, 'manobra: o lugar vazio vira septo')
  volta()
  assert.deepEqual(data, antes, 'manobra: desfazer devolve o volume')
  console.log('Manobras: deslocamento e desfazer ok.')
}

// Página de entrada (04/12/2026): os números escritos para a capa e as vendas batem com as regiões, e as pontes
// entre o Atlas 3D e o ultrassom levam a regiões que existem dos dois lados.
{
  const lista = m.REGIOES
  const patologias = lista.reduce((t, r) => { const v = m.comPatologia(r).variantes; return t + (v && v !== r.variantes ? v.opcoes.length - 1 : 0) }, 0)
  const contado = {
    regioes: lista.length,
    cortes: lista.reduce((t, r) => t + r.vistas.length, 0),
    patologias,
    procedimentos: lista.reduce((t, r) => t + (r.procedimentos?.length ?? 0), 0),
    manobras: lista.reduce((t, r) => t + (r.manobras?.length ?? 0), 0),
  }
  assert.deepEqual({ ...m.NUMEROS_ULTRASSOM }, contado, 'ultrassom/numeros.ts: atualize os números da capa e das vendas')
  const ids = new Set(lista.map((r) => r.id))
  const atlas = readFileSync('src/atlas3d/dados/regioes.ts', 'utf8')
  for (const [a, u] of Object.entries(m.ULTRASSOM_DO_ATLAS)) {
    assert(ids.has(u), `ligacoes.ts: ${u} não é região do ultrassom`)
    assert(atlas.includes(`id: '${a}'`), `ligacoes.ts: ${a} não é região do atlas`)
  }
  for (const [u, a] of Object.entries(m.ATLAS_DO_ULTRASSOM)) {
    assert(ids.has(u), `ligacoes.ts: ${u} não é região do ultrassom`)
    assert(atlas.includes(`id: '${a}'`), `ligacoes.ts: ${a} não é região do atlas`)
  }
  // As regiões do Corpo inteiro do atlas (órgãos) abrem nesse modo; as do aparelho locomotor, na Ortopedia.
  const corpo = atlas.slice(atlas.indexOf('REGIOES_CORPO'))
  for (const [u, a] of Object.entries(m.ATLAS_DO_ULTRASSOM)) {
    const pedeCorpo = corpo.includes(`id: '${a}'`)
    assert.equal(m.atlasDoUltrassom(u), `/atlas/${a}${pedeCorpo ? '?m=corpo' : ''}`, `ligacoes.ts: ${u} deve abrir o atlas ${pedeCorpo ? 'no Corpo inteiro' : 'na Ortopedia'}`)
  }
  for (const r of lista) assert(readFileSync('src/paginas/UltrassomHub.tsx', 'utf8').includes(`regiao-\${regiao.id}`) && readFileSync(`public/ultrassom/hub/regiao-${r.id}.webp`).length > 1000, `falta o print da região ${r.id} na página de entrada`)
  console.log(`Página de entrada: ${contado.regioes} regiões, ${contado.cortes} cortes, ${contado.patologias} patologias, ${contado.procedimentos} procedimentos e ${contado.manobras} manobras; pontes com o atlas ok.`)
}
