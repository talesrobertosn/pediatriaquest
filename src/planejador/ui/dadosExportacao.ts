/**
 * Dados puros da exportação (PNG e relatório) dos módulos da bancada: faixa de rodapé da imagem, nome do
 * arquivo e tabela de medidas de cada módulo. Nada aqui toca o DOM, para ser testável em Node.
 */
import type { Alinhamento } from '../nucleo/membro'
import type { Filosofia, PlanoATJ } from '../nucleo/atj'
import type { MedidasPerfil } from '../nucleo/perfilJoelho'
import type { ItemMaterial } from '../nucleo/placas'

/** Versão do motor citada nos relatórios dos módulos (muda quando uma conta muda). */
export const VERSAO_MOTOR_MODULOS = 'modulos-2d 1.0 (dez/2026)'
export const FRASE_EDUCACIONAL = 'Educacional · não validado clinicamente'
export const NOME_PRODUTO = 'OrtoQuestões Surgical Planner'

export type TipoEscala = 'estimada' | 'calibrada' | 'razoes'
export interface LinhaMedida { nome: string; valor: string; nota?: string }
export interface GrupoMedidas { titulo: string; linhas: LinhaMedida[] }
export interface DadosModulo {
  /** identificador curto, usado no nome do arquivo */
  chave: string
  modulo: string
  regiao: string
  lateralidade: string
  escala: { tipo: TipoEscala; texto: string }
  grupos: GrupoMedidas[]
  materiais?: ItemMaterial[]
  avisos: string[]
  limitacoes: string[]
  referencias: string[]
  /** crédito obrigatório de imagem de terceiros (aparece no PNG e no relatório) */
  credito?: string
  /** links do crédito no relatório (fonte e licença); sem eles, o relatório cita o artigo do caso Schatzker II */
  creditoLinks?: CreditoLinks
  /** plano reaberto com pontos não conferidos: aparece em destaque no PNG e no relatório */
  pendencia?: string
  /** implante que passa da borda da radiografia: em destaque no PNG (o relatório já traz nos avisos) */
  limite?: string
}

/** Fonte e licença de uma imagem de terceiros, para os links do relatório. */
export interface CreditoLinks { fonte: string; licenca: string; licencaUrl: string }
/**
 * Exemplo com radiografia REAL de licença aberta nos módulos guiados de fratura: lado lido na imagem (ou na
 * fonte), crédito para o PNG e o relatório e a origem da escala (estimada: sem esfera de diâmetro conhecido).
 */
export interface InfoRealExportacao {
  lateralidade: string
  credito: string
  links: CreditoLinks
  /** de onde vem a escala; o valor em mm entre os pontos azuis é acrescentado */
  escala: string
}
const escalaReal = (r: InfoRealExportacao, marcadorMm: number, mmPx: number): DadosModulo['escala'] =>
  ({ tipo: 'estimada', texto: `estimada: ${r.escala} (${n1(marcadorMm)} mm entre os pontos azuis) · ${n2(mmPx)} mm/px (milímetros aproximados)` })
const AVISO_REAL = 'Radiografia real de fonte aberta (crédito no rodapé): os pontos de partida são leituras aproximadas para o usuário conferir e corrigir; os valores servem para treinar o traçado, não são referência clínica.'

// ------------------------------------------------------------------ formatação
const arred = (v: number, c: number) => { const r = Number(v.toFixed(c)); return Object.is(r, -0) ? 0 : r }
export const n1 = (v: number | undefined, suf = '') => (v === undefined || !Number.isFinite(v) ? '—' : `${arred(v, 1).toFixed(1).replace('.', ',').replace('-', '−')}${suf}`)
export const n2 = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? '—' : arred(v, 2).toFixed(2).replace('.', ',').replace('-', '−'))
const graus = (v: number | undefined) => n1(v, '°')
const resec = (mm: number) => (mm < 0 ? `defeito ${n1(-mm)} mm` : `${n1(mm)} mm`)
const varoValgo = (d: number) => (d < 0 ? `varo ${n1(-d)}°` : `valgo ${n1(d)}°`)
const TIPOS_CPAK = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
const NOMES_FIL: Record<Filosofia, string> = { mecanico: 'Mecânico', anatomico: 'Anatômico', cinematico: 'Cinemático', 'cinematico-restrito': 'Cinemático restrito' }

