/**
 * Textos que explicam cada TAMANHO calculado de implante (pedido do Tales, 15/12/2026): o que o número é, como foi
 * calculado e quanto confiar. Um só lugar: as telas só dizem o id (`Medida.tamanho` ou `<ExplicaTamanho id=...>`).
 *
 * Cada texto descreve o que a função do núcleo FAZ (os números vêm das mesmas constantes do núcleo, para o texto não
 * se afastar do código). Regra do modelo sem fonte no código aparece como "regra do modelo, sem fonte". O
 * arredondamento ao tamanho comercial é o de `comprimentoComercial` (nucleo/comercial.ts).
 */
import { CATALOGO_TT, CATALOGO_CANULADO, CATALOGO_ESCAFOIDE } from '../../nucleo/autoImplante'
import { DIM_BANDA, DIM_CLAV, DIM_MC, DIM_TZ } from '../../nucleo/autoFraturas'
import { CATALOGO_COMERCIAL } from '../../nucleo/comercial'

export type IdTamanho =
  | 'tt-haste-comp' | 'tt-haste-diam' | 'tt-cefalico' | 'tt-cefalico-manual' | 'tt-bloqueio' | 'tt-placa-furos'
  | 'haste-conjunto' | 'haste-bloqueio' | 'haste-bloqueio-manual'
  | 'bicortical-tabela' | 'planalto-furos' | 'larguras-sao' | 'umero-cabeca' | 'umero-parafusos' | 'umero-diafise'
  | 'colo-comprimentos' | 'colo-comprimentos-manual'
  | 'rd-placa' | 'rd-distais' | 'rd-diafise'
  | 'tz-placa' | 'tz-parafusos' | 'tz-sindesmose' | 'tz-sindesmose-manual'
  | 'placa-molde' | 'escafoide-parafuso' | 'escafoide-fio' | 'catalogo-comprimento' | 'catalogo-parafuso' | 'catalogo-furos' | 'catalogo-diametro'
  | 'tt-estimativa' | 'tt-estimativa-manual' | 'tt-cortical' | 'tt-diafise'
  | 'clav-placa' | 'clav-parafusos'
  | 'banda-fios' | 'banda-furo'
  | 'mao-fios'
  | 'atj-inserto'
  | 'atq-cupula' | 'atq-haste' | 'atq-cabeca' | 'atq-cupula-haste'
  | 'osteo-cunha' | 'osteo-corte'

/** Como a escala da radiografia está agora: define o "quanto confiar" da frase. */
export interface CtxEscala {
  estado: 'medida' | 'exemplo' | 'diametros' | 'desconhecida'
  /** erro relativo da calibração (0,02 = 2%), quando o núcleo o calcula */
  incertezaRel?: number
}
export const ESCALA_DESCONHECIDA: CtxEscala = { estado: 'desconhecida' }

export function escalaTamanhoFratura(medido: boolean, parafuso: boolean, incertezaRel?: number): CtxEscala {
  if (medido) return { estado: 'medida', incertezaRel }
  return { estado: parafuso ? 'diametros' : 'exemplo' }
}

interface Texto {
  /** o que o número é */
  oQue: string
  /** como foi calculado (o que foi medido, o arredondamento, a ampliação) */
  como: string
  /** o valor depende da escala da radiografia? (falso: vem do molde ou de uma escolha, sem ± em mm) */
  escala: boolean
}

const AMPL = 'com a ampliação descontada'
const C = CATALOGO_TT, K = CATALOGO_CANULADO
const L = CATALOGO_COMERCIAL
const lista = (f: readonly number[]) => `${f[0]} a ${f[f.length - 1]} mm`
const v = (n: number) => String(n).replace('.', ',')

