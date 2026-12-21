import { ativo } from '../../ativos'

/**
 * Catálogo único do planejador (DIRETOR, seção 2.1): de onde o Início, a busca, a folha "Subir radiografia" e a
 * troca de caso dentro das ferramentas leem. Nenhuma outra lista de casos deve existir no app.
 *
 * - Ferramenta: a tela de trabalho (rota), o que se mede. As palavras de busca da ferramenta (classificações,
 *   siglas) entram só no caso principal dela, para "IMA" achar o hálux valgo e não todos os casos do pé.
 * - Caso: uma radiografia real pronta (`pronto`), um pós-operatório real (`pos-operatorio`) ou uma ferramenta que
 *   espera a radiografia da pessoa (`sua-radiografia`: nunca miniatura preta; vira atalho com ícone de envio).
 */
export type Regiao = 'ombro' | 'cotovelo' | 'punho-mao' | 'coluna' | 'pelve-quadril' | 'quadril-infantil' | 'joelho' | 'perna-eixo' | 'tornozelo-pe'
export type Grupo = 'fratura' | 'protese' | 'deformidade' | 'crianca' | 'medida'
export type TipoCaso = 'pronto' | 'pos-operatorio' | 'sua-radiografia'

export interface InfoRegiao { id: Regiao; nome: string; curto: string; rx: string; pos: string; tam: string }
export interface Ferramenta { rota: string; titulo: string; regiao: Regiao; palavras?: string }
export interface Caso {
  /** `rota` ou `rota:caso` */
  id: string
  rota: string
  /** parâmetro ?caso= da rota (sem ele, o caso principal da ferramenta) */
  caso?: string
  titulo: string
  /** uma linha curta: a incidência e o que se mede */
  chamada: string
  /** radiografia real; vazio só em `sua-radiografia` */
  miniatura: string
  tipo: TipoCaso
  regiao: Regiao
  grupos: Grupo[]
  /** palavras extras de busca deste caso */
  palavras?: string
}

// No servidor de desenvolvimento não há cópias do build. Esta URL serve apenas à navegação.
const rx = (a: string) => ativo(import.meta.env.PROD ? `casos/miniaturas/${a}.webp` : `casos/${a}`)

export const REGIOES: InfoRegiao[] = [
  { id: 'ombro', nome: 'Ombro e úmero', curto: 'Ombro', rx: rx('ombro-ap.jpg'), pos: '46% 34%', tam: '190%' },
  { id: 'cotovelo', nome: 'Cotovelo', curto: 'Cotovelo', rx: rx('olecrano-direito-perfil-pre.jpg'), pos: '50% 45%', tam: '170%' },
  { id: 'punho-mao', nome: 'Punho e mão', curto: 'Punho e mão', rx: rx('punho-ap.jpg'), pos: '50% 52%', tam: '150%' },
  { id: 'coluna', nome: 'Coluna', curto: 'Coluna', rx: rx('coluna-cervical-perfil.jpg'), pos: '46% 50%', tam: '160%' },
  { id: 'pelve-quadril', nome: 'Pelve e quadril', curto: 'Quadril', rx: rx('quadril-adulto-ap.jpg'), pos: '50% 50%', tam: '170%' },
  { id: 'quadril-infantil', nome: 'Quadril infantil', curto: 'Criança', rx: rx('quadril-infantil-ddh-ap.jpg'), pos: '50% 75%', tam: '210%' },
  { id: 'joelho', nome: 'Joelho', curto: 'Joelho', rx: rx('joelho-real-ap-carga.jpg'), pos: '50% 48%', tam: '170%' },
  { id: 'perna-eixo', nome: 'Perna e eixo', curto: 'Eixo', rx: rx('panoramica-real-varo.jpg'), pos: '50% 50%', tam: '120%' },
  { id: 'tornozelo-pe', nome: 'Tornozelo e pé', curto: 'Pé', rx: rx('pe-halux-valgo-ap.jpg'), pos: '32% 30%', tam: '170%' },
]
export const regiao = (id: Regiao) => REGIOES.find((r) => r.id === id)!