const dois = (x: number) => String(x).padStart(2, '0')
/** Data em dd/mm/aaaa. */
export const dataCurta = (d: Date) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`
export const dataIso = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`

/** Nome do arquivo PNG: só letras minúsculas, números e hífen. */
export function nomeArquivo(chave: string, d: Date): string {
  const limpo = chave.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'modulo'
  return `surgical-planner-${limpo}-${dataIso(d)}.png`
}

/** Linhas da faixa inferior do PNG (o desenho quebra as linhas longas conforme a largura). */
export function montarRodape(d: Pick<DadosModulo, 'modulo' | 'regiao' | 'lateralidade' | 'escala'> & { credito?: string; pendencia?: string; limite?: string }, data: Date): { titulo: string; linhas: string[]; aviso: string } {
  return {
    titulo: NOME_PRODUTO,
    linhas: [
      ...(d.pendencia ? [d.pendencia] : []),
      ...(d.limite ? [d.limite] : []),
      `${d.modulo} · ${d.regiao} · ${d.lateralidade}`,
      `Escala: ${d.escala.texto}`,
      `Gerado em ${dataCurta(data)}`,
      ...(d.credito ? [d.credito] : []),
    ],
    aviso: FRASE_EDUCACIONAL,
  }
}

// ------------------------------------------------------------------ escala
function escalaDeMmPx(mmPx: number, calibrada: boolean): DadosModulo['escala'] {
  const v = n2(mmPx)
  return calibrada
    ? { tipo: 'calibrada', texto: `calibrada por régua · ${v} mm/px` }
    : { tipo: 'estimada', texto: `estimada, sem marcador de calibração · ${v} mm/px (milímetros aproximados)` }
}

const REFS_ALINHAMENTO = [
  'Paley D. Principles of Deformity Correction, 2002 (eixos, mLDFA, mMPTA, JLCA).',
  'MacDessi SJ et al., Bone Joint J, 2021 (classificação CPAK, aHKA e JLO).',
]
const LIMITES_BASE = [
  'Ferramenta educacional: não é dispositivo médico e não foi validada clinicamente.',
  'Planejamento 2D numa projeção AP/perfil: rotação, flexão e magnificação alteram as medidas.',
  'Partes moles, estabilidade e resultado funcional não são avaliados.',
]
const LADO = (l: 'D' | 'E') => (l === 'D' ? 'Direito' : 'Esquerdo')

// ------------------------------------------------------------------ Placa e parafusos (Schatzker II)
export interface EntradaSchatzker {
  tipo: 'convencional' | 'bloqueada'
  larguraPlanaltoMm: number; mmPx: number
  elevar: number; afundamentoMm: number; aberturaMm: number; descidaMm: number
  margemMm: number
  parafusos: { id: string; tipo: string; diametroMm: number; comprimentoMm: number }[]
  alertas: { parafusoId: string; texto: string }[]
  materiais: ItemMaterial[]
  /** caso real: medidas arrastadas na radiografia e crédito da imagem */
  real?: { alargamentoMm: number; credito: string; nome?: string; chave?: string; links?: CreditoLinks }
  /** lado do joelho na imagem; cada caso informa o seu (nunca herdar do outro) */
  lateralidade: 'Direito' | 'Esquerdo'
  /** o lado não veio da fonte: foi deduzido (ex.: pela posição da fíbula) */
  lateralidadeInferida?: boolean
  /** trecho da placa genérica além da borda inferior do RX, em mm (aproximado: escala estimada) */
  foraDoCampoMm?: number | null
}

/** Distância aproximada com o sinal ≈ (escala estimada), igual no visor e nas exportações. */
export const mmAproximado = (mm: number) => `≈ ${Math.round(mm)} mm (aproximado)`

/** Rótulo do tipo de caso, igual na tela, no PNG e no relatório. */
export const rotuloCasoSchatzker = (real: boolean, nome = 'Schatzker II') => real
  ? `CASO REAL: ${nome} publicado (pré-operatório)`
  : 'CASO SIMULADO: RX real de joelho normal · fratura simulada · placa virtual'
