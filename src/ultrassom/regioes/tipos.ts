import type { Camada, Estrutura } from '../../atlas3d/tipos'
import type { BolsaDeLiquido, CaixaCena, Papel } from '../cena/voxelizar'
import type { Vec3 } from '../motor/math'
import type { Giro } from './giro'
import type { ValorNormal } from './normais'
import type { LinhasDeGraf } from './quadril-bebe/modelo'
import type { Procedimento } from '../ui/agulha'
import type { Movimento } from '../cena/manobra'

/**
 * O molde de uma região do ultrassom (Etapa 2, 04/12/2026). Cada região mora em src/ultrassom/regioes/<regiao>/,
 * sempre com os mesmos arquivos:
 * - caixa.ts: a caixa do atlas que vira volume, a versão do volume guardado, as camadas e as peças de referência;
 * - papel.ts: como cada estrutura do catálogo entra na cena (osso, músculo, nervo, vaso...);
 * - tendoes.ts: que parte de cada músculo é tendão no ultrassom;
 * - cortes.ts: os cortes clássicos (onde apontar e como girar o transdutor);
 * - nervos.ts: os nervos que a região precisa ter, em grupos, para o teste e para as próximas etapas;
 * - FONTES.md: de onde vem cada coisa (malhas, licenças) e as referências dos números, quando houver;
 * - index.ts: junta tudo num objeto `Regiao`.
 */

/** Como o transdutor fica na pele, nos termos do Insonate (ver motor/probe.ts). */
export interface Pose {
  phiDeg: number
  zMm: number
  rotationDeg: number
  tiltDeg: number
  rockDeg: number
}

/** Um corte clássico: onde apontar e como girar o transdutor. */
export interface Vista {
  id: string
  nome: string
  /** Uma linha do que procurar no corte. */
  procure: string
  /** Estrutura-alvo (id do atlas) e, se for o caso, só a parte dela que é tendão. */
  alvo: string
  soTendao?: boolean
  /** 0 = longitudinal ao corpo (marcador para a cabeça), 90 = transversal (marcador para a direita do paciente). */
  rotacaoDeg: number
  inclinacaoDeg?: number
  profundidadeMm: number
  /**
   * O aparelho já ajustado para o corte, como um preset de ombro: frequência (mais alta no que é raso) e ganho.
   * O foco vai sozinho para a profundidade do alvo.
   */
  frequenciaMHz: number
  ganhoDb?: number
  /** Procura a pele de onde o feixe chega ao alvo pelo caminho mais curto (nervos no braço e na axila). */
  caminhoMaisCurto?: boolean
  /** Pela pele da frente, bem em cima do alvo (obstetrícia: a barriga examinada de frente). */
  deFrente?: boolean
  /**
   * Só a parte do alvo dentro deste recorte (mm do atlas): o mediano no túnel do carpo, não no antebraço inteiro.
   */
  recorte?: { x?: [number, number]; y?: [number, number]; z?: [number, number] }
  /**
   * De que lado da pele chegar (graus em volta do corpo, 0 = de frente, +90 = lado direito do paciente): a aorta é
   * vista pela frente, embora a pele mais perto dela seja a das costas, atrás da coluna.
   */
  phiDeg?: number
  /** Com phiDeg: a altura na pele (mm do atlas), quando ela não é a do alvo (a próstata, vista de cima do púbis). */
  zPeleMm?: number
  /** Trilho com explicação: o transdutor anda pela elevação a partir do corte e o texto muda em cada parada. */
  trilho?: Trilho
}

/**
 * Um trilho (04/12/2026): um controle desliza o transdutor de `deMm` a `ateMm` ao longo da elevação (+ = distal no
 * membro, caudal no tronco), a partir da posição do corte. Os textos são nossos e as paradas foram conferidas no
 * atlas com a prévia (DESLOCAR=... node scripts/ultrassom/previa.mjs). Sem números sem fonte.
 */
export interface Trilho {
  deMm: number
  ateMm: number
  /** Os nomes das pontas do controle ("Antebraço", "Palma"). */
  de: string
  ate: string
  paradas: { mm: number; texto: string }[]
}

/** Uma manobra dinâmica (Etapa G6, 03/12/2026): o corte onde ela se faz, o que se mexe e o que ver. */
export interface Manobra {
  id: string
  nome: string
  vista: string
  /** O que fazer com o paciente (o controle faz o movimento). */
  texto: string
  /** As pontas do controle ("Braço ao lado", "Abduzido"). */
  de: string
  ate: string
  /** O que se vê no fim do movimento. */
  fim: string
  movimentos: Movimento[]
}

/** Até quantos mm do osso de referência o músculo já é tendão no ultrassom. */
export interface RegraTendao {
  ateMm: number
  /** Só vira tendão acima desta altura (mm abaixo do topo do osso de referência). */
  abaixoDoTopoMm?: number
}