/** As telas de trabalho, com as palavras que levam a elas na busca (classificações e medidas que a tela tem). */
export const FERRAMENTAS: Ferramenta[] = [
  { rota: 'umero-proximal', titulo: 'Úmero proximal', regiao: 'ombro', palavras: 'Neer placa bloqueada' },
  { rota: 'clavicula', titulo: 'Clavícula', regiao: 'ombro', palavras: 'Allman Robinson encurtamento' },
  { rota: 'acromioclavicular', titulo: 'Acromioclavicular', regiao: 'ombro', palavras: 'AC luxação separação Rockwood Tossy coracoclavicular coracoide botões TightRope placa-gancho' },
  { rota: 'ombro', titulo: 'Ombro', regiao: 'ombro', palavras: 'Hamada acrômio ângulo crítico índice acromial glenoide' },
  { rota: 'cotovelo', titulo: 'Cotovelo: cabeça do rádio, coronoide e Monteggia', regiao: 'cotovelo', palavras: 'cabeça do rádio Mason radiocapitelar capítulo coronoide Regan-Morrey Monteggia Bado ulna' },
  { rota: 'olecrano', titulo: 'Olécrano', regiao: 'cotovelo', palavras: 'Mayo banda de tensão' },
  { rota: 'supracondiliana', titulo: 'Supracondiliana (criança)', regiao: 'cotovelo', palavras: 'Gartland Baumann linha umeral anterior' },
  { rota: 'radio-distal', titulo: 'Rádio distal', regiao: 'punho-mao', palavras: 'Colles inclinação radial altura radial tilt volar variância ulnar' },
  { rota: 'escafoide', titulo: 'Escafoide', regiao: 'punho-mao', palavras: 'Herbert parafuso sem cabeça' },
  { rota: 'metacarpo', titulo: 'Metacarpo', regiao: 'punho-mao', palavras: 'boxer fio placa' },
  { rota: 'carpo', titulo: 'Carpo', regiao: 'punho-mao', palavras: 'punho escafossemilunar radiossemilunar capitatossemilunar DISI VISI instabilidade Terry Thomas altura do carpo Youm Nattrass' },
  { rota: 'coluna', titulo: 'Coluna', regiao: 'coluna', palavras: 'Meyerding listese espondilolistese' },
  { rota: 'quadril', titulo: 'Prótese total do quadril', regiao: 'pelve-quadril', palavras: 'ATQ artroplastia offset discrepância cúpula haste esfera' },
  { rota: 'transtrocanterica', titulo: 'Transtrocantérica', regiao: 'pelve-quadril', palavras: 'TAD AO 31A DHS haste fêmur proximal' },
  { rota: 'colo-femur', titulo: 'Colo do fêmur', regiao: 'pelve-quadril', palavras: 'Garden Pauwels canulados' },
  { rota: 'acetabulo', titulo: 'Acetábulo e anel pélvico', regiao: 'pelve-quadril', palavras: 'Letournel Young e Burgess sínfise arco do teto' },
  { rota: 'quadril-adulto', titulo: 'Quadril adulto', regiao: 'pelve-quadril', palavras: 'displasia do adulto impacto femoroacetabular IFA came pincer centro-borda Wiberg CE Sharp Tönnis índice do teto extrusão cruzamento retroversão parede posterior' },
  { rota: 'quadril-infantil', titulo: 'Quadril infantil', regiao: 'quadril-infantil', palavras: 'displasia DDH displásico índice acetabular Hilgenreiner Perkin Reimers migração Tönnis criança infantil' },
  { rota: 'joelho', titulo: 'Eixo e prótese do joelho', regiao: 'joelho', palavras: 'HKA mLDFA MPTA mMPTA CPAK JLO linha de carga ATJ artroplastia' },
  { rota: 'joelho-curto', titulo: 'Joelho em radiografia curta', regiao: 'joelho', palavras: 'ATJ ângulos do joelho' },
  { rota: 'joelho-perfil', titulo: 'Joelho em perfil', regiao: 'joelho', palavras: 'altura patelar Insall-Salvati Caton-Deschamps slope tibial' },
  { rota: 'placa', titulo: 'Planalto tibial', regiao: 'joelho', palavras: 'Schatzker planalto parafusos placa' },
  { rota: 'trauma', titulo: 'Planalto: degrau e alargamento', regiao: 'joelho', palavras: 'degrau alargamento placa de suporte' },
  { rota: 'osteotomia', titulo: 'Osteotomia da tíbia', regiao: 'perna-eixo', palavras: 'HKA Miniaci linha de carga cunha HTO' },
  { rota: 'cora', titulo: 'Deformidade: CORA', regiao: 'perna-eixo', palavras: 'Paley CORA mLDFA MPTA' },
  { rota: 'blount', titulo: 'Blount (tíbia vara)', regiao: 'perna-eixo', palavras: 'Blount tíbia vara Drennan metafisodiafisário Langenskiöld joelho varo criança' },
  { rota: 'diafise', titulo: 'Diáfise: haste intramedular', regiao: 'perna-eixo', palavras: 'Winquist-Hansen haste intramedular fêmur' },
  { rota: 'hexapode', titulo: 'Fixador hexápode', regiao: 'perna-eixo', palavras: 'hexápode Taylor fixador externo' },
  { rota: 'atlas-3d', titulo: 'Ossos 3D', regiao: 'joelho', palavras: '3D atlas' },
  { rota: 'tornozelo', titulo: 'Tornozelo', regiao: 'tornozelo-pe', palavras: 'Weber Lauge-Hansen sindesmose terço de tubo maléolo' },
  { rota: 'pe-trauma', titulo: 'Pé e tornozelo: trauma', regiao: 'tornozelo-pe', palavras: 'Lisfranc diástase tarsometatarsal cuneiforme 5º metatarso Jones tuberosidade zona' },
  { rota: 'calcaneo', titulo: 'Calcâneo', regiao: 'tornozelo-pe', palavras: 'Böhler Gissane Sanders Essex-Lopresti' },
  { rota: 'pe', titulo: 'Pé com carga', regiao: 'tornozelo-pe', palavras: 'hálux valgo joanete HVA IMA DMAA sesamoides Hardy-Clapham bunionete' },
]
export const ferramenta = (rota: string) => FERRAMENTAS.find((f) => f.rota === rota)