export function dadosSchatzker(e: EntradaSchatzker): DadosModulo {
  const reduzido = e.elevar > 0.98
  const grupos: GrupoMedidas[] = [
    { titulo: 'Caso e escala', linhas: [
      { nome: 'Tipo de caso', valor: e.real ? 'real' : 'simulado', nota: rotuloCasoSchatzker(!!e.real, e.real?.nome) },
      { nome: 'Origem da imagem', valor: e.real ? 'RX real (fratura real)' : 'RX real (joelho normal)', nota: e.real ? 'placa e parafusos são virtuais, não o implante do pós-operatório' : 'a fratura foi recortada sobre a radiografia (simulada); placa e parafusos são virtuais' },
      { nome: 'Largura do planalto (referência)', valor: `${n1(e.larguraPlanaltoMm)} mm` },
      { nome: 'Escala estimada', valor: `${n2(e.mmPx)} mm/px`, nota: 'sem marcador de calibração' },
    ] },
    e.real
      ? { titulo: 'Medidas no pré-operatório real', linhas: [
        { nome: 'Afundamento articular', valor: `${n1(e.afundamentoMm)} mm`, nota: 'entre o nível do planalto lateral íntegro e a superfície afundada (pontos arrastados)' },
        { nome: 'Alargamento do planalto', valor: `${n1(e.real.alargamentoMm)} mm`, nota: 'planalto menos côndilos femorais; atenção a partir de 5 mm' },
      ] }
      : { titulo: 'Redução virtual', linhas: [
        { nome: 'Redução aplicada', valor: `${Math.round(e.elevar * 100)}%` },
        { nome: 'Afundamento articular', valor: `${n1(e.afundamentoMm)} mm`, nota: 'abaixo do nível do planalto lateral íntegro' },
        { nome: 'Cunha lateral: abertura', valor: `${n1(e.aberturaMm)} mm` },
        { nome: 'Cunha lateral: descida', valor: `${n1(e.descidaMm)} mm` },
      ] },
  ]
  if (reduzido) {
    grupos.push({ titulo: `Fixação · placa ${e.tipo === 'bloqueada' ? 'bloqueada' : 'convencional (suporte)'}`, linhas: [
      { nome: 'Margem após a cortical', valor: `${n1(e.margemMm)} mm` },
      { nome: 'Parafusos', valor: `${e.parafusos.length} ao todo`, nota: `comprimentos (mm): ${e.parafusos.map((s) => `${s.id} ${s.comprimentoMm}`).join(' · ')}` },
    ] })
  }
  return {
    chave: e.real ? (e.real.chave ?? 'placa-e-parafusos-caso-real') : 'placa-e-parafusos-simulado',
    modulo: e.real ? `Placa e parafusos · ${e.real.nome ?? 'Schatzker II'} real` : 'Placa e parafusos · Schatzker II SIMULADO',
    regiao: 'Joelho · tíbia proximal', lateralidade: e.lateralidadeInferida ? `${e.lateralidade} (inferido pela fíbula)` : e.lateralidade,
    escala: { tipo: 'estimada', texto: `estimada pela largura do planalto (${n1(e.larguraPlanaltoMm)} mm) · ${n2(e.mmPx)} mm/px (milímetros aproximados)` },
    grupos,
    materiais: reduzido ? e.materiais : undefined,
    credito: e.real?.credito, creditoLinks: e.real?.links,
    limite: e.foraDoCampoMm != null && e.foraDoCampoMm > 0.5 ? `Fora do campo: a placa genérica passa ${mmAproximado(e.foraDoCampoMm)} da borda inferior da radiografia; esse trecho não é desenhado nem extrapolado.` : undefined,
    avisos: [
      e.real ? `Radiografia real de ${e.real.nome ?? 'Schatzker II'} (fonte citada no crédito): marcos e medidas são aproximados e arrastados pelo usuário.` : 'A fratura é SIMULADA sobre uma radiografia normal: serve para treinar o raciocínio, não é exame de fratura.',
      ...(e.lateralidadeInferida ? ['Lado inferido pela posição da fíbula; a fonte não informa o lado.'] : []),
      ...(reduzido ? e.alertas.map((a) => `${a.parafusoId}: ${a.texto}`) : ['A fixação só é calculada com a redução completa.']),
    ],
    limitacoes: [
      ...LIMITES_BASE,
      'Placa e parafusos são genéricos educacionais: não correspondem a nenhum produto comercial nem servem para escolher implante real.',
      'Comprimentos medidos até a cortical oposta nesta projeção, com escala estimada; profundidade e rotação do fragmento pedem tomografia.',
    ],
    referencias: [
      'Schatzker J et al., Clin Orthop Relat Res, 1979 (classificação das fraturas do planalto tibial).',
      'Rüedi TP, Buckley RE, Moran CG. AO Principles of Fracture Management, 2007.',
    ],
  }
}