/** Uma bolsa desenhada na interface entre dois grupos de estruturas (ver voxelizar.ts). */
export interface BolsaDeInterface {
  id: string
  omitir: string[]
  de: string[]
  para: string[]
}

/** Um grupo de nervos da região (para o teste, a lista de revisão e as próximas etapas). */
export interface GrupoDeNervos {
  nome: string
  ids: string[]
}

/** Um órgão do atlas no volume: o tecido do motor do Insonate que o enche e, se tiver, a casca. */
export interface OrgaoNaCena {
  tecido: number
  casca?: number
  /** Quem fica por cima quando dois órgãos se sobrepõem (a vesícula sobre o fígado): o maior. */
  prioridade?: number
  /** Tubo aberto (a traqueia): a luz é cheia fatia a fatia com o tecido (voxelizar.ts). */
  tubo?: boolean
  /** A parede refeita como só a camada de fora, com esta espessura em mm (a bexiga; voxelizar.ts). */
  paredeMm?: number
}

export type GrupoDeRegioes = 'Membro superior' | 'Membro inferior' | 'Tronco e pescoço' | 'Obstetrícia'

export interface Regiao {
  id: string
  /** O pé: as malhas giram antes do volume e do 3D, para a pele do simulador alcançar a sola (ver giro.ts). */
  giro?: Giro
  /** Nome na tela, com o lado: "Ombro direito". */
  nome: string
  /** O nome com artigo, para as frases ("o punho", "o abdome"). */
  artigo?: string
  /** Para o menu de regiões. */
  grupo: GrupoDeRegioes
  /** Uma linha para o menu: o que dá para ver ali. */
  resumo: string
  /** De onde a câmera olha (direção em coordenadas do atlas: x para a esquerda do paciente, y para trás, z para cima). */
  camera: Vec3
  /** O centro do enquadramento, mm do atlas (padrão: o centro da caixa). */
  centro?: Vec3
  /** Distância da câmera ao centro, mm. */
  distanciaCamera?: number
  /** Tendão pela espessura (voxelizar.ts): raio do ventre, mm. Sem valor, só a regra do osso de referência. */
  tendaoRaioMm?: number
  /** Tecido do vão entre as malhas (abdome: gordura profunda) e espessuras da pele e do subcutâneo, mm. */
  tecidoDoVao?: number
  subcutaneoMm?: number
  /** O transdutor: linear (membros, pescoço; o padrão) ou convexo (abdome). */
  sonda?: 'linear' | 'curvilinear'
  /** A pressão do transdutor também vai para o motor (afunda a face e afasta o gás das alças): abdome. */
  pressaoNoMotor?: boolean
  caixa: CaixaCena
  /** Versão do volume guardado no aparelho: muda quando a montagem muda. */
  versao: string
  camadas: Camada[]
  /** O osso de onde se mede o tendão e a peça para onde a cartilagem olha (voxelizar.ts). */
  osso?: string
  articulacao?: string
  bolsa?: BolsaDeInterface
  papel: (e: Estrutura) => Papel | null
  /** Órgãos por id do atlas (papel 'orgao'). */
  orgaos?: Record<string, OrgaoNaCena>
  tendoes: Record<string, RegraTendao>
  vistas: Vista[]
  nervos: GrupoDeNervos[]
  /** Corte aberto na chegada. */
  vistaInicial: string
  /**
   * Obstetrícia (Etapa 5): a cena não vem do atlas, é o modelo feito por código para esta semana de gestação
   * (regioes/obstetricia/modelo.ts). Sem download de camadas; os nomes e os valores do cartão vêm da própria região.
   */
  obstetricia?: { semanas: number }
  /**
   * Cena feita por código, no lugar das malhas do atlas (regioes/modelos.ts): 'obstetricia:20', 'quadril-bebe:I'.
   */
  modelo?: string
  /**
   * Versões da mesma região escolhidas num seletor (a semana da gestação, o tipo de Graf, com ou sem líquido): cada
   * opção vira o terceiro pedaço da rota (#/ultrassom/<id>/<valor>).
   */
  variantes?: { rotulo: string; atual: string; opcoes: { valor: string; nome: string }[] }
  /** e-FAST com líquido: as coleções de líquido livre pintadas depois das malhas (cena/voxelizar.ts). */
  liquidoLivre?: BolsaDeLiquido[]
  /** Procedimentos guiados por agulha (Etapa D): infiltração, bloqueio, aspiração. */
  procedimentos?: Procedimento[]
  /** Manobras dinâmicas (Etapa G6): o controle desloca as estruturas que se mexem e o texto explica o que ver. */
  manobras?: Manobra[]
  /** Quadril do bebê: as linhas de Graf do plano padrão (mm do motor), para desenhar sobre a imagem. */
  graf?: LinhasDeGraf
  /** Nomes das estruturas que não estão no catálogo do atlas (id → nome). */
  nomes?: Record<string, string>
  /** Valores do cartão próprios da região (id → valor), antes dos de normais.ts. */
  valores?: Record<string, ValorNormal>
}
