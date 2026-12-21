import { DEFAULT_SETTINGS, type ImageSettings, pixelToPlane, UltrasoundSimulator } from '../motor/simulate'
import { frameFromPose, planeToWorld, PROBES, type ProbeFrame } from '../motor/probe'
import { buildSurfaceMap, SkinSurface } from '../motor/surface'
import type { ClassVolume } from '../motor/volume'
import type { Vec3 } from '../motor/math'
import { AJUSTES_MSK, TECIDO } from './tecidos'
import { voxelizarCena, type CenaVoxel } from './voxelizar'
import { desenharCorte, estruturaNoPonto, filtrarCorte, grupoPintado, gruposDoVolume, paletaDoCorte, PINTAR_TUDO, type PaletaCorte } from './corte'
import type { Pedido, Resposta } from './mensagens'
import { realcarRefletores } from './realce'
import { campoDosNervos, type CampoNervos } from './fasciculos'
import { comprimirVeias, voxelsDeVeia } from './compressao'
import { pintarModelo } from './obstetricia'
import { modeloPorChave } from '../regioes/modelos'
import { pontoDeFrente, pontoDePeleMaisPerto } from './mira'
import { aplicarAnisotropia, medirFibras, type Fibras } from './anisotropia'
import { pontosDosRotulos, type PontoDeRotulo } from './rotulos'
import { buildFlowField } from '../motor/flow'
import { TISSUE } from '../motor/tissues'
import { campoDeFluxoDosMembros, vasosComoIliacas } from './fluxo'
import { aplicarManobra } from './manobra'

/**
 * O trabalho pesado fora da tela: monta o volume de tecidos do ombro (uma vez, guardado no aparelho) e
 * desenha cada quadro do ultrassom com o motor do Insonate. A página só manda a pose e os ajustes.
 */

/** O escopo do trabalhador, sem puxar a biblioteca de tipos de worker (que briga com a do DOM). */
const escopo = self as unknown as { postMessage(m: Resposta, t: Transferable[]): void; onmessage: ((ev: MessageEvent<Pedido>) => void) | null }
const enviar = (r: Resposta, transferir: Transferable[] = []) => escopo.postMessage(r, transferir)

let cena: CenaVoxel | null = null
let pele: SkinSurface | null = null
let simulador: UltrasoundSimulator | null = null
let paleta: PaletaCorte | null = null
let nervos: CampoNervos | null = null
let veias: Int32Array = new Int32Array(0)
/** Desfaz a compressão das veias do quadro anterior (ela fica até o próximo, para o toque achar o mesmo corte). */
let descomprimir: () => void = () => {}
/** Desfaz a anisotropia do quadro anterior (vem antes da compressão ao desfazer, na ordem inversa). */
let desfazerAnisotropia: () => void = () => {}
let fibras: Fibras | null = null
/** A manobra em curso (Etapa G6): desfaz o deslocamento; com ela, sem anisotropia nem veia apertada. */
let desfazerManobra: (() => void) | null = null
/** Abdome: a pressão também vai para o motor (afunda a face e afasta o gás). */
let pressaoNoMotor = false
let sonda: 'linear' | 'curvilinear' = 'linear'
let ultimo: { frame: ProbeFrame; view: ReturnType<UltrasoundSimulator['render']>['view'] } | null = null

const CACHE = 'ultrassom-v1'
/** Quantas regiões ficam guardadas no aparelho ao mesmo tempo (cada uma tem de 10 a 40 MB). */
const GUARDADAS = 3

async function lerDoCache(versao: string): Promise<CenaVoxel | null> {
  try {
    if (typeof caches === 'undefined') return null
    const resposta = await (await caches.open(CACHE)).match(`/__ultrassom/${versao}`)
    if (!resposta) return null
    const bytes = new Uint8Array(await resposta.arrayBuffer())
    const tamanho = new DataView(bytes.buffer).getUint32(0, true)
    const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + tamanho))) as {
      dims: [number, number, number]; spacing: [number, number, number]; origin: Vec3; ids: string[]
    }
    const n = meta.dims[0] * meta.dims[1] * meta.dims[2]
    const inicio = 4 + tamanho
    if (bytes.length !== inicio + 2 * n) return null
    const volume: ClassVolume = { dims: meta.dims, spacing: meta.spacing, origin: meta.origin, data: bytes.slice(inicio, inicio + n) }
    return { volume, rotulos: bytes.slice(inicio + n), ids: meta.ids }
  } catch {
    return null
  }
}