type Linha = [rota: string, caso: string | undefined, titulo: string, chamada: string, miniatura: string, tipo: TipoCaso, grupos: Grupo[], palavras?: string]
const P = 'pronto' as const, POS = 'pos-operatorio' as const, SUA = 'sua-radiografia' as const
/** Ordem de leitura: região, depois a ferramenta (os casos da mesma ferramenta ficam juntos: as setas os percorrem nesta ordem). */
const LINHAS: Linha[] = [
  // ombro
  ['umero-proximal', undefined, 'Úmero proximal', 'AP · placa bloqueada em molde', 'umero-proximal-subcapital-ap.jpg', P, ['fratura']],
  ['umero-proximal', 'placa-pos', 'Úmero: placa', 'Pós-operatório · pontas dos parafusos', 'umero-proximal-placa-pos.jpg', POS, ['fratura']],
  ['clavicula', undefined, 'Clavícula', 'AP · encurtamento e placa', 'clavicula-diafise-ap.jpg', P, ['fratura']],
  ['clavicula', 'panoramica', 'Clavículas lado a lado', 'Sua panorâmica · Lazarides', '', SUA, ['fratura']],
  ['acromioclavicular', undefined, 'Acromioclavicular', 'AP dos dois ombros · Rockwood', 'acromioclavicular-ap.jpg', P, ['fratura']],
  ['ombro', undefined, 'Ombro: acrômio', 'AP · ângulo crítico, índice acromial', 'ombro-ap.jpg', P, ['medida']],
  // cotovelo
  ['cotovelo', undefined, 'Cabeça do rádio', 'AP e perfil · radiocapitelar, Mason', 'cabeca-radio-ap-perfil.jpg', P, ['fratura']],
  ['cotovelo', 'umero-distal', 'Úmero distal', 'AP adulto · dupla placa paralela', '', SUA, ['fratura']],
  ['cotovelo', 'coronoide', 'Coronoide', 'Perfil · Regan e Morrey', 'coronoide-perfil.jpg', P, ['fratura']],
  ['cotovelo', 'monteggia', 'Monteggia', 'AP e perfil · radiocapitelar, Bado', 'monteggia-ap-perfil.jpg', P, ['fratura', 'crianca'], 'Monteggia Bado'],
  ['olecrano', undefined, 'Olécrano', 'Perfil · banda de tensão ou placa', 'olecrano-direito-perfil-pre.jpg', P, ['fratura']],
  ['olecrano', 'banda-pos', 'Olécrano: banda de tensão', 'Pós-operatório · fios e cortical', 'olecrano-banda-tensao-pos.jpg', POS, ['fratura']],
  ['supracondiliana', undefined, 'Supracondiliana', 'Perfil · linha umeral anterior', 'supracondiliana-perfil.jpg', P, ['fratura', 'crianca']],
  ['supracondiliana', 'laterais', 'Supracondiliana com dois fios laterais', 'AP infantil · separação e divergência', '', SUA, ['fratura', 'crianca']],
  ['supracondiliana', 'fios-pos', 'Supracondiliana: fios', 'Pós-operatório · Baumann e fios', 'supracondiliana-fios-pos-ap.jpg', POS, ['fratura', 'crianca']],
  ['supracondiliana', 'ap', 'Supracondiliana AP', 'Sua radiografia · Baumann e fios', '', SUA, ['fratura', 'crianca']],
  // punho e mão
  ['radio-distal', undefined, 'Rádio distal', 'PA e perfil · inclinação, altura, tilt', 'radio-distal-colles-esquerdo-pa.jpg', P, ['fratura']],
  ['escafoide', undefined, 'Escafoide', 'PA · terço do traço e parafuso', 'escafoide-pa.jpg', P, ['fratura']],
  ['escafoide', 'herbert-pos', 'Escafoide: parafuso', 'Pós-operatório · eixo central', 'escafoide-herbert-pos.jpg', POS, ['fratura']],
  ['metacarpo', undefined, 'Colo do 5º metacarpo', 'PA e oblíqua · fios ou placa', 'metacarpo-boxer-pa-obliqua.jpg', P, ['fratura']],
  ['metacarpo', 'fio-pos', 'Metacarpo: fio', 'Pós-operatório · fio e eixo', 'metacarpo-fio-pos.jpg', POS, ['fratura']],
  ['carpo', undefined, 'Carpo no perfil', 'Perfil · escafossemilunar, DISI', 'carpo-perfil.jpg', P, ['medida']],
  ['carpo', 'pa', 'Carpo no PA', 'PA · intervalo, altura do carpo', 'carpo-pa.jpg', P, ['medida'], 'Terry Thomas intervalo escafossemilunar'],
  // coluna
  ['coluna', 'cervical', 'Coluna cervical', 'Perfil · Torg-Pavlov, atlantodental', 'coluna-cervical-perfil.jpg', P, ['medida'], 'cervical Torg Pavlov canal estreito atlantodental ADI atlas dente'],
  ['coluna', undefined, 'Espondilolistese', 'Perfil L5–S1 · Meyerding', 'coluna-listese-perfil.jpg', P, ['medida', 'deformidade']],
  ['coluna', 'cobb', 'Escoliose: Cobb', 'Frontal em pé · quatro pontos', '', SUA, ['deformidade'], 'Cobb escoliose'],
  ['coluna', 'cobb-terminais', 'Cobb · comparar terminais', 'Frontal em pé · três vértebras', '', SUA, ['deformidade'], 'Cobb escoliose inclinação'],
  // pelve e quadril
  ['quadril', 'pelve-1', 'ATQ planejada', 'Pelve AP · molde pronto, offset', 'pelve-ap-normal-1.jpg', P, ['protese']],
  ['quadril', 'real-necrose-pre', 'Necrose da cabeça', 'Pelve AP com esfera · ATQ do zero', 'quadril-real-necrose-pre.jpg', P, ['protese'], 'necrose avascular'],
  ['quadril', 'pelve-2', 'Pelve AP normal', 'ATQ do zero', 'pelve-ap-normal-2.jpg', P, ['protese']],
  ['quadril', 'coxartrose-direita-autor', 'Coxartrose à direita: pré e pós', 'Pelve AP · ATQ e pós-operatório real', 'atq-direita-autor-pre.webp', P, ['protese'], 'coxartrose artrose do quadril ATQ prótese total pós-operatório'],
  ['quadril', 'pos-atq-e', 'ATQ: pós-operatório', 'Offset e comprimento', 'pelve-pos-atq-esquerda.jpg', POS, ['protese']],
  ['transtrocanterica', undefined, 'Transtrocantérica', 'AP · haste ou DHS em molde', 'transtrocanterica-direita-ap.jpg', P, ['fratura']],
  ['transtrocanterica', 'esquerda', 'Transtrocantérica esquerda', 'Pelve AP · haste, lado são como molde', 'transtrocanterica-esquerda-autor-ap.webp', P, ['fratura'], 'haste cefalomedular contralateral'],
  ['transtrocanterica', 'esquerda-pos', 'Transtrocantérica esquerda: pré e pós', 'Pelve AP · haste 11 × 170, planejado × realizado', 'transtroc-esquerda-autor-pre.webp', P, ['fratura'], 'haste cefalomedular Suprimed TAD pós-operatório real planejado realizado'],
  ['transtrocanterica', 'dhs-pos', 'DHS: pós-operatório', 'AP e perfil · TAD', 'transtrocanterica-dhs-pos-ap.jpg', POS, ['fratura'], 'TAD Baumgaertner'],
  ['colo-femur', undefined, 'Colo do fêmur', 'AP e axial · canulados em molde', 'colo-femur-esquerdo-ap.jpg', P, ['fratura']],
  ['colo-femur', 'canulados-pos', 'Canulados: pós-operatório', 'AP · posição dos parafusos', 'colo-femur-canulados-pos-ap.jpg', POS, ['fratura']],
  ['acetabulo', undefined, 'Acetábulo e anel pélvico', 'AP · arco do teto, Letournel', 'acetabulo-fratura-ap.jpg', P, ['fratura']],
  ['acetabulo', 'molde', 'Molde da borda pélvica', 'AP da pelve · placa de reconstrução', '', SUA, ['fratura']],
  ['acetabulo', 'ramo-pubico', 'Fratura do ramo púbico à esquerda', 'Pelve AP · anel pélvico, Young e Burgess', 'ramo-pubico-esquerda-autor-ap.webp', P, ['fratura'], 'ramo púbico isquiopúbico iliopúbico anel pélvico Young e Burgess'],
  ['quadril-adulto', undefined, 'Quadril adulto', 'AP · Wiberg, Tönnis, extrusão', 'quadril-adulto-ap.jpg', P, ['medida']],
  ['quadril-adulto', 'dunn', 'Impacto: ângulo alfa', 'Sua Dunn 45° · Nötzli', '', SUA, ['medida'], 'ângulo alfa Nötzli Dunn came'],
  // quadril infantil
  ['quadril-infantil', undefined, 'Displasia do quadril', 'AP · índice acetabular, Reimers', 'quadril-infantil-ddh-ap.jpg', P, ['crianca']],
  ['quadril-infantil', 'perthes', 'Perthes', 'AP · Herring, Catterall', 'quadril-infantil-perthes-ap.jpg', P, ['crianca'], 'Perthes Legg-Calvé Herring Catterall Waldenström pilar lateral'],
  ['quadril-infantil', 'epifisiolise', 'Epifisiólise', 'Perfil de rã · Southwick. Klein na sua AP bilateral', 'quadril-infantil-epifisiolise.jpg', P, ['crianca'], 'epifisiólise escorregamento Klein Trethowan Southwick'],
  // joelho
  ['joelho', undefined, 'Varo: eixo e ATJ', 'Panorâmica em carga · HKA', 'panoramica-real-varo.jpg', P, ['protese', 'deformidade']],
  ['joelho-curto', undefined, 'Joelho curto', 'AP em carga · ângulos e ATJ', 'joelho-real-ap-carga.jpg', P, ['protese']],
  ['joelho-perfil', undefined, 'Joelho em perfil', 'Altura patelar e slope', 'joelho-real-perfil-cc0.jpg', P, ['medida']],
  ['placa', 'real', 'Planalto lateral', 'Placa e parafusos · com pós real', 'joelho-schatzker2-ap-pre.jpg', P, ['fratura']],
  ['placa', 'afundamento', 'Planalto com afundamento', 'Placa e parafusos', 'joelho-planalto-lateral-afundamento-ap.jpg', P, ['fratura']],
  ['trauma', undefined, 'Planalto: degrau', 'Degrau e alargamento · placa', 'joelho-planalto-lateral-afundamento-ap.jpg', P, ['fratura']],
  // perna e eixo
  ['osteotomia', undefined, 'Osteotomia da tíbia', 'Panorâmica · varo com artrose medial', 'panoramica-real-varo.jpg', P, ['deformidade']],
  ['cora', undefined, 'CORA e Paley', 'Panorâmica · eixos e osteotomia', 'panoramica-real-varo.jpg', P, ['deformidade']],
  ['blount', undefined, 'Blount', 'AP dos joelhos · Drennan', 'blount-ap.jpg', P, ['deformidade', 'crianca']],
  ['diafise', undefined, 'Diáfise do fêmur', 'AP · haste em molde', 'femur-diafise-esquerdo-ap.jpg', P, ['fratura']],
  ['diafise', 'tibia', 'Diáfise da tíbia', 'Sua radiografia · haste em molde', '', SUA, ['fratura'], 'tíbia'],
  // tornozelo e pé
  ['tornozelo', undefined, 'Tornozelo', 'AP · Weber, sindesmose', 'tornozelo-weber-b-direito-ap.jpg', P, ['fratura']],
  ['pe-trauma', 'pilao', 'Pilão tibial', 'Seu AP · degrau, LDTA', '', SUA, ['fratura'], 'pilão plafond Rüedi Allgöwer LDTA'],
  ['pe-trauma', undefined, 'Lisfranc', 'AP · diástase 1º–2º', 'lisfranc-ap.jpg', P, ['fratura']],
  ['pe-trauma', 'quinto', 'Base do 5º metatarso', 'Oblíqua · zonas', 'quinto-metatarso-base-obliqua.jpg', P, ['fratura'], 'Jones zona tuberosidade'],
  ['pe-trauma', 'talus', 'Colo do tálus', 'Sua radiografia · Hawkins', '', SUA, ['fratura'], 'tálus Hawkins Canale'],
  ['calcaneo', undefined, 'Calcâneo', 'Perfil · Böhler e Gissane', 'calcaneo-direito-perfil.jpg', P, ['fratura']],
  ['calcaneo', 'lingua', 'Calcâneo em língua', 'Perfil · molde de Tornetta', '', SUA, ['fratura']],
  ['calcaneo', 'axial', 'Calcâneo axial', 'Sua Harris · largura', '', SUA, ['fratura'], 'Harris axial'],
  ['pe', undefined, 'Hálux valgo', 'AP com carga · HVA, IMA, DMAA', 'pe-halux-valgo-ap.jpg', P, ['deformidade']],
  ['pe', 'perfil', 'Pé em perfil', 'Perfil com carga · Meary, pitch', 'pe-perfil-carga.jpg', P, ['medida'], 'Meary pitch Costa-Bartani'],
  ['pe', 'plano', 'Pé plano', 'Perfil com carga · arco medial', 'pe-plano-perfil.jpg', P, ['deformidade'], 'pé plano Meary Costa-Bartani'],
  ['pe', 'cavo', 'Pé cavo', 'Perfil · Meary, Hibbs', 'pe-cavo-perfil.jpg', P, ['deformidade'], 'pé cavo Meary Hibbs pitch'],
  ['pe', 'retrope', 'AP do retropé', 'Sua radiografia · Kite', '', SUA, ['deformidade'], 'Kite talonavicular retropé'],
]

