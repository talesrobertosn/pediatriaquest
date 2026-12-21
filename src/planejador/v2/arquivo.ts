import { incidenciaDoArquivo, type Incidencia } from './catalogo/entrega'
/**
 * Radiografia própria nos módulos da v2: lida e processada só no aparelho (nada sai do navegador).
 * DICOM vira PNG local; PNG, JPEG e WEBP abrem direto. Só leitura: nenhum cálculo aqui.
 */
import type { Vec } from '../nucleo/geometria'

export interface RxPropria { url: string; w: number; h: number; nome: string; mmPorPx?: number; dicomCalibradoNoPaciente?: boolean; incidencia?: Incidencia }

export const AVISO_ANONIMIZAR = 'A imagem fica só neste aparelho. Use radiografia sem nome nem dados do paciente.'

const CHAVE_ABERTA = 'oq-v2-radiografia-propria-aberta'
/** Marca que há radiografia própria aberta nesta aba (a imagem em si nunca é guardada). */
const marcarAberta = () => { try { sessionStorage.setItem(CHAVE_ABERTA, '1') } catch { /* sem sessão */ } }
/** Na primeira tela depois de RECARREGAR a página com uma radiografia própria aberta: o aviso; senão, nada. */
let recargaVista = false
export function avisoRecarga(): string | null {
  if (recargaVista) return null
  recargaVista = true // só a primeira tela depois do carregamento da página decide
  try {
    if (sessionStorage.getItem(CHAVE_ABERTA) !== '1') return null
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (nav?.type !== 'reload') return null
    sessionStorage.removeItem(CHAVE_ABERTA)
    return 'A página foi recarregada e a sua radiografia não fica guardada (nada sai do aparelho). Abra o arquivo de novo e marque outra vez.'
  } catch { return null }
}

export async function lerRadiografia(f: File): Promise<RxPropria> {
  const r = await lerRadiografiaBruta(f)
  marcarAberta()
  return r
}

async function lerRadiografiaBruta(f: File): Promise<RxPropria> {
  if (f.size > 200 * 1024 * 1024) throw new Error('Arquivo acima de 200 MB.')
  const cab = new Uint8Array(await f.slice(128, 132).arrayBuffer())
  const dicom = /\.(dcm|dicom|ima)$/i.test(f.name) || String.fromCharCode(...cab) === 'DICM' || f.type === 'application/dicom'
  if (dicom) {
    const [{ carregarDicom }, { calibrarPorDicom }] = await Promise.all([import('../ui/dicom'), import('../nucleo/calibracao')])
    const d = await carregarDicom(await f.arrayBuffer())
    const cal = calibrarPorDicom(d.metadados)
    const blob = await new Promise<Blob>((ok, erro) => d.canvas.toBlob((b) => (b ? ok(b) : erro(new Error('Não consegui converter o DICOM.'))), 'image/png'))
    return { url: URL.createObjectURL(blob), w: d.canvas.width, h: d.canvas.height, nome: f.name, incidencia: incidenciaDoArquivo(f), dicomCalibradoNoPaciente: cal.metodo === 'dicom-calibrado-no-paciente', mmPorPx: cal.metodo !== 'nenhuma' ? cal.mmPorPx : undefined }
  }
  // alguns programas entregam o arquivo sem tipo: vale a extensão
  const tipo = f.type || ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[f.name.split('.').pop()?.toLowerCase() ?? ''] || ''
  if (!/^image\/(png|jpeg|webp)$/.test(tipo)) throw new Error('Formatos aceitos: DICOM, PNG, JPEG ou WEBP.')
  const bmp = await createImageBitmap(tipo === f.type ? f : f.slice(0, f.size, tipo)).catch(() => { throw new Error('Não consegui abrir esta imagem. O arquivo parece corrompido; tente exportar de novo como PNG ou JPEG.') })
  const r = { url: URL.createObjectURL(f), w: bmp.width, h: bmp.height, nome: f.name, incidencia: incidenciaDoArquivo(f) }
  bmp.close()
  return r
}

/** Leva os pontos de partida do caso de exemplo para a imagem nova, na mesma proporção (só um começo; o usuário arrasta). */
export function escalarPontos<T>(o: T, sx: number, sy: number): T {
  const ehVec = (v: unknown): v is Vec => !!v && typeof v === 'object' && Object.keys(v).length === 2 && typeof (v as Vec).x === 'number' && typeof (v as Vec).y === 'number'
  const ir = (v: unknown): unknown => {
    if (ehVec(v)) return { x: v.x * sx, y: v.y * sy }
    if (Array.isArray(v)) return v.map(ir)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ir(x)]))
    return v
  }
  return ir(o) as T
}