export const EXPLICACOES: Record<IdTamanho, Texto> = {
  'tt-haste-comp': { escala: false,
    oQue: 'Comprimento da haste curta.',
    como: 'Vem do molde (ou do caso), não é medido: regra do modelo, sem fonte.' },
  'tt-haste-diam': { escala: false,
    oQue: 'Diâmetro da haste do molde.',
    como: `A fonte usa em geral ${C.hasteDiamMm} mm e fresar ${v(C.fresaAMaisMm)} mm acima (Campbell 15, p. 2671); compare com o istmo.` },
  'tt-cefalico': { escala: true,
    oQue: `Cortical lateral até a ponta, a ${C.pontaApiceMm} mm do ápice (TAD ≈ ${2 * C.pontaApiceMm} mm).`,
    como: `Medido na AP, ${AMPL}, ao comercial de ${C.passoMm} em ${C.passoMm} mm; −${C.compressaoMm} se esperado encurtamento (Campbell 15, p. 2668).` },
  'tt-cefalico-manual': { escala: true,
    oQue: 'Cortical lateral até a ponta marcada.',
    como: `Medido, ${AMPL}, menos a folga, para baixo ao comercial de ${C.passoMm} em ${C.passoMm} mm (regra do modelo, sem fonte).` },
  'tt-bloqueio': { escala: true,
    oQue: 'Largura da diáfise no furo + 2 mm (Ø 5).',
    como: `Medida ${AMPL}, para cima ao comercial; teto de 2 mm do AO (a conferir). Sem a largura medida, diáfise típica do molde.` },
  'tt-placa-furos': { escala: false,
    oQue: 'Furos da placa lateral da DHS.',
    como: `A fonte descreve 2 a 4 (Campbell 15, p. 2668); ${C.furosPlaca} é escolha do modelo, sem fonte.` },

  'haste-conjunto': { escala: true,
    oQue: 'A sugestão inicial compara o comprimento de referência e o diâmetro do istmo com o catálogo do osso.',
    como: `Confira a ampliação e a técnica do fabricante. A escolha no catálogo é regra do modelo, sem fonte.` },
  'haste-bloqueio': { escala: true,
    oQue: 'Largura da diáfise no furo + 2 mm (Ø 5).',
    como: `Medida ${AMPL}, para cima ao comercial de 2 em 2 mm; teto de 2 mm do AO (a conferir).` },
  'haste-bloqueio-manual': { escala: true,
    oQue: 'De ponta a ponta do molde desenhado.',
    como: `Medido ${AMPL}, ao comercial mais próximo (${lista([L.usual[0], L.usual[L.usual.length - 1]])}, regra do modelo, sem fonte).` },

  'bicortical-tabela': { escala: true,
    oQue: 'Estimativa bicortical na segunda imagem calibrada.',
    como: 'Largura marcada mais 2 mm, arredondada para cima na lista da linha escolhida. Acréscimo e arredondamento são regra do modelo, sem fonte.' },
  'planalto-furos': { escala: true,
    oQue: 'Comprimentos comerciais estimados por furo na projeção AP.',
    como: 'Da face da placa à cortical oposta, com a margem do molde e arredondamento para baixo. Tabela genérica, regra do modelo, sem fonte. Confira o catálogo e a trajetória.' },
  'larguras-sao': { escala: true,
    oQue: 'Comprimentos estimados para os níveis marcados no lado são.',
    como: 'A largura entre as corticais recebe mais 2 mm e é arredondada para cima na tabela genérica. Regra do modelo, sem fonte.' },
  'umero-cabeca': { escala: true,
    oQue: 'Da placa ao subcondral − 4 mm.',
    como: `Medido ${AMPL}, para baixo ao comercial de 2 em 2 mm (Rockwood 10).` },
  'umero-diafise': { escala: true,
    oQue: 'De cortical a cortical + 2 mm.',
    como: `Medido ${AMPL}, para cima ao comercial de 2 em 2 mm (regra do modelo, sem fonte).` },
  'umero-parafusos': { escala: true,
    oQue: 'Cabeça: até o subcondral − 4 mm. Calcar: do molde. Diáfise: cortical a cortical + 2 mm.',
    como: `Medido ${AMPL}, ao comercial (Rockwood 10 no − 4; o resto sem fonte).` },

  'colo-comprimentos': { escala: true,
    oQue: `Fio-guia a ${K.guiaSubcondralMm} mm do contorno da cabeça, menos ${K.descontoMm} mm.`,
    como: `Medido ${AMPL}, para baixo de ${K.passoMm} em ${K.passoMm} mm (${lista(L.canulado)}, regra do modelo); ponta a menos de 15 mm da superfície (Rockwood).` },
  'colo-comprimentos-manual': { escala: true,
    oQue: 'Da entrada à ponta marcadas.',
    como: `Medido ${AMPL}, para baixo ao comercial de ${K.passoMm} em ${K.passoMm} mm (${lista(L.canulado)}, regra do modelo): não passa do subcondral.` },

  'rd-placa': { escala: false,
    oQue: 'Largura e comprimento nominais da placa volar.',
    como: `Os valores vêm do catálogo Medartis APTUS. Confira o lado e a posição do contorno em relação à linha d’água.` },
  'rd-distais': { escala: true,
    oQue: 'Estimativa por fileira até a cortical dorsal, descontados 2 mm.',
    como: `A medida ${AMPL} é arredondada para baixo na tabela APTUS. Confira cada trajeto no perfil.` },
  'rd-diafise': { escala: true,
    oQue: 'Largura entre as corticais mais 2 mm.',
    como: `A medida ${AMPL} é arredondada para cima na tabela APTUS. Acréscimo pela regra do modelo, sem fonte.` },

  'tz-placa': { escala: true,
    oQue: 'Furos do terço de tubo no maléolo lateral.',
    como: `Três acima do traço (seis corticais, AO) e os que cabem abaixo, de ${DIM_TZ.furosMin} a ${DIM_TZ.furosMax}; comprimento do molde ${AMPL}.` },
  'tz-parafusos': { escala: true,
    oQue: 'Cortical a cortical + 2 mm; no maléolo, até a borda medial da fíbula − 2 mm. S = sindesmose.',
    como: `Medido ${AMPL} (regra do modelo, sem fonte).` },
  'tz-sindesmose': { escala: true,
    oQue: 'Da fíbula à cortical medial da tíbia + 2 mm, 2 a 3 cm acima do plafond.',
    como: `Medido ${AMPL}; o +2 é regra do modelo (Campbell 15, p. 2568).` },
  'tz-sindesmose-manual': { escala: true,
    oQue: 'Da entrada à saída marcadas.',
    como: `Medido ${AMPL}, sem arredondar ao comercial.` },

  'placa-molde': { escala: false,
    oQue: 'Furos × distância entre furos do molde genérico.',
    como: 'Os furos são escolha sua; a distância não tem fonte. Confira as corticais de cada lado do traço.' },
  'clav-placa': { escala: false,
    oQue: 'Comprimento e furos da placa superior.',
    como: `Dados do catálogo Medartis APTUS, p. 108. Confira o lado e a posição dos furos em cada fragmento.` },
  'clav-parafusos': { escala: true,
    oQue: 'Altura da clavícula no foco + 2 mm.',
    como: `Medida ${AMPL}, arredondada para cima na tabela APTUS (regra do modelo). A fonte descreve ${DIM_CLAV.faixaRw.join(' a ')} mm.` },

  'banda-fios': { escala: true,
    oQue: `Da ponta do olécrano à cortical anterior + ${DIM_BANDA.alemCorticalMm} mm, por trás da incisura.`,
    como: `Medido ${AMPL}; folga de ${DIM_BANDA.folgaIncisuraMm} mm da incisura (regra do modelo, sem fonte).` },
  'banda-furo': { escala: true,
    oQue: 'Furo da cerclagem ao traço.',
    como: `${DIM_BANDA.furoAoTracoMm} mm distal ao traço (Rockwood 10, a conferir), ${AMPL}.` },

  'mao-fios': { escala: true,
    oQue: 'Da base do metacarpo à cabeça.',
    como: `Entram ${DIM_MC.entradaMm} mm acima do ponto da base e acabam a ${DIM_MC.pontaProfMm} mm da ponta da cabeça, ${AMPL} (técnica: Green; os ${DIM_MC.entradaMm} e ${DIM_MC.pontaProfMm} mm: sem fonte).` },
  'escafoide-fio': { escala: true,
    oQue: 'Fio-guia dentro do osso.',
    como: `Da entrada à saída, ${AMPL}; o parafuso fica pelo menos ${CATALOGO_ESCAFOIDE.subtrairMm} mm mais curto (Green 7, p. 598 e 600 a 601).` },
  'escafoide-parafuso': { escala: true,
    oQue: `Pelo menos ${CATALOGO_ESCAFOIDE.subtrairMm} mm abaixo do comprimento do fio-guia no osso (Green 7, p. 598 e 600 a 601).`,
    como: `Medido ${AMPL}, arredondado para baixo ao mm inteiro. A prévia usa de ${CATALOGO_ESCAFOIDE.minMm} a ${CATALOGO_ESCAFOIDE.maxMm} mm (regra do modelo, sem fonte).` },
  'catalogo-comprimento': { escala: false,
    oQue: 'Comprimento nominal do implante.',
    como: `Vem do catálogo do modelo selecionado. Confira a posição e o lado.` },
  'catalogo-parafuso': { escala: false,
    oQue: 'Comprimento do parafuso selecionado.',
    como: `Escolhido manualmente entre os tamanhos disponíveis. Confira cada trajeto nas duas vistas.` },
  'catalogo-furos': { escala: false,
    oQue: 'Quantidade de furos da placa selecionada.',
    como: `A escolha define o número de furos. Confira a distribuição em relação ao traço.` },
  'catalogo-diametro': { escala: false,
    oQue: 'Diâmetro nominal da haste selecionada.',
    como: `Vem do catálogo. Compare o diâmetro com o canal e confira o istmo.` },
  'tt-estimativa': { escala: true,
    oQue: 'Estimativa do comprimento do elemento cefálico na AP.',
    como: `A medida da cortical à ponta é ajustada em passos de ${C.passoMm} mm. Confira o perfil e a disponibilidade na tabela.` },
  'tt-estimativa-manual': { escala: true,
    oQue: 'Distância da cortical à ponta na AP, descontada a folga.',
    como: `Calculada com as marcas e a escala da imagem. Confira o perfil antes de escolher o tamanho na tabela.` },
  'tt-cortical': { escala: true,
    oQue: 'Projeção da cortical lateral até a ponta na AP.',
    como: `Distância entre os dois pontos na imagem. A projeção pode encurtar o trajeto. Confira o perfil.` },
  'tt-diafise': { escala: true,
    oQue: 'Largura da diáfise no nível do bloqueio.',
    como: `Distância projetada entre as corticais. Confira o trajeto antes de escolher o parafuso.` },


  'atj-inserto': { escala: false,
    oQue: 'Altura máxima do inserto do molde 3D.',
    como: 'Diferença entre o ponto mais alto e o mais baixo da malha. Independe do corte e não indica tamanho comercial.' },
  'atq-cupula': { escala: true,
    oQue: 'Diâmetro externo: cobre o acetábulo até a lágrima.',
    como: `O menor do catálogo genérico com a cabeça nativa + 4 mm (${AMPL}), a 40° (regra do app; Capello, Campbell 15, p. 217).` },
  'atq-haste': { escala: true,
    oQue: 'Número do catálogo genérico, não de marca.',
    como: 'O maior cujo contorno cabe no canal marcado (trocânter menor ou istmo; Capello); sem canal, o do meio. Colo e offset vêm depois.' },
  'atq-cabeca': { escala: false,
    oQue: 'Diâmetro da cabeça protética.',
    como: '32 mm se a cúpula aceita, senão a maior compatível (escolha do app, sem fonte).' },
  'atq-cupula-haste': { escala: true,
    oQue: 'Cúpula: diâmetro externo (mm). Haste: número do catálogo genérico.',
    como: `Cúpula: a menor com a cabeça nativa + 4 mm (${AMPL}). Haste: a maior que cabe no canal marcado. Colo e offset vêm depois.` },

  'osteo-cunha': { escala: true,
    oQue: 'Altura da abertura na entrada da osteotomia.',
    como: `2 × L × sen(θ ÷ 2): L = entrada à dobradiça (${AMPL}); θ = correção de Miniaci.` },
  'osteo-corte': { escala: true,
    oQue: 'Da entrada à dobradiça marcadas.',
    como: `Medido ${AMPL}.` },
}