export const CASOS: Caso[] = LINHAS.map(([rota, caso, titulo, chamada, mini, tipo, grupos, palavras]) => ({
  id: caso ? `${rota}:${caso}` : rota, rota, caso, titulo, chamada, miniatura: mini ? rx(mini) : '', tipo, grupos, palavras,
  regiao: ferramenta(rota)!.regiao,
}))

/** Os casos com radiografia real (prontos e pós-operatórios): a galeria e as setas. */
export const CASOS_PRONTOS = CASOS.filter((c) => c.tipo !== 'sua-radiografia')

/** A vitrine do Início (antes de "Ver todos"): um caso forte de cada região, pré e pós-operatório misturados. */
export const DESTAQUES = ['pe', 'quadril:pelve-1', 'quadril-infantil', 'tornozelo', 'joelho', 'radio-distal', 'transtrocanterica:dhs-pos', 'pe:cavo',
  'placa:real', 'supracondiliana', 'coluna', 'umero-proximal:placa-pos']
/** Os casos prontos na ordem da vitrine: os destaques primeiro, depois o resto na ordem do catálogo. */
export const CASOS_VITRINE = [...DESTAQUES.map((id) => CASOS_PRONTOS.find((c) => c.id === id)!).filter(Boolean), ...CASOS_PRONTOS.filter((c) => !DESTAQUES.includes(c.id))]

