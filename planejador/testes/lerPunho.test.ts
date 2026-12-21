import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lerPunho } from '../../src/planejador/v2/fraturas/lerPunho'
import type { RxPropria } from '../../src/planejador/v2/arquivo'

const { ler, analisar, estimar, comparar } = vi.hoisted(() => ({
  ler: vi.fn<(arquivo: File) => Promise<RxPropria>>(), analisar: vi.fn(), estimar: vi.fn(), comparar: vi.fn(),
}))
vi.mock('../../src/planejador/v2/arquivo', () => ({ lerRadiografia: ler }))
vi.mock('../../src/planejador/v2/fraturas/detectarVistasPunho', () => ({
  analisarVistasPunho: analisar, estimarFrontalPunho: estimar, compararVistasPunho: comparar,
}))
// Cabeçalho DICOM sintético em VR explícito little-endian. O leitor real
// consulta a tag (0018,5101) nas duas chamadas simultâneas.
function dicom(posicao: 'LL' | 'PA', nome: string) {
  return new File([
    new Uint8Array(128), 'DICM',
    new Uint8Array([2, 0, 0, 0]), 'UL', new Uint8Array([4, 0, 28, 0, 0, 0]),
    new Uint8Array([2, 0, 16, 0]), 'UI', new Uint8Array([20, 0]), '1.2.840.10008.1.2.1\0',
    new Uint8Array([24, 0, 1, 81]), 'CS', new Uint8Array([2, 0]), posicao,
    new Uint8Array([32, 0, 13, 0]), 'UI', new Uint8Array([4, 0]), '1.2\0',
  ], nome, { type: 'application/dicom' })
}

