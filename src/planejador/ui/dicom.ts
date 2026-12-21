import * as dicomParser from 'dicom-parser'
import type { MetadadosDicom } from '../nucleo/calibracao'

/**
 * Leitor DICOM mínimo do PoC (Fase 1 completa usará worker + codecs WASM).
 * Suporta: Explicit/Implicit VR Little Endian sem compressão e JPEG baseline
 * (1.2.840.10008.1.2.4.50) via decodificador do navegador.
 *
 * Privacidade: só uma LISTA BRANCA de tags técnicas sai daqui. Nome, datas,
 * instituição etc. nunca são lidos para a interface nem para o plano.
 */

export interface DicomCarregado {
  canvas: HTMLCanvasElement
  metadados: MetadadosDicom
  tecnico: {
    modalidade?: string
    linhas: number
    colunas: number
    bits: number
    fotometrica: string
    sintaxe: string
    janela?: [number, number]
  }
  avisos: string[]
}

const SEM_COMPRESSAO = ['1.2.840.10008.1.2', '1.2.840.10008.1.2.1']
const JPEG_BASELINE = '1.2.840.10008.1.2.4.50'

function par(ds: dicomParser.DataSet, tag: string): [number, number] | undefined {
  const s = ds.string(tag)
  if (!s) return undefined
  const v = s.split('\\').map(Number)
  return v.length >= 2 && v.every((x) => x > 0) ? [v[0], v[1]] : undefined
}

export async function carregarDicom(buf: ArrayBuffer): Promise<DicomCarregado> {
  const bytes = new Uint8Array(buf)
  if (bytes.length > 200 * 1024 * 1024) throw new Error('DICOM acima de 200 MB')
  const ds = dicomParser.parseDicom(bytes, { untilTag: 'x7fe00010' })
  const sintaxe = ds.string('x00020010') ?? '1.2.840.10008.1.2'
  const linhas = ds.uint16('x00280010') ?? 0
  const colunas = ds.uint16('x00280011') ?? 0
  const bits = ds.uint16('x00280100') ?? 16
  const assinado = ds.uint16('x00280103') === 1
  const fotometrica = (ds.string('x00280004') ?? 'MONOCHROME2').trim()
  const amostras = ds.uint16('x00280002') ?? 1
  const slope = ds.floatString('x00281053') ?? 1
  const intercept = ds.floatString('x00281052') ?? 0
  const wc = ds.floatString('x00281050')
  const ww = ds.floatString('x00281051')
  const avisos: string[] = []
  if (!linhas || !colunas) throw new Error('DICOM sem dimensões de imagem')
  if (linhas * colunas > 9000 * 9000) throw new Error('Imagem grande demais para o PoC')

  const metadados: MetadadosDicom = {
    pixelSpacing: par(ds, 'x00280030'),
    imagerPixelSpacing: par(ds, 'x00181164'),
    magnificacaoEstimada: ds.floatString('x00181114'),
    tipoCalibracao: ds.string('x00280a02'),
  }

  const canvas = document.createElement('canvas')
  canvas.width = colunas
  canvas.height = linhas
  const ctx = canvas.getContext('2d')!
  const el = ds.elements.x7fe00010
  if (!el) throw new Error('DICOM sem pixels (7FE0,0010)')

  if (sintaxe === JPEG_BASELINE) {
    const frame = dicomParser.readEncapsulatedPixelDataFromFragments(ds, el, 0)
    const bmp = await createImageBitmap(new Blob([frame], { type: 'image/jpeg' }))
    ctx.drawImage(bmp, 0, 0)
    if (fotometrica === 'MONOCHROME1') inverter(ctx, colunas, linhas)
  } else if (SEM_COMPRESSAO.includes(sintaxe)) {
    if (amostras !== 1) throw new Error('PoC lê só imagens em tons de cinza')
    const n = linhas * colunas
    const off = el.dataOffset
    const valores = new Float32Array(n)
    const dv = new DataView(bytes.buffer, bytes.byteOffset)
    let min = Infinity, max = -Infinity
    for (let i = 0; i < n; i++) {
      let v: number
      if (bits === 8) v = bytes[off + i]
      else v = assinado ? dv.getInt16(off + 2 * i, true) : dv.getUint16(off + 2 * i, true)
      v = v * slope + intercept
      valores[i] = v
      if (v < min) min = v
      if (v > max) max = v
    }
    // janela: a do cabeçalho, senão percentis 0,5–99,5% (evita borda colimada)
    let lo: number, hi: number
    if (wc !== undefined && ww !== undefined && ww > 1) {
      lo = wc - ww / 2
      hi = wc + ww / 2
    } else {
      const amostra = Array.from(valores.filter((_, i) => i % 97 === 0)).sort((a, b) => a - b)
      lo = amostra[Math.floor(amostra.length * 0.005)]
      hi = amostra[Math.floor(amostra.length * 0.995)]
    }
    const img = ctx.createImageData(colunas, linhas)
    const inv = fotometrica === 'MONOCHROME1'
    for (let i = 0; i < n; i++) {
      let g = ((valores[i] - lo) / (hi - lo)) * 255
      g = g < 0 ? 0 : g > 255 ? 255 : g
      if (inv) g = 255 - g
      img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = g
      img.data[4 * i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    void min, max
  } else {
    throw new Error(`Compressão ${sintaxe} ainda não suportada no PoC (JPEG 2000/JPEG-LS entram na Fase 1 com codecs WASM). Exporte como JPEG/PNG em resolução cheia.`)
  }

  if (metadados.imagerPixelSpacing && !metadados.magnificacaoEstimada)
    avisos.push('O DICOM informa o tamanho do pixel no DETECTOR, sem fator de magnificação: o quadril sai ampliado ~15–25%. Calibre pela esfera ou objeto de tamanho conhecido.')
  if (!metadados.imagerPixelSpacing && !metadados.pixelSpacing) avisos.push('DICOM sem espaçamento de pixel.')
  avisos.push('Texto gravado na imagem (nome, data) não é removido automaticamente; cubra antes de compartilhar.')

  return {
    canvas,
    metadados,
    tecnico: { modalidade: ds.string('x00080060'), linhas, colunas, bits, fotometrica, sintaxe, janela: wc !== undefined && ww !== undefined ? [wc, ww] : undefined },
    avisos,
  }
}

function inverter(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = 255 - d.data[i]
    d.data[i + 1] = 255 - d.data[i + 1]
    d.data[i + 2] = 255 - d.data[i + 2]
  }
  ctx.putImageData(d, 0, 0)
}