/** Telas sem caso de radiografia (ensino e modelos): atalho discreto no Início. */
export const OUTRAS_TELAS: { rota: string; titulo: string; rot: string }[] = [
  { rota: 'aprender', titulo: 'Aprender a ATQ', rot: 'Aprender' },
  { rota: 'glossario', titulo: 'Glossário', rot: 'Glossário' },
  { rota: 'implantes', titulo: 'Estúdio de implantes', rot: 'Implantes' },
  { rota: 'hexapode', titulo: 'Fixador hexápode', rot: 'Hexápode' },
  { rota: 'atlas-3d', titulo: 'Ossos 3D', rot: 'Ossos 3D' },
]

export const hrefCaso = (c: Pick<Caso, 'rota' | 'caso'>) => `#/${c.rota}${c.caso ? `?caso=${c.caso}` : ''}`

/** O endereço da ferramenta sem caso de exemplo: usado depois de "Subir radiografia", para abrir a radiografia da pessoa e nunca um exemplo. */
export const hrefFerramenta = (c: Pick<Caso, 'rota'>) => `#/${c.rota}`

/** A lista "Todas as ferramentas" da folha "O que é?": uma entrada por ferramenta, com o nome da ferramenta (nunca o do caso de exemplo). */
export const ferramentasDaLista = (): Caso[] => FERRAMENTAS.flatMap((f) => {
  const c = CASOS.find((c) => c.rota === f.rota && !c.caso) ?? CASOS.find((c) => c.rota === f.rota)
  return c ? [{ ...c, titulo: f.titulo }] : []
})

