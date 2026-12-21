import type { Regiao } from './casos'

/**
 * A radiografia escolhida no Início ("Subir radiografia") passa para a ferramenta escolhida sem sair do
 * aparelho: fica só na memória da página até a tela de trabalho abrir e tomá-la (uma vez).
 */
export type Vista = 'ap' | 'perfil' | 'axial' | 'obliqua'
export const VISTAS: Record<Vista | 'ap-perfil' | 'ap-axial' | 'pa-obliqua' | 'nao-sei', Vista[]> = {
  ap: ['ap'], perfil: ['perfil'], axial: ['axial'], obliqua: ['obliqua'],
  'ap-perfil': ['ap', 'perfil'], 'ap-axial': ['ap', 'axial'], 'pa-obliqua': ['ap', 'obliqua'], 'nao-sei': [],
}
export type Incidencia = keyof typeof VISTAS
export const composta = (i: Incidencia) => VISTAS[i].length > 1
export const ROTULOS: Record<Incidencia, string> = {
  ap: 'AP/PA', perfil: 'Perfil', axial: 'Axial', obliqua: 'Oblíqua',
  'ap-perfil': 'AP + perfil', 'ap-axial': 'AP + axial', 'pa-obliqua': 'PA + oblíqua', 'nao-sei': 'Não sei',
}
export const opcoesIncidencia = (Object.keys(ROTULOS) as Incidencia[]).map((v) => ({ v, r: ROTULOS[v] }))
const incidencias = new WeakMap<File, Incidencia>()
export const incidenciaDoArquivo = (f: File): Incidencia => incidencias.get(f) ?? 'nao-sei'

// Preserva a ordem da seleção, sem presumir que o primeiro arquivo seja a frontal.
// A segunda vista só permanece em memória enquanto a primeira estiver em uso.
const paresPunho = new WeakMap<File, File>()
export const segundaDoPunho = (primeira: File): File | undefined => paresPunho.get(primeira)

export function registrarParPunho(primeira: File, segunda: File): File {
  if (primeira === segunda) throw new Error('Escolha dois arquivos diferentes do mesmo punho, um de frente e outro de perfil.')
  paresPunho.set(primeira, segunda)
  incidencias.set(primeira, 'ap-perfil')
  return primeira
}

export function prepararEnvioRx(arquivos: ArrayLike<File> | null, aceitarPar: boolean): File | undefined {
  if (!arquivos?.length) return
  if (arquivos.length > 2) throw new Error('Escolha uma radiografia ou, para o rádio distal, até dois arquivos do mesmo punho.')
  if (arquivos.length === 2) {
    if (!aceitarPar) throw new Error('Esta ferramenta abre um arquivo por vez. Para abrir duas vistas do punho, escolha Rádio distal.')
    return registrarParPunho(arquivos[0], arquivos[1])
  }
  const primeira = arquivos[0]
  if (paresPunho.delete(primeira)) incidencias.delete(primeira)
  return primeira
}

let pendente: File | null = null
export const entregarArquivo = (f: File, incidencia: Incidencia = 'nao-sei') => { incidencias.set(f, segundaDoPunho(f) ? 'ap-perfil' : incidencia); pendente = f }
export const tomarArquivo = (): File | null => { const f = pendente; pendente = null; return f }
export const temArquivoPendente = () => !!pendente

const CHAVE_REGIAO = 'oq-planejador-ultima-regiao'
export const lerUltimaRegiao = (): Regiao | null => { try { return localStorage.getItem(CHAVE_REGIAO) as Regiao | null } catch { return null } }
export const guardarUltimaRegiao = (r: Regiao) => { try { localStorage.setItem(CHAVE_REGIAO, r) } catch { /* sem armazenamento */ } }