// ------------------------------------------------------------------ Joelho perfil
type Sit = 'dentro' | 'baixa' | 'alta' | 'indefinida'
const NOME_SIT: Record<Sit, string> = { dentro: 'dentro da faixa', baixa: 'abaixo da faixa', alta: 'acima da faixa', indefinida: 'indefinido' }
export interface EntradaPerfil {
  r: MedidasPerfil
  sit: { is: Sit; cd: Sit; bp: Sit }
  faixas: { is: string; cd: string; bp: string }
}
export function dadosPerfil(e: EntradaPerfil): DadosModulo {
  const { r, sit, faixas } = e
  return {
    chave: 'joelho-perfil', modulo: 'Joelho em perfil', regiao: 'Joelho · altura patelar e slope tibial', lateralidade: 'Direito',
    escala: { tipo: 'razoes', texto: 'não se aplica: índices são razões entre distâncias da mesma imagem (px); o slope é um ângulo' },
    grupos: [
      { titulo: 'Altura patelar', linhas: [
        { nome: 'Insall-Salvati', valor: n2(r.insallSalvati), nota: `tendão ${n1(r.comprimentoTendao)} px ÷ patela ${n1(r.comprimentoPatela)} px · faixa ${faixas.is} · ${NOME_SIT[sit.is]}` },
        { nome: 'Caton-Deschamps', valor: n2(r.catonDeschamps), nota: `faixa ${faixas.cd} · ${NOME_SIT[sit.cd]}` },
        { nome: 'Blackburne-Peel', valor: n2(r.blackburnePeel), nota: `faixa ${faixas.bp} · ${NOME_SIT[sit.bp]}` },
      ] },
      { titulo: 'Tíbia', linhas: [
        { nome: 'Slope tibial posterior', valor: graus(r.slopeGraus), nota: 'planalto medial em relação à perpendicular ao eixo proximal; positivo = desce para trás' },
        { nome: 'Superfície articular da patela', valor: `${n1(r.comprimentoArticular)} px` },
      ] },
    ],
    avisos: ['A imagem tem o joelho bem mais fletido que os 30° pedidos pelo Insall-Salvati: use os valores para treinar o traçado, não para classificar o paciente.'],
    limitacoes: [
      ...LIMITES_BASE,
      'As faixas valem para os métodos originais; flexão, rotação e eixo curto mudam o número em vários graus.',
    ],
    referencias: [
      'Insall J, Salvati E. Radiology, 1971.',
      'Caton J et al. Rev Chir Orthop, 1982.',
      'Blackburne JS, Peel TE. J Bone Joint Surg Br, 1977.',
    ],
  }
}

// ------------------------------------------------------------------ alinhamento (compartilhado)
export function linhasAlinhamento(al: Alinhamento, inclMad = false): LinhaMedida[] {
  const l: LinhaMedida[] = [
    { nome: 'HKA', valor: graus(al.hka180), nota: varoValgo(al.desvioHka) },
    { nome: 'mLDFA', valor: graus(al.mLDFA) },
    { nome: 'mMPTA', valor: graus(al.mMPTA) },
    { nome: 'JLCA', valor: graus(al.JLCA) },
  ]
  if (inclMad && al.madMm !== undefined) l.push({ nome: 'MAD', valor: `${n1(Math.abs(al.madMm))} mm`, nota: al.madMm > 0 ? 'eixo medial ao joelho' : 'eixo lateral ao joelho' })
  l.push({ nome: 'Linha de carga', valor: `${n1(al.wblPct)}%`, nota: 'da borda medial do planalto' })
  l.push({ nome: 'CPAK', valor: `tipo ${TIPOS_CPAK[al.cpak.tipo - 1] ?? '—'}`, nota: `aHKA ${graus(al.aHKA)} · JLO ${graus(al.JLO)}` })
  return l
}

const LIMITES_PAN = [...LIMITES_BASE, 'Radiografia do acervo, sem identificação; os marcos foram posicionados e ajustados manualmente.']