/** O caso aberto numa rota: o do parâmetro; sem ele (ou desconhecido), o principal da ferramenta. */
export function casoDe(rota: string, caso?: string): Caso | undefined {
  return CASOS.find((c) => c.rota === rota && c.caso === caso) ?? CASOS.find((c) => c.rota === rota && !c.caso) ?? CASOS.find((c) => c.rota === rota)
}

/** A sequência das setas ‹ › dentro de uma ferramenta: os casos prontos da mesma região, os da ferramenta juntos. */
export function sequencia(atual: Caso): Caso[] {
  return CASOS_PRONTOS.filter((c) => c.regiao === atual.regiao)
}

/** O vizinho (−1 anterior, +1 próximo) na sequência, dando a volta; um caso "sua radiografia" começa da região. */
export function vizinho(atual: Caso, passo: 1 | -1): Caso | undefined {
  const s = sequencia(atual)
  if (!s.length) return undefined
  const i = s.findIndex((c) => c.id === atual.id)
  if (i < 0) return s[passo > 0 ? 0 : s.length - 1]
  return s[(i + passo + s.length) % s.length]
}

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Texto de busca de um caso (sem acento, minúsculo). */
export function chaveBusca(c: Caso): string {
  const f = ferramenta(c.rota)
  return sem(`${c.titulo} ${c.chamada} ${regiao(c.regiao).nome} ${f?.titulo ?? ''} ${c.rota} ${c.tipo === 'pos-operatorio' ? 'pós-operatório pos-op' : ''} ${c.palavras ?? ''} ${!c.caso || c.caso === casoDe(c.rota)?.caso ? f?.palavras ?? '' : ''}`)
}