const arquivo = (nome: string) => new File(['x'], nome)
const a: RxPropria = { nome: 'um', w: 800, h: 1200, incidencia: 'nao-sei', url: 'blob:um', mmPorPx: 0.7 }
const b: RxPropria = { nome: 'dois', w: 700, h: 900, incidencia: 'nao-sei', url: 'blob:dois', mmPorPx: 0.4 }
const desenhar = vi.fn()
const gravar = vi.fn()
const revogar = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  analisar.mockReturnValue(null)
  estimar.mockReturnValue(null)
  comparar.mockReturnValue(null)
  gravar.mockImplementation((ok: (b: Blob) => void) => ok(new Blob(['png'])))
  vi.stubGlobal('Image', class {
    onload?: () => void
    set src(_valor: string) { this.onload?.() }
    removeAttribute() {}
  })
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = { width: 0, height: 0, toBlob: gravar, getContext: (): object => ({
        canvas, drawImage: desenhar,
        getImageData: () => ({ data: new Uint8ClampedArray(canvas.width * canvas.height * 4) }),
      }) }
      return canvas
    },
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:par')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revogar)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Abertura de punho frontal e perfil no aparelho', () => {
  it('preserva a imagem única e a escala quando a análise se abstém', async () => {
    ler.mockResolvedValueOnce(a)
    expect(await lerPunho(arquivo('punho.jpg'))).toBe(a)
    expect(analisar).toHaveBeenCalledWith(expect.any(Uint8Array), 341, 512)
    expect(revogar).not.toHaveBeenCalled()
  })

  it('respeita perfil único declarado, mesmo numa imagem larga', async () => {
    const rx: RxPropria = { ...a, incidencia: 'perfil', w: 2300 }
    ler.mockResolvedValueOnce(rx)
    expect(await lerPunho(arquivo('perfil.png'))).toBe(rx)
    expect(analisar).not.toHaveBeenCalled()
  })

  it('preserva os pixels e a ordem invertida da imagem já lado a lado', async () => {
    ler.mockResolvedValueOnce({ ...a, w: 1900 })
    analisar.mockReturnValue({ eixo: 'x', corte: 0.42, frontalPrimeira: false })
    const rx = await lerPunho(arquivo('punho.webp'))
    expect(rx).toMatchObject({ url: a.url, w: 1900, h: 1200, incidencia: 'ap-perfil',
      par: { origem: 'imagem', corte: 798, perfilEsquerda: true } })
    expect(rx.mmPorPx).toBeUndefined()
    expect(gravar).not.toHaveBeenCalled()
    expect(revogar).not.toHaveBeenCalled()
  })

  it('reposiciona a vista de cima à esquerda sem girar, esticar ou perder linhas', async () => {
    ler.mockResolvedValueOnce(a)
    analisar.mockReturnValue({ eixo: 'y', corte: 0.45, frontalPrimeira: true })
    const rx = await lerPunho(arquivo('punho.png'))
    expect(rx).toMatchObject({ url: 'blob:par', w: 1600, h: 660, incidencia: 'ap-perfil',
      par: { origem: 'imagem', corte: 800, perfilEsquerda: false } })
    expect(desenhar.mock.calls.slice(-2).map(c => c.slice(1))).toEqual([
      [0, 0, 800, 540, 0, 60, 800, 540], [0, 540, 800, 660, 800, 0, 800, 660],
    ])
    expect(revogar.mock.calls).toEqual([[a.url]])
  })

  it('mantém a correção manual se o reconhecimento falha num par declarado', async () => {
    ler.mockResolvedValueOnce({ ...a, incidencia: 'ap-perfil' })
    analisar.mockImplementation(() => { throw new Error() })
    const rx = await lerPunho(arquivo('duas.jpg'))
    expect(rx.par).toEqual({ origem: 'imagem', corte: 400, perfilEsquerda: null })
    expect(rx.mmPorPx).toBeUndefined()
    expect(revogar).not.toHaveBeenCalled()
  })

  it.each([
    ['punho_LAT.png', 'punho-PA.png', true],
    ['ap01.jpg', 'perfil.jpeg', false],
    ['perfil-1.jpg', 'perfil-2.jpg', null],
    ['parte.png', 'lateralidade.jpg', null],
  ])('monta %s e %s em ordem sem herdar escala individual', async (nome1, nome2, perfilEsquerda) => {
    ler.mockResolvedValueOnce(a).mockResolvedValueOnce(b)
    const rx = await lerPunho(arquivo(nome1), arquivo(nome2))
    expect(rx).toMatchObject({ w: 1500, h: 1200, incidencia: 'ap-perfil', url: 'blob:par',
      par: { corte: 800, perfilEsquerda, origem: 'arquivos' } })
    expect(rx.mmPorPx).toBeUndefined()
    expect(revogar.mock.calls).toEqual([[b.url], [a.url]])
  })

  it.each([true, false])('dá precedência à posição do DICOM sobre o nome, perfil à esquerda = %s', async (perfilEsquerda) => {
    ler.mockResolvedValueOnce(a).mockResolvedValueOnce(b)
    const lado = dicom('LL', 'pa.dcm'), frente = dicom('PA', 'perfil.dcm')
    const rx = await (perfilEsquerda ? lerPunho(lado, frente) : lerPunho(frente, lado))
    expect(rx.par?.perfilEsquerda).toBe(perfilEsquerda)
    expect(estimar).not.toHaveBeenCalled()
  })

  it('consulta a comparação de pixels se não houver rótulos e limita a área da composição', async () => {
    ler.mockResolvedValueOnce({ ...a, w: 4100, h: 5200 }).mockResolvedValueOnce({ ...b, w: 4100, h: 5200 })
    estimar.mockReturnValueOnce(0.05).mockReturnValueOnce(0.95)
    comparar.mockReturnValue(false)
    const rx = await lerPunho(arquivo('01.jpg'), arquivo('02.png'))
    expect(comparar).toHaveBeenCalledWith(0.05, 0.95)
    expect(rx.par?.perfilEsquerda).toBe(true)
    expect(rx.par?.corte).toBe(rx.w / 2)
    expect(rx.w).toBeLessThanOrEqual(6144)
    expect(rx.w * rx.h).toBeLessThanOrEqual(12_010_000)
    expect(rx.w / rx.h).toBeCloseTo(8200 / 5200, 2)
  })

  it('avisa que a segunda falhou sem abrir uma radiografia no lugar das duas', async () => {
    ler.mockResolvedValueOnce(a).mockRejectedValueOnce(new Error('Arquivo corrompido.'))
    await expect(lerPunho(arquivo('1.jpg'), arquivo('2.dcm'))).rejects.toThrow('segunda radiografia. Arquivo corrompido.')
    expect(revogar.mock.calls).toEqual([[a.url]])
  })

  it('libera as duas URLs se o navegador não conseguir gravar o quadro', async () => {
    ler.mockResolvedValueOnce(a).mockResolvedValueOnce(b)
    gravar.mockImplementationOnce((ok: (b: null) => void) => ok(null))
    await expect(lerPunho(arquivo('1.jpg'), arquivo('2.jpg'))).rejects.toThrow('montar as duas vistas')
    expect(revogar.mock.calls).toEqual([[b.url], [a.url]])
  })

  it('devolve o controle e descarta uma URL recebida após o tempo limite', async () => {
    vi.useFakeTimers()
    let tardia!: (rx: RxPropria) => void
    ler.mockResolvedValueOnce(a).mockReturnValueOnce(new Promise(ok => { tardia = ok }))
    const fim = expect(lerPunho(arquivo('1.jpg'), arquivo('2.jpg'))).rejects.toThrow('segunda radiografia')
    await vi.advanceTimersByTimeAsync(15_001)
    await fim
    tardia(b)
    await Promise.resolve()
    expect(revogar.mock.calls).toEqual([[a.url], [b.url]])
  })
})