export interface ResultadoOsteotomia { anguloGraus: number; abre: boolean; alturaMm: number; comprimentoMm: number; depois: Alinhamento }

// ------------------------------------------------------------------ HTO
export interface EntradaHto {
  lado: 'D' | 'E'; calibrado: boolean; mmPx: number; alvoPct: number
  antes: Alinhamento
  /** ausente se a conta falhou */
  osteo?: ResultadoOsteotomia
  erro?: string
}
export function dadosHto(e: EntradaHto): DadosModulo {
  const grupos: GrupoMedidas[] = [{ titulo: 'Antes', linhas: linhasAlinhamento(e.antes) }]
  if (e.osteo) {
    const o = e.osteo
    grupos.push({ titulo: 'Osteotomia (Miniaci)', linhas: [
      { nome: 'Alvo na linha de carga', valor: `${n1(e.alvoPct)}%`, nota: 'decisão do cirurgião; 62,5% (Fujisawa) é só referência' },
      { nome: 'Ângulo de correção', valor: graus(o.anguloGraus) },
      { nome: o.abre ? 'Cunha de abertura (córtex de entrada)' : 'Cunha de fechamento (córtex de entrada)', valor: `${e.calibrado ? '' : '≈ '}${n1(o.alturaMm)} mm`, nota: `osteotomia de ${n1(o.comprimentoMm)} mm` },
    ] })
    grupos.push({ titulo: 'Depois (previsto)', linhas: linhasAlinhamento(o.depois) })
  }
  return {
    chave: 'hto', modulo: 'HTO · osteotomia tibial alta (Miniaci)', regiao: 'Membro inferior · tíbia proximal', lateralidade: LADO(e.lado),
    escala: escalaDeMmPx(e.mmPx, e.calibrado), grupos,
    avisos: [
      ...(e.erro ? [e.erro] : []),
      'A abertura em mm vale na projeção AP: a cunha real depende da inclinação da osteotomia no perfil e do slope.',
    ],
    limitacoes: LIMITES_PAN,
    referencias: [...REFS_ALINHAMENTO, 'Miniaci A et al., Orthopedics, 1989 (método do ângulo de correção).', 'Fujisawa Y et al., Orthop Clin North Am, 1979 (alvo de 62,5%).'],
  }
}

// ------------------------------------------------------------------ Alinhamento ATJ
export interface EntradaAtj {
  lado: 'D' | 'E'; calibrado: boolean; mmPx: number
  fil: Filosofia; espessuraFemurMm: number; espessuraTibiaMm: number
  al: Alinhamento; plano: PlanoATJ
}
export function linhasPlanoAtj(plano: PlanoATJ): LinhaMedida[] {
  return [
    { nome: 'Corte femoral', valor: `mLDFA ${graus(plano.femur.anguloComponente)}`, nota: `ressecção M ${resec(plano.femur.ressecaoMedialMm)} · L ${resec(plano.femur.ressecaoLateralMm)}` },
    { nome: 'Corte tibial', valor: `mMPTA ${graus(plano.tibia.anguloComponente)}`, nota: `ressecção M ${resec(plano.tibia.ressecaoMedialMm)} · L ${resec(plano.tibia.ressecaoLateralMm)}` },
    { nome: 'HKA previsto', valor: graus(plano.hkaPrevisto), nota: 'supõe espaços retangulares/equilibrados' },
  ]
}
export function dadosAtj(e: EntradaAtj): DadosModulo {
  return {
    chave: 'alinhamento-atj', modulo: 'Alinhamento da ATJ', regiao: 'Joelho · artroplastia total, cortes coronais', lateralidade: LADO(e.lado),
    escala: escalaDeMmPx(e.mmPx, e.calibrado),
    grupos: [
      { titulo: 'Alinhamento nativo', linhas: linhasAlinhamento(e.al) },
      { titulo: `Cortes · filosofia ${NOMES_FIL[e.fil]}`, linhas: [
        { nome: 'Espessura do componente femoral distal', valor: `${n1(e.espessuraFemurMm)} mm` },
        { nome: 'Espessura tibial (base + inserto)', valor: `${n1(e.espessuraTibiaMm)} mm` },
        ...linhasPlanoAtj(e.plano),
      ] },
    ],
    avisos: [
      ...(e.plano.restricaoAplicada ? ['A restrição limitou os ângulos do cinemático.'] : []),
      ...(!e.calibrado ? ['Milímetros estimados: os ângulos não dependem da escala.'] : []),
      ...e.plano.alertas,
    ],
    limitacoes: [...LIMITES_PAN, 'Planejamento coronal apenas: rotação, slope e balanço de partes moles não entram.'],
    referencias: [...REFS_ALINHAMENTO, 'Howell SM et al., alinhamento cinemático (Knee, 2013 e seguintes).'],
  }
}