async function guardarNoCache(versao: string, c: CenaVoxel) {
  try {
    if (typeof caches === 'undefined') return
    const meta = new TextEncoder().encode(JSON.stringify({ dims: c.volume.dims, spacing: c.volume.spacing, origin: c.volume.origin, ids: c.ids }))
    const n = c.volume.data.length
    const bytes = new Uint8Array(4 + meta.length + 2 * n)
    new DataView(bytes.buffer).setUint32(0, meta.length, true)
    bytes.set(meta, 4)
    bytes.set(c.volume.data, 4 + meta.length)
    bytes.set(c.rotulos, 4 + meta.length + n)
    const cache = await caches.open(CACHE)
    // Uma versão por região (as antigas da mesma região saem) e no máximo GUARDADAS regiões: a mais antiga sai.
    const regiao = versao.replace(/-v\d+$/, '')
    const chaves = await cache.keys()
    const outras: Request[] = []
    for (const pedido of chaves) {
      const nome = new URL(pedido.url).pathname.split('/').pop() ?? ''
      if (nome.replace(/-v\d+$/, '') === regiao) await cache.delete(pedido)
      else outras.push(pedido)
    }
    for (const pedido of outras.slice(0, Math.max(0, outras.length - (GUARDADAS - 1)))) await cache.delete(pedido)
    await cache.put(`/__ultrassom/${versao}`, new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }))
  } catch {
    // Sem espaço ou sem permissão: monta de novo na próxima visita.
  }
}

/** O raio do leque (0 no linear) e a meia largura da face, para a anisotropia. */
function geometriaDaSonda() {
  const convexo = sonda === 'curvilinear'
  const raio = convexo ? PROBES.curvilinear.faceRadiusMm : 0
  return { raio, meiaFace: convexo ? raio * Math.sin((PROBES.curvilinear.fovDeg * Math.PI) / 360) : PROBES.linear.widthMm / 2 }
}

function configuracao(p: Extract<Pedido, { tipo: 'quadro' }>): ImageSettings {
  const a = p.ajustes
  return {
    ...DEFAULT_SETTINGS,
    probe: sonda,
    frequencyMHz: a.frequenciaMHz,
    depthMm: a.profundidadeMm,
    gainDb: a.ganhoDb,
    focusMm: a.focoMm,
    dynamicRangeDb: a.faixaDinamicaDb,
    speckleReduction: a.reducaoSpeckle,
    persistence: a.persistencia,
    noise: true,
    // Etapa G4: Doppler colorido numa caixa que cobre quase todo o campo; o tempo anda com o relógio (o pulso).
    doppler: a.doppler && simulador?.hasFlow ? 'color' : 'off',
    colorBox: { center: 0.5, width: 0.7, top: 2, bottom: Math.max(10, a.profundidadeMm * 0.9) },
    scaleCmS: sonda === 'curvilinear' ? 30 : 25,
    timeMs: performance.now(),
    pressure: pressaoNoMotor ? p.pressao : 0,
  }
}

/** O fluxo para o Doppler, montado na primeira vez que ele é ligado: o do motor no abdome, o dos membros no resto. */
function prepararFluxo() {
  if (!cena || !simulador || simulador.hasFlow) return
  const d = cena.volume.data
  let abdome = false
  for (let i = 0; i < d.length && !abdome; i += 7) abdome = d[i] === TISSUE.aorta || d[i] === TISSUE.ivc || d[i] === TISSUE.portalVein
  simulador.setFlow(abdome ? buildFlowField(cena.volume) : campoDeFluxoDosMembros(cena.volume, cena.rotulos))
}

