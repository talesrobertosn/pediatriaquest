import type { Movimento } from './manobra'
import type { Vec3 } from '../motor/math'
import type { SurfaceMap } from '../motor/surface'
import type { ImageView } from '../motor/simulate'
import type { Pose, Vista } from '../regioes/tipos'
import type { PontoDeRotulo } from './rotulos'
import type { CaixaCena, MalhaCena, OpcoesCena } from './voxelizar'

/** As opções da montagem que atravessam a fronteira do trabalhador (sem a função de progresso). */
export type OpcoesMontagem = Omit<OpcoesCena, 'aoProgresso'>

/** Os botões do aparelho que a pessoa mexe. */
export interface Ajustes {
  frequenciaMHz: number
  profundidadeMm: number
  ganhoDb: number
  focoMm: number
  faixaDinamicaDb: number
  /** 0 a 3, como o SRI ou XRES do aparelho. */
  reducaoSpeckle: number
  /** 0 a 3: média entre quadros. */
  persistencia: number
  /** Doppler colorido ligado (Etapa G4). */
  doppler?: boolean
}

export const AJUSTES_PADRAO: Ajustes = {
  frequenciaMHz: 10,
  profundidadeMm: 35,
  ganhoDb: 0,
  focoMm: 15,
  faixaDinamicaDb: 60,
  reducaoSpeckle: 2,
  persistencia: 1,
}

export interface Quadro {
  origin: Vec3
  beam: Vec3
  lateral: Vec3
  elevation: Vec3
}

export type Pedido =
  | { tipo: 'montar'; versao: string; malhas: MalhaCena[]; caixa: CaixaCena; opcoes: OpcoesMontagem; /** A pressão também afunda a face no motor (abdome). */ pressaoNoMotor?: boolean; /** Linear (membros, pescoço) ou convexo (abdome). */ sonda?: 'linear' | 'curvilinear'; /** Cena feita por código (regioes/modelos.ts) pintada no lugar das malhas: 'obstetricia:20', 'quadril-bebe:I'. */ modelo?: string }
  | { tipo: 'quadro'; numero: number; pose: Pose; ajustes: Ajustes; largura: number; altura: number; /** Pinta também o corte anatômico do mesmo plano. */ anatomia: boolean; /** Ilustração (padrão) ou só o contorno. */ estilo?: 'ilustracao' | 'contorno'; /** Pressão do transdutor, 0 (encostado) a 1 (firme): colapsa as veias sob a face. */ pressao: number; /** O que pintar no corte (bits de GRUPOS_DO_CORTE); sem ele, tudo. */ pintar?: number }
  | { tipo: 'apontar'; numero: number; x: number; y: number }
  /** Quiz: as estruturas do último quadro, numa grade sobre a imagem. */
  | { tipo: 'listar' }
  /** Agulha (Etapa D): a estrutura num ponto do corpo e, se pedida, a distância até as estruturas de `perto`. */
  | { tipo: 'sondar'; numero: number; ponto: Vec3; perto?: string[]; raioMm?: number }
  /** Agulha: o ponto da estrutura pedida, no plano do quadro, mais perto do meio da imagem (a e d em mm). */
  | { tipo: 'achar'; numero: number; quadro: Quadro; ids: string[]; larguraMm: number; profundidadeMm: number }
  /** Manobra dinâmica (Etapa G6): desloca as estruturas de uma fração (0 desfaz). */
  | { tipo: 'manobra'; movimentos: Movimento[]; fracao: number }
  | { tipo: 'mirar'; alvo: string; soTendao: boolean; caminhoMaisCurto?: boolean; deFrente?: boolean; recorte?: Vista['recorte']; phiDeg?: number; zPeleMm?: number }

export type Resposta =
  | { tipo: 'progresso'; fracao: number; etapa: string }
  | { tipo: 'pronto'; superficie: SurfaceMap; ids: string[]; /** Os grupos de pintar que existem no volume (bits de GRUPOS_DO_CORTE). */ grupos: number; doCache: boolean; ms: number }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'quadro'; numero: number; largura: number; altura: number; rgba: ArrayBuffer; view: ImageView; quadro: Quadro; contato: number; /** Fração do tendão e do ligamento do plano escurecida pela anisotropia (0 a 1). */ anisotropia: number; ms: number; /** O corte anatômico (RGBA, transparente fora do campo), se pedido. */ anatomia: ArrayBuffer | null; msAnatomia: number; /** Onde escrever os nomes no corte anatômico (junto com ele). */ rotulos: PontoDeRotulo[] | null }
  | { tipo: 'apontado'; numero: number; rotulo: number; classe: number }
  | { tipo: 'listado'; estruturas: EstruturaNoCorte[] }
  | { tipo: 'sondado'; numero: number; rotulo: number; classe: number; /** Até as estruturas de `perto`; Infinity se longe. */ distanciaMm?: number }
  | { tipo: 'achado'; numero: number; a: number | null; d: number | null }
  | { tipo: 'mirado'; alvo: string; phiDeg: number; zMm: number; /** Distância da pele ao alvo, mm (para o foco). */ alvoMm: number }
  | { tipo: 'mirado'; alvo: string; phiDeg: null; zMm: null; alvoMm: null }

/** Uma estrutura do corte para o quiz: quanto da imagem ela ocupa e o centro dela (fração da largura e da altura). */
export interface EstruturaNoCorte {
  rotulo: number
  classe: number
  /** Fração das células da grade. */
  area: number
  x: number
  y: number
}