// ------------------------------------------------------------------ Panorâmica
export interface EntradaPanoramica {
  lado: 'D' | 'E'; calibrado: boolean; mmPx: number; caso: string
  al: Alinhamento
  secao: 'osteo' | 'atj'
  nivel: 'tibia' | 'femur'; alvoPct: number
  osteo?: ResultadoOsteotomia
  atj?: { fil: Filosofia; plano: PlanoATJ }
}
export function dadosPanoramica(e: EntradaPanoramica): DadosModulo {
  const grupos: GrupoMedidas[] = [{ titulo: 'Alinhamento do membro', linhas: linhasAlinhamento(e.al, true) }]
  if (e.secao === 'osteo' && e.osteo) {
    const o = e.osteo
    grupos.push({ titulo: `Osteotomia pela linha de carga · ${e.nivel === 'femur' ? 'fêmur distal' : 'tíbia proximal'}`, linhas: [
      { nome: 'Alvo no planalto', valor: `${n1(e.alvoPct)}%` },
      { nome: 'Ângulo de correção', valor: graus(o.anguloGraus) },
      { nome: o.abre ? 'Cunha de abertura' : 'Cunha de fechamento', valor: `${n1(o.alturaMm)} mm`, nota: `osteotomia de ${n1(o.comprimentoMm)} mm` },
      { nome: 'Depois: HKA', valor: graus(o.depois.hka180) },
      { nome: 'Depois: mLDFA · mMPTA', valor: `${graus(o.depois.mLDFA)} · ${graus(o.depois.mMPTA)}` },
      { nome: 'Depois: JLO', valor: graus(o.depois.JLO) },
    ] })
  }
  if (e.secao === 'atj' && e.atj) {
    grupos.push({ titulo: `Artroplastia · filosofia ${NOMES_FIL[e.atj.fil]}`, linhas: linhasPlanoAtj(e.atj.plano) })
  }
  return {
    chave: 'panoramica', modulo: 'Panorâmica em carga', regiao: `Membros inferiores · ${e.caso}`, lateralidade: LADO(e.lado),
    escala: escalaDeMmPx(e.mmPx, e.calibrado), grupos,
    avisos: [...(e.atj?.plano.alertas ?? []), ...(!e.calibrado ? ['Milímetros estimados: os ângulos não dependem da escala.'] : [])],
    limitacoes: LIMITES_PAN,
    referencias: [...REFS_ALINHAMENTO, 'Miniaci A et al., Orthopedics, 1989; Fujisawa Y et al., 1979 (osteotomia pela linha de carga).'],
  }
}

// ------------------------------------------------------------------ Fratura transtrocantérica (exemplo guiado)
export interface MedidasTranstrocanterica {
  mmPx: number; marcadorMm: number
  cabecaMm: number; cdGraus: number
  cabecaContraMm: number; cdContraGraus: number
  diferencaCdGraus: number
  corticalMedialMm: number
}