/**
 * Filtro de texto (todas as palavras, sem acento), com quem tem palavra começando pela busca primeiro e, entre
 * eles, quem tem a busca mais cedo (no título, que abre a chave).
 * Usado pela busca do Início e pela lista da folha "Subir radiografia".
 */
export function filtrar<T>(itens: T[], q: string, chave: (t: T) => string): T[] {
  const partes = sem(q.trim()).split(/\s+/).filter(Boolean)
  if (!partes.length) return itens
  const comeca = (t: string) => Number(!t.split(/[\s()·,.:–-]+/).some((w) => w.startsWith(partes[0])))
  return itens.map((t) => ({ t, k: chave(t) })).filter((x) => partes.every((p) => x.k.includes(p))).sort((a, b) => comeca(a.k) - comeca(b.k) || a.k.indexOf(partes[0]) - b.k.indexOf(partes[0])).map((x) => x.t)
}
export { sem as semAcento }

/**
 * "Subir radiografia": sugere ferramentas pelo nome do arquivo (ex.: "pe-ap-hallux.jpg") e pela última região
 * usada. Devolve até 4 casos, os mais prováveis primeiro. Sem pista, a última região.
 */
const PISTAS: [RegExp, Regiao, string?][] = [
  [/hallux|halux|joanete|bunion/, 'tornozelo-pe', 'pe'], [/calcan/, 'tornozelo-pe', 'calcaneo'], [/tornozel|ankle|maleol/, 'tornozelo-pe', 'tornozelo'],
  [/\bpe\b|foot|pe[-_ ]|metatars|lisfranc/, 'tornozelo-pe'], [/joelho|knee|patel|tibia|planalto/, 'joelho'], [/panoram|membro|eixo|scanogram/, 'perna-eixo'],
  [/quadril|hip|pelve|pelvis|bacia|femur|femoral/, 'pelve-quadril'], [/crianca|infantil|ddh|perthes|pediat/, 'quadril-infantil'],
  [/coluna|spine|lombar|cervical|torac|escolio/, 'coluna'], [/ombro|shoulder|umero|humer|clavic/, 'ombro'], [/cotovelo|elbow|olecr|radio[-_ ]?cab/, 'cotovelo'],
  [/punho|wrist|radio|escaf|scaph|mao|hand|metacarp|carpo/, 'punho-mao'],
]
export function sugerir(nomeArquivo: string, ultimaRegiao?: Regiao | null): Caso[] {
  const n = sem(nomeArquivo)
  const out: Caso[] = []
  const por = (c: Caso) => { if (!out.some((x) => x.rota === c.rota && x.caso === c.caso)) out.push(c) }
  for (const [re, reg, rota] of PISTAS) if (re.test(n)) {
    if (rota) { const c = casoDe(rota); if (c) por(c) }
    CASOS.filter((c) => c.regiao === reg && c.tipo !== 'pos-operatorio').forEach(por)
    break
  }
  if (ultimaRegiao) CASOS.filter((c) => c.regiao === ultimaRegiao && c.tipo !== 'pos-operatorio').forEach(por)
  return out.slice(0, 4)
}

/** As rotas que abrem a radiografia da pessoa (as demais são modelos ou ensino). */
export const ABREM_ARQUIVO = new Set(CASOS.map((c) => c.rota))
