import { GLOSSARIO } from '../casca/verbetes'
import { aj, type ItemAjuda } from './textosAjuda'

// Rótulos curtos que aparecem no visor sem o id da medida. Não usar aproximação por palavras:
// "Cabeça", "Desvio" e "Parafuso" têm significados diferentes de uma ferramenta para outra.
export const LIGACOES: Record<string, [string, Record<string, string>]> = {
  'colo-femur': ['colo-do-femur', {
    Comprimentos: '2.8-comprimento-parafusos', 'Inferior ao calcar': '2.7-parafusos-canulados',
    'Entre parafusos': '2.7-parafusos-canulados', Paralelismo: '2.7-parafusos-canulados',
    'Inferior à cortical': '2.7-parafusos-canulados', 'Maior afastamento': '2.7-parafusos-canulados',
    'Entrada inferior': '2.7-parafusos-canulados',
  }],
  transtrocanterica: ['transtrocanterica', {
    'TAD estimada': '2.1-tad', 'TAD: plano × real': '2.1-tad', 'Ponta-ápice na AP': '2.1-tad',
    'Ampliação perfil ÷ AP': '2.11-escala', Haste: '2.10-haste',
  }],
  placa: ['planalto-tibial', {
    Afundamento: '2.1-afundamento-articular', Alargamento: '2.4-alargamento-planalto',
    'Jangada (C1)': '2.11-parafuso-subcondral', Paralelismo: '2.12-paralelismo-parafuso',
  }],
  clavicula: ['clavicula', { Parafusos: '2.9-comprimento-parafuso' }],
  diafise: ['diafises-haste', {
    'Parafusos de bloqueio': '2.8-bloqueios', Bloqueios: '2.8-bloqueios', Haste: '2.1-comprimento-haste',
  }],
  escafoide: ['escafoide', { 'Parafuso × eixo central': '2.7-parafuso-eixo-central', Parafuso: '2.8-comprimento-parafuso' }],
  metacarpo: ['metacarpos-falanges', { 'Fio × eixo': '2.9-fixacao' }],
  olecrano: ['olecrano', {
    'Fios × eixo da ulna': '2.6-fios-banda-tensao', 'Ponta além da cortical anterior': '2.6-fios-banda-tensao',
    'Ponta × cortical anterior': '2.6-fios-banda-tensao', Furo: '2.7-furo-cerclagem',
  }],
  supracondiliana: ['supracondiliana-infantil', { 'Fios que cruzam o foco': '2.9-fios-foco' }],
  calcaneo: ['calcaneo', { 'Böhler × outro lado': '2.1-bohler', 'Altura × outro lado': '2.3-altura-calcaneo' }],
  'umero-proximal': ['umero-proximal', { 'Parafuso de baixo (calcar)': '2.12-parafuso-subcondral' }],
  'quadril-infantil': ['quadril-infantil', { 'Diferença D − E': 'indice-acetabular' }],
  'joelho-curto': ['planalto-tibial', { Femorotibial: '2.8-femorotibial' }],
}

const EIXOS: Record<string, string> = {
  HKA: 'HKA', 'HKA previsto': 'HKA', 'HKA depois': 'HKA', 'Desvio do eixo': 'MAD', 'Linha de carga': 'WBL',
  mLDFA: 'mLDFA', mMPTA: 'mMPTA', JLCA: 'JLCA', CORA: 'CORA', 'Nível do CORA': 'CORA',
}
const QUADRIL: Record<string, string> = {
  'Offset operado': 'Offset global', 'Offset outro lado': 'Offset global', 'Offset × outro lado': 'Offset global',
  'Diferença de offset': 'Offset global', 'Discrepância final': 'LLD', Discrepância: 'LLD', 'Colo-diáfise': 'CCD', Centro: 'COR',
}

export function ajudaDoCartao(rota: string, rotulo: string): ItemAjuda | undefined {
  const ligacao = LIGACOES[rota]
  if (ligacao) {
    const [arquivo, nomes] = ligacao
    if (nomes[rotulo]) return aj(arquivo, nomes[rotulo])
  }
  const chave = rotulo === 'Escala' ? 'Calibração'
    : rota === 'quadril' ? QUADRIL[rotulo]
    : ['joelho', 'joelho-curto', 'osteotomia', 'cora'].includes(rota) ? EIXOS[rotulo] : undefined
  if (!chave) return
  const v = GLOSSARIO.find(x => x.termo === chave || x.sigla === chave)
  if (!v) return
  const [frase, ...resto] = v.texto.split(/(?<=\.)\s+/)
  return {
    id: 'g-' + v.termo, nome: v.termo, sigla: v.sigla ?? '', oQueE: frase, comoMarcar: '', armadilha: null,
    referencia: v.ref ? { texto: resto.join(' '), fonte: v.ref, conferir: true } : null,
  }
}