/** Só medidas que os pontos definem: nenhuma faixa, alvo, classificação ou indicação de implante. */
export function dadosTranstrocanterica(e: { m: MedidasTranstrocanterica; real?: InfoRealExportacao; etapa?: string }): DadosModulo {
  const { m, real } = e
  const sinal = (v: number) => (Number.isFinite(v) ? `${v >= 0 ? '+' : '−'}${n1(Math.abs(v))}°` : '—')
  return {
    chave: 'fratura-transtrocanterica', modulo: 'Fratura transtrocantérica',
    regiao: real ? 'Quadril · fêmur proximal · radiografia real de fonte aberta' : 'Quadril · fêmur proximal',
    lateralidade: real ? real.lateralidade : 'não informado (confira a letra de lado na sua imagem)',
    escala: real ? escalaReal(real, m.marcadorMm, m.mmPx) : { tipo: 'calibrada', texto: `pela esfera de calibração informada (${n1(m.marcadorMm)} mm) · ${n2(m.mmPx)} mm/px · vale no plano da esfera; magnificação diferente no osso muda os milímetros` },
    credito: real?.credito, creditoLinks: real?.links,
    grupos: [
      { titulo: 'Ângulo entre o eixo do colo e o da diáfise', linhas: [
        { nome: 'Lado fraturado', valor: graus(m.cdGraus), nota: 'meio do colo → centro da cabeça × eixo da diáfise do fragmento distal' },
        { nome: 'Outro lado', valor: graus(m.cdContraGraus) },
        { nome: 'Diferença', valor: sinal(m.diferencaCdGraus), nota: 'lado fraturado menos o outro lado' },
      ] },
      { titulo: 'Distâncias', linhas: [
        { nome: 'Diâmetro da cabeça, lado fraturado', valor: n1(m.cabecaMm, ' mm') },
        { nome: 'Diâmetro da cabeça, outro lado', valor: n1(m.cabecaContraMm, ' mm') },
        { nome: 'Distância na cortical medial', valor: n1(m.corticalMedialMm, ' mm'), nota: 'entre os dois pontos marcados, um de cada lado do traço' },
      ] },
    ],
    avisos: [
      'A classificação, a estabilidade, a redução desejada e a escolha do implante são do usuário: o programa só mede o que os pontos definem e não tem faixa, alvo nem recomendação.',
      ...(real ? [AVISO_REAL] : []),
    ],
    limitacoes: [
      ...LIMITES_BASE,
      'A rotação do membro muda o ângulo aparente entre colo e diáfise na AP.',
      'Implantes (haste cefalomedular, parafuso deslizante) e a distância ponta-ápice não estão neste módulo: dependem de revisão clínica e de modelo genérico próprio.',
    ],
    referencias: ['Meinberg EG et al. Fracture and Dislocation Classification Compendium, J Orthop Trauma, 2018 (classificação AO/OTA 31A, feita pelo usuário).'],
  }
}

export interface MedidasTornozelo {
  mmPx: number; marcadorMm: number
  inclinacaoTalusGraus: number
  espacoMedialMm: number
  espacoTibiofibularMm: number
}

/** Fratura do tornozelo: só medidas que os pontos definem; nenhuma faixa, valor de referência, classificação ou implante. */
export function dadosTornozelo(e: { m: MedidasTornozelo; real?: InfoRealExportacao; etapa?: string }): DadosModulo {
  const { m, real } = e
  return {
    chave: 'fratura-tornozelo', modulo: 'Fratura do tornozelo',
    regiao: real ? 'Tornozelo · AP · radiografia real de fonte aberta' : 'Tornozelo · AP',
    lateralidade: real ? real.lateralidade : 'não informado (o lado não é deduzido da imagem; confira a letra de lado)',
    escala: real ? escalaReal(real, m.marcadorMm, m.mmPx) : { tipo: 'calibrada', texto: `pela esfera de calibração informada (${n1(m.marcadorMm)} mm) · ${n2(m.mmPx)} mm/px · vale no plano da esfera; magnificação diferente no osso muda os milímetros` },
    credito: real?.credito, creditoLinks: real?.links,
    grupos: [
      { titulo: 'Ângulo', linhas: [
        { nome: 'Entre o plafond e a cúpula do tálus', valor: graus(m.inclinacaoTalusGraus), nota: 'linha das duas pontas do plafond × linha dos dois ombros da cúpula' },
      ] },
      { titulo: 'Distâncias', linhas: [
        { nome: 'Espaço medial', valor: n1(m.espacoMedialMm, ' mm'), nota: 'borda medial do tálus → face interna do maléolo medial, como marcadas' },
        { nome: 'Espaço tibiofibular', valor: n1(m.espacoTibiofibularMm, ' mm'), nota: 'borda medial da fíbula → assoalho da incisura fibular da tíbia, como marcados' },
      ] },
    ],
    avisos: [
      'A classificação, a estabilidade e a conduta são do usuário: o programa só mede o que os pontos definem e não tem faixa, valor de referência, alvo nem recomendação.',
      ...(real ? [AVISO_REAL] : []),
    ],
    limitacoes: [
      ...LIMITES_BASE,
      'A incidência (AP, mortise) e a rotação do pé mudam os espaços e o ângulo aparentes.',
      'Valores de referência dos espaços, radiografia com estresse e implantes não estão neste módulo: dependem de revisão clínica.',
    ],
    referencias: ['Meinberg EG et al. Fracture and Dislocation Classification Compendium, J Orthop Trauma, 2018 (classificação AO/OTA 44, feita pelo usuário).'],
  }
}