/** O maior número do valor mostrado ("85 · 70" → 85): base do "± mm" da frase. */
export function maiorNumero(val?: string): number {
  const ns = [...(val ?? '').matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')))
  return ns.length ? Math.max(...ns) : Number.NaN
}

const FECHO = 'Confirme com o intensificador e a régua do fabricante.'

/** "quanto confiar": ± em mm com a escala medida; "só ilustrativo" com a de exemplo; sem escala, só o fecho. */
export function confiancaTamanho(ctx: CtxEscala, escala: boolean, val?: string): string {
  if (!escala) return 'Valor do molde ou do modelo, não medido na imagem.'
  if (ctx.estado === 'medida') {
    const mm = ctx.incertezaRel !== undefined && Number.isFinite(ctx.incertezaRel) ? ctx.incertezaRel * maiorNumero(val) : Number.NaN
    return Number.isFinite(mm) ? `Escala medida: ±${mm < 10 ? Math.max(0.1, Math.round(mm * 10) / 10).toFixed(1).replace('.', ',') : Math.round(mm)} mm.` : 'Escala medida na radiografia.'
  }
  if (ctx.estado === 'desconhecida') return 'Vale pela escala da radiografia: sem ela, só ilustrativo.'
  return '≈ só ilustrativo: calibre a escala para valer.'
}

/** A frase inteira: o que é, como foi calculado, quanto confiar e o fecho. */
export function explicaTamanho(id: IdTamanho, ctx: CtxEscala = ESCALA_DESCONHECIDA, val?: string, unidade?: string): string {
  const t = EXPLICACOES[id]
  if (id === 'larguras-sao') return `${t.oQue} ${t.como} Escala da segunda imagem. ${FECHO}`
  return `${t.oQue} ${t.como} ${confiancaTamanho(ctx, t.escala, unidade === 'mm' ? val : undefined)} ${FECHO}`
}