escopo.onmessage = async (ev: MessageEvent<Pedido>) => {
  const p = ev.data
  try {
    if (p.tipo === 'montar') {
      const inicio = performance.now()
      let doCache = true
      cena = await lerDoCache(p.versao)
      if (!cena) {
        doCache = false
        cena = p.modelo ? pintarModelo(modeloPorChave(p.modelo), (fracao, etapa) => enviar({ tipo: 'progresso', fracao, etapa })) : voxelizarCena(p.malhas, p.caixa, {
          ...p.opcoes,
          aoProgresso: (fracao, etapa) => enviar({ tipo: 'progresso', fracao, etapa }),
        })
        await guardarNoCache(p.versao, cena)
      }
      const mapa = buildSurfaceMap(cena.volume, 240)
      pele = new SkinSurface(mapa)
      simulador = new UltrasoundSimulator(cena.volume)
      simulador.setTissues(AJUSTES_MSK)
      paleta = paletaDoCorte(cena.ids)
      const c = cena
      nervos = campoDosNervos(c.volume.dims, c.volume.spacing[0], c.volume.origin, (i) => c.volume.data[i] === TECIDO.nervo || c.volume.data[i] === TECIDO.epineuro, c.rotulos)
      veias = voxelsDeVeia(c.volume, c.rotulos, paleta.veia)
      descomprimir = () => {}
      desfazerAnisotropia = () => {}
      desfazerManobra = null
      fibras = medirFibras(c.volume, c.rotulos)
      pressaoNoMotor = !!p.pressaoNoMotor
      sonda = p.sonda ?? 'linear'
      enviar({ tipo: 'pronto', superficie: mapa, ids: cena.ids, grupos: gruposDoVolume(cena.volume.data), doCache, ms: performance.now() - inicio })
      return
    }
    if (!cena || !pele || !simulador) return
    if (p.tipo === 'quadro') {
      const inicio = performance.now()
      const frame = frameFromPose(pele, p.pose, pressaoNoMotor ? p.pressao : 0)
      desfazerAnisotropia()
      descomprimir()
      descomprimir = desfazerManobra ? () => {} : comprimirVeias(cena.volume, cena.rotulos, veias, frame, p.pressao, p.ajustes.profundidadeMm)
      let anisotropia = 0
      if (fibras && !desfazerManobra) {
        const { raio, meiaFace } = geometriaDaSonda()
        const r = aplicarAnisotropia(cena.volume, fibras, frame, p.ajustes.profundidadeMm, meiaFace, raio)
        desfazerAnisotropia = r.desfazer
        anisotropia = r.fracaoEscura
      }
      if (p.ajustes.doppler) prepararFluxo()
      const voltarVasos = p.ajustes.doppler && simulador.hasFlow ? vasosComoIliacas(cena.volume) : () => {}
      const rgba = new Uint8ClampedArray(p.largura * p.altura * 4)
      const info = simulador.render(frame, configuracao(p), { width: p.largura, height: p.altura, rgba })
      voltarVasos()
      // Etapa F: a superfície do osso contínua, como no processamento do aparelho (realce.ts).
      realcarRefletores(rgba, p.largura, p.altura, info.view.mmPerPixel, info.view.dTop, p.ajustes.profundidadeMm)
      ultimo = { frame, view: info.view }
      // O corte anatômico do mesmo plano, só quando a página pede (a pose ou a profundidade mudaram).
      let anatomia: Uint8ClampedArray<ArrayBuffer> | null = null
      let msAnatomia = 0
      let rotulos: PontoDeRotulo[] | null = null
      if (p.anatomia && paleta) {
        anatomia = new Uint8ClampedArray(p.largura * p.altura * 4)
        const corte = desenharCorte({ volume: cena.volume, rotulos: cena.rotulos, paleta, frame, view: info.view, profundidadeMm: p.ajustes.profundidadeMm, nervos, estilo: p.estilo, convexo: sonda === 'curvilinear' ? { raioMm: PROBES.curvilinear.faceRadiusMm, meioAnguloRad: (PROBES.curvilinear.fovDeg * Math.PI) / 360 } : null }, anatomia)
        filtrarCorte(corte, anatomia, p.pintar ?? PINTAR_TUDO)
        // Onde escrever os nomes: só do que está pintado.
        rotulos = pontosDosRotulos(corte.chaves, p.largura, p.altura).filter((r) => grupoPintado(r.chave, p.pintar ?? PINTAR_TUDO))
        msAnatomia = corte.ms
      }
      enviar(
        {
          tipo: 'quadro', numero: p.numero, largura: p.largura, altura: p.altura, rgba: rgba.buffer, view: info.view,
          quadro: { origin: frame.origin, beam: frame.beam, lateral: frame.lateral, elevation: frame.elevation },
          contato: info.contact, anisotropia, ms: performance.now() - inicio, anatomia: anatomia ? anatomia.buffer : null, msAnatomia, rotulos,
        },
        anatomia ? [rgba.buffer, anatomia.buffer] : [rgba.buffer],
      )
      return
    }
    if (p.tipo === 'apontar') {
      if (!ultimo) return
      const { a, d } = pixelToPlane(ultimo.view, p.x, p.y)
      const w = planeToWorld(ultimo.frame, a, d)
      // A mesma votação do corte anatômico: o nome é o da cor que está debaixo do dedo.
      const chave = estruturaNoPonto(cena.volume, cena.rotulos, w)
      enviar({ tipo: 'apontado', numero: p.numero, rotulo: chave >>> 8, classe: chave & 0xff })
      return
    }
    if (p.tipo === 'sondar') {
      // A ponta da agulha: a mesma votação do toque, e a menor distância até as estruturas pedidas (num cubo em volta).
      const chave = estruturaNoPonto(cena.volume, cena.rotulos, p.ponto)
      let distanciaMm: number | undefined
      if (p.perto?.length) {
        const alvos = new Set(p.perto.map((id) => cena!.ids.indexOf(id) + 1).filter((r) => r > 0))
        const { dims, spacing, origin } = cena.volume
        const s = spacing[0], raio = p.raioMm ?? 15, n = Math.ceil(raio / s)
        const c = [0, 1, 2].map((e) => Math.round((p.ponto[e] - origin[e]) / s))
        let melhor = Infinity
        for (let k = Math.max(0, c[2] - n); k <= Math.min(dims[2] - 1, c[2] + n); k++) {
          for (let j = Math.max(0, c[1] - n); j <= Math.min(dims[1] - 1, c[1] + n); j++) {
            for (let i = Math.max(0, c[0] - n); i <= Math.min(dims[0] - 1, c[0] + n); i++) {
              if (!alvos.has(cena.rotulos[i + dims[0] * (j + dims[1] * k)])) continue
              const d2 = ((i - c[0]) ** 2 + (j - c[1]) ** 2 + (k - c[2]) ** 2) * s * s
              if (d2 < melhor) melhor = d2
            }
          }
        }
        distanciaMm = Math.sqrt(melhor)
      }
      enviar({ tipo: 'sondado', numero: p.numero, rotulo: chave >>> 8, classe: chave & 0xff, distanciaMm })
      return
    }
    if (p.tipo === 'achar') {
      // Varre o plano em passos de 0,5 mm e fica com o ponto da estrutura mais perto da linha do meio e da superfície.
      const alvos = new Set(p.ids.map((id) => cena!.ids.indexOf(id) + 1).filter((r) => r > 0))
      const { dims, spacing, origin } = cena.volume
      const q = p.quadro
      let melhor: { a: number; d: number; custo: number } | null = null
      for (let d = 2; d <= p.profundidadeMm; d += 0.5) {
        for (let a = -p.larguraMm / 2; a <= p.larguraMm / 2; a += 0.5) {
          const i = Math.round((q.origin[0] + q.lateral[0] * a + q.beam[0] * d - origin[0]) / spacing[0])
          const j = Math.round((q.origin[1] + q.lateral[1] * a + q.beam[1] * d - origin[1]) / spacing[1])
          const k = Math.round((q.origin[2] + q.lateral[2] * a + q.beam[2] * d - origin[2]) / spacing[2])
          if (i < 0 || j < 0 || k < 0 || i >= dims[0] || j >= dims[1] || k >= dims[2]) continue
          if (!alvos.has(cena.rotulos[i + dims[0] * (j + dims[1] * k)])) continue
          const custo = Math.abs(a) * 2 + d
          if (!melhor || custo < melhor.custo) melhor = { a, d, custo }
        }
      }
      enviar({ tipo: 'achado', numero: p.numero, a: melhor?.a ?? null, d: melhor?.d ?? null })
      return
    }
    if (p.tipo === 'listar') {
      // Uma grade de 48 × 48 sobre a imagem; cada célula vota na estrutura do centro dela (a mesma do toque).
      if (!ultimo) return
      const G = 48
      const { width: W, height: H } = ultimo.view
      const soma = new Map<number, { n: number; x: number; y: number; celulas: number[] }>()
      const convexo = sonda === 'curvilinear'
      const meio = (PROBES.curvilinear.fovDeg * Math.PI) / 360
      const raio = PROBES.curvilinear.faceRadiusMm
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        const x = ((i + 0.5) / G) * W, y = ((j + 0.5) / G) * H
        const { a, d } = pixelToPlane(ultimo.view, x, y)
        // No convexo, só o que está dentro do leque.
        if (convexo && (d < 0 || Math.abs(Math.atan2(a, d + raio)) > meio)) continue
        const chave = estruturaNoPonto(cena.volume, cena.rotulos, planeToWorld(ultimo.frame, a, d))
        const e = soma.get(chave) ?? { n: 0, x: 0, y: 0, celulas: [] }
        e.n++; e.x += x / W; e.y += y / H; e.celulas.push(x / W, y / H)
        soma.set(chave, e)
      }
      // O ponto da estrutura: a célula dela mais perto do centro (num tendão em C, o centro cai fora dele).
      const estruturas = [...soma].map(([chave, e]) => {
        const cx = e.x / e.n, cy = e.y / e.n
        let x = cx, y = cy, menor = Infinity
        for (let k = 0; k < e.celulas.length; k += 2) {
          const d = (e.celulas[k] - cx) ** 2 + (e.celulas[k + 1] - cy) ** 2
          if (d < menor) { menor = d; x = e.celulas[k]; y = e.celulas[k + 1] }
        }
        return { rotulo: chave >>> 8, classe: chave & 0xff, area: e.n / (G * G), x, y }
      })
      enviar({ tipo: 'listado', estruturas })
      return
    }
    if (p.tipo === 'manobra') {
      desfazerAnisotropia()
      desfazerAnisotropia = () => {}
      descomprimir()
      descomprimir = () => {}
      desfazerManobra?.()
      desfazerManobra = p.fracao > 0 ? aplicarManobra(cena.volume, cena.rotulos, cena.ids, p.movimentos, p.fracao) : null
      return
    }
    if (p.tipo === 'mirar') {
      // O centro da estrutura (ou só do tendão dela) e o ponto da pele logo por fora.
      const r = cena.ids.indexOf(p.alvo) + 1
      const v = cena.volume
      const [nx, ny] = v.dims
      // O recorte vem em mm do atlas: x e y trocam de sinal no motor (paraMotor), z é o mesmo.
      const rc = p.recorte
      const dentro = (i: number) => {
        if (!rc) return true
        const x = -(v.origin[0] + (i % nx) * v.spacing[0]), y = -(v.origin[1] + (Math.floor(i / nx) % ny) * v.spacing[1])
        const z = v.origin[2] + Math.floor(i / (nx * ny)) * v.spacing[2]
        return (!rc.x || (x >= rc.x[0] && x <= rc.x[1])) && (!rc.y || (y >= rc.y[0] && y <= rc.y[1])) && (!rc.z || (z >= rc.z[0] && z <= rc.z[1]))
      }
      let sx = 0, sy = 0, sz = 0, n = 0
      // Só o tendão, se houver; sem tendão no recorte (ventre largo até o osso), a estrutura inteira.
      for (const soTendao of p.soTendao ? [true, false] : [false]) {
        for (let i = 0; i < v.data.length; i++) {
          if (cena.rotulos[i] !== r || (soTendao && v.data[i] !== TECIDO.tendao && v.data[i] !== TECIDO.tendinose) || !dentro(i)) continue
          sx += i % nx; sy += Math.floor(i / nx) % ny; sz += Math.floor(i / (nx * ny)); n++
        }
        if (n) break
      }
      if (!r || !n) {
        enviar({ tipo: 'mirado', alvo: p.alvo, phiDeg: null, zMm: null, alvoMm: null })
        return
      }
      const ponto: Vec3 = [v.origin[0] + (sx / n) * v.spacing[0], v.origin[1] + (sy / n) * v.spacing[1], v.origin[2] + (sz / n) * v.spacing[2]]
      // Lado de chegada fixo (abdome: pela frente), na altura do alvo; senão o caminho mais curto ou o raio do eixo.
      const { phiDeg, zMm } = p.phiDeg !== undefined ? { phiDeg: p.phiDeg, zMm: p.zPeleMm ?? ponto[2] } : p.deFrente ? pontoDeFrente(pele, ponto) : p.caminhoMaisCurto ? pontoDePeleMaisPerto(pele, ponto) : pele.locate(ponto)
      const naPele = pele.at(phiDeg, zMm).position
      const alvoMm = Math.hypot(ponto[0] - naPele[0], ponto[1] - naPele[1], ponto[2] - naPele[2])
      enviar({ tipo: 'mirado', alvo: p.alvo, phiDeg, zMm, alvoMm })
    }
  } catch (erro) {
    enviar({ tipo: 'erro', mensagem: erro instanceof Error ? erro.message : String(erro) })
  }
}
