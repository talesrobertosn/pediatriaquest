import { lerRadiografia, type RxPropria } from '../arquivo'
import { analisarVistasPunho, compararVistasPunho, estimarFrontalPunho } from './detectarVistasPunho'

export interface ParPunho {
  /** Coluna inicial da segunda vista, no quadro usado pelo visor e pelo motor. */
  corte: number
  perfilEsquerda: boolean | null
  origem: 'arquivos' | 'imagem'
}
export type RxPunho = RxPropria & { par?: ParPunho }

const liberar = (rx: RxPropria) => URL.revokeObjectURL(rx.url)

function comPrazo<T>(tarefa: Promise<T>, atrasado?: (v: T) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    let expirou = false
    const timer = setTimeout(() => {
      expirou = true
      reject(new Error('A leitura demorou demais. Tente uma imagem menor.'))
    }, 15_000)
    tarefa.then(v => {
      clearTimeout(timer)
      if (expirou) atrasado?.(v)
      else resolve(v)
    }, erro => { clearTimeout(timer); reject(erro) })
  })
}

async function abrir(rx: RxPropria) {
  const im = new Image()
  try {
    await comPrazo(new Promise<void>((resolve, reject) => {
      im.onload = () => resolve()
      im.onerror = () => reject(new Error('Não consegui ler os pixels desta vista.'))
      im.src = rx.url
    }))
    return im
  } catch (erro) {
    im.removeAttribute('src')
    throw erro
  } finally {
    im.onload = im.onerror = null
  }
}

function tela(w: number, h: number) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Não consegui preparar as duas vistas. Tente imagens menores.')
  return ctx
}

/** O detector vê somente uma miniatura. O ponto de corte volta às coordenadas originais. */
function amostrar<T>(im: HTMLImageElement, rx: RxPropria, analisar: (c: Uint8Array, w: number, h: number) => T): T {
  const k = Math.min(1, 512 / Math.max(rx.w, rx.h))
  const w = Math.max(1, Math.round(rx.w * k)), h = Math.max(1, Math.round(rx.h * k))
  const ctx = tela(w, h)
  try {
    ctx.drawImage(im, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)
    const cinza = new Uint8Array(w * h)
    for (let i = 0; i < cinza.length; i++) cinza[i] = (data[4*i] + 2 * data[4*i+1] + data[4*i+2]) / 4
    return analisar(cinza, w, h)
  } finally { ctx.canvas.width = 0 }
}

function frontal(rotulo: string): boolean | null {
  const termos = rotulo.toUpperCase().split(/[^A-Z]+/)
  const frente = termos.some(t => t === 'AP' || t === 'PA')
  const perfil = termos.some(t => ['PERFIL', 'LATERAL', 'LAT', 'LL', 'RL'].includes(t))
  return frente === perfil ? null : frente
}

/** Apenas a tag técnica View Position. Não expõe cabeçalhos nem nomes à tela. */
async function vista(f: File, rx: RxPropria) {
  if (rx.incidencia === 'ap' || rx.incidencia === 'perfil') return rx.incidencia === 'ap'
  try {
    if (f.type === 'application/dicom' || /\.(dcm|dicom|ima)$/i.test(f.name)
      || await f.slice(128, 132).text() === 'DICM') {
      const { parseDicom } = await import('dicom-parser')
      const dados = new Uint8Array(await f.slice(0, 1024 * 1024).arrayBuffer())
      const ds = parseDicom(dados, { untilTag: 'x0020000d' })
      const pos = frontal(ds.string('x00185101') ?? '')
      if (pos !== null) return pos
    }
  } catch { /* O cabeçalho é opcional. */ }
  return frontal(f.name)
}