export interface MedidasRadioDistal {
  mmPx: number; marcadorMm: number
  /** linha estiloide–canto ulnar contra a perpendicular ao eixo da PA (0 a 90°) */
  inclinacaoPaGraus: number
  /** distância entre as perpendiculares ao eixo pelo estiloide e pelo canto ulnar */
  alturaMm: number
  estiloideMaisDistal: boolean | null
  /** superfície distal da ulna menos o canto ulnar do rádio, ao longo do eixo (positivo: ulna mais distal) */
  ulnaMenosRadioMm: number
  /** linha das bordas contra a perpendicular ao eixo do perfil (0 a 90°) */
  inclinacaoPerfilGraus: number
  bordaMaisDistal: 'volar' | 'dorsal' | null
}

/** Fratura do rádio distal: só a geometria que os pontos definem; nenhuma faixa, valor de referência, classificação, nome de desvio ou implante. */
export function dadosRadioDistal(e: { m: MedidasRadioDistal; real?: InfoRealExportacao; etapa?: string }): DadosModulo {
  const { m, real } = e
  const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${n1(v, ' mm')}` : '—')
  return {
    chave: 'fratura-radio-distal', modulo: 'Fratura do rádio distal',
    regiao: real ? 'Punho · PA e perfil · radiografia real de fonte aberta' : 'Punho · PA e perfil',
    lateralidade: real ? real.lateralidade : 'não informado (o lado não é deduzido da imagem; confira a letra de lado)',
    escala: real ? escalaReal(real, m.marcadorMm, m.mmPx) : { tipo: 'calibrada', texto: `pela esfera de calibração informada (${n1(m.marcadorMm)} mm) · ${n2(m.mmPx)} mm/px · vale no plano da esfera; magnificação diferente no osso, ou outra radiografia, muda os milímetros` },
    credito: real?.credito, creditoLinks: real?.links,
    grupos: [
      { titulo: 'PA', linhas: [
        { nome: 'Inclinação da linha estiloide–canto ulnar', valor: graus(m.inclinacaoPaGraus), nota: 'contra a perpendicular ao eixo do rádio marcado na PA' },
        { nome: 'Estiloide ao canto ulnar, ao longo do eixo', valor: n1(m.alturaMm, ' mm'), nota: m.estiloideMaisDistal === false ? 'entre as perpendiculares ao eixo; o estiloide ficou menos distal que o canto ulnar' : 'entre as perpendiculares ao eixo pelos dois pontos' },
        { nome: 'Ulna em relação ao canto ulnar do rádio', valor: sinal(m.ulnaMenosRadioMm), nota: 'ao longo do eixo; positivo quando a superfície distal da ulna ficou mais distal' },
      ] },
      { titulo: 'Perfil', linhas: [
        { nome: 'Inclinação da linha das bordas', valor: graus(m.inclinacaoPerfilGraus), nota: m.bordaMaisDistal ? `contra a perpendicular ao eixo do perfil; a borda ${m.bordaMaisDistal} ficou mais distal` : 'contra a perpendicular ao eixo do perfil' },
      ] },
    ],
    avisos: [
      'A classificação, a convenção de sinal, a estabilidade e a conduta são do usuário: o programa só mede o que os pontos definem e não tem faixa, valor de referência, alvo nem recomendação.',
      ...(real ? [AVISO_REAL] : []),
    ],
    limitacoes: [
      ...LIMITES_BASE,
      'A rotação do antebraço e a inclinação do feixe mudam os ângulos e os níveis aparentes na PA e no perfil.',
      'Valores de referência, limites de redução, classificações e implantes (placa volar e outros) não estão neste módulo: dependem de revisão clínica.',
    ],
    referencias: ['Meinberg EG et al. Fracture and Dislocation Classification Compendium, J Orthop Trauma, 2018 (classificação AO/OTA 23, feita pelo usuário).'],
  }
}