function juntar(w1: number, h1: number, w2: number, h2: number) {
  const largura = w1 + w2, altura = Math.max(h1, h2)
  // Um único fator de redução para as duas imagens. Sem esticar uma para caber na outra.
  const k = Math.min(1, 6144 / Math.max(largura, altura), Math.sqrt(12_000_000 / (largura * altura)))
  const px = (n: number) => Math.max(1, Math.round(n * k))
  const corte = px(w1), w = corte + px(w2), h = px(altura)
  const ctx = tela(w, h)
  const desenhar = (im: HTMLImageElement, direita: boolean, y = 0) => {
    const a = direita ? h2 : h1, l = direita ? w2 : w1
    ctx.drawImage(im, 0, y, l, a, direita ? corte : 0, Math.floor((h - px(a)) / 2), px(l), px(a))
  }
  const salvar = async (primeiraFrontal: boolean | null, origem: ParPunho['origem']): Promise<RxPunho> => {
    const blob = await comPrazo(new Promise<Blob>((ok, erro) => ctx.canvas.toBlob(
      b => b ? ok(b) : erro(new Error('Não consegui montar as duas vistas. Tente imagens menores.')), 'image/png')))
    return { w, h, url: URL.createObjectURL(blob), nome: 'Punho.png', incidencia: 'ap-perfil',
      par: { corte, perfilEsquerda: primeiraFrontal === null ? null : !primeiraFrontal, origem } }
  }
  return { desenhar, salvar, liberar: () => { ctx.canvas.width = 0 } }
}

async function doisArquivos(f: File, segunda: File, a: RxPropria, b: RxPropria) {
  const quadro = juntar(a.w, a.h, b.w, b.h)
  try {
    const [va, vb] = await comPrazo(Promise.all([vista(f, a), vista(segunda, b)])).catch(() => [null, null])
    const incluir = async (rx: RxPropria, direita: boolean) => {
      const im = await abrir(rx)
      try {
        quadro.desenhar(im, direita)
        if (va !== null || vb !== null) return null
        try { return amostrar(im, rx, estimarFrontalPunho) } catch { return null }
      } finally { im.removeAttribute('src') }
    }
    const sa = await incluir(a, false), sb = await incluir(b, true)
    // Dois rótulos iguais não autorizam inferir uma vista complementar.
    const primeira = va === null && vb === null ? compararVistasPunho(sa, sb)
      : va === vb ? null : va ?? !vb
    return await quadro.salvar(primeira, 'arquivos')
  } finally { quadro.liberar() }
}

async function umaImagem(rx: RxPropria): Promise<RxPunho> {
  if (rx.incidencia && rx.incidencia !== 'nao-sei' && rx.incidencia !== 'ap-perfil') return rx
  const im = await abrir(rx)
  try {
    const par = amostrar(im, rx, analisarVistasPunho)
    if (!par) return rx
    if (par.eixo === 'x') {
      const corte = Math.round(rx.w * par.corte)
      if (!(corte > 0 && corte < rx.w)) return rx
      return { ...rx, incidencia: 'ap-perfil', mmPorPx: undefined,
        par: { corte, perfilEsquerda: par.frontalPrimeira === null ? null : !par.frontalPrimeira, origem: 'imagem' } }
    }
    const y = Math.round(rx.h * par.corte)
    if (!(y > 0 && y < rx.h)) return rx
    const quadro = juntar(rx.w, y, rx.w, rx.h - y)
    try {
      quadro.desenhar(im, false)
      quadro.desenhar(im, true, y)
      return await quadro.salvar(par.frontalPrimeira, 'imagem')
    } finally { quadro.liberar() }
  } finally { im.removeAttribute('src') }
}

/** Uma só URL segue para a tela. As originais e as que chegam após o prazo são descartadas. */
export async function lerPunho(f: File, segunda?: File): Promise<RxPunho> {
  const a = await comPrazo(lerRadiografia(f), liberar)
  if (segunda) {
    try {
      const b = await comPrazo(lerRadiografia(segunda), liberar).catch(erro => {
        throw new Error('Não consegui abrir a segunda radiografia. ' + (erro instanceof Error ? erro.message : 'Confira o arquivo.'))
      })
      try { return await doisArquivos(f, segunda, a, b) } finally { liberar(b) }
    } finally { liberar(a) }
  }
  const rx = await umaImagem(a).catch(() => a)
  if (rx.url !== a.url) liberar(a)
  if (!('par' in rx) && rx.incidencia === 'ap-perfil' && rx.w > 1) {
    return { ...rx, mmPorPx: undefined, par: { corte: Math.round(rx.w / 2), perfilEsquerda: null, origem: 'imagem' } }
  }
  return rx
}
