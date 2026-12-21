import { bordasTocadas } from '../../nucleo/qualidadeImagem'
import type { Vec } from '../../nucleo/geometria'
import { ROTULOS, VISTAS, composta, type Incidencia } from './entrega'
import { RADIOGRAFIA } from './radiografia'

export interface DadosImagem {
  ferramenta?: string
  versao?: number
  incidencia?: Incidencia
  escala: 'medida' | 'sem' | 'conferir' | 'dispensada'
  largura: number
  altura: number
  pontos: Vec[]
  inclinacaoPelve?: boolean
}

export interface Revisao {
  corte?: boolean
  rotacao?: boolean
  semMarcador?: boolean
}

const incidencias: Partial<Record<string, Incidencia>> = {
  cotovelo: 'ap-perfil', olecrano: 'perfil', supracondiliana: 'perfil',
  'radio-distal': 'ap-perfil', metacarpo: 'pa-obliqua', carpo: 'perfil',
  coluna: 'perfil', 'colo-femur': 'ap-axial', 'joelho-perfil': 'perfil', calcaneo: 'perfil',
}

// Só os exercícios cujo pedido difere do principal. Canale não tem opção específica no seletor.
const alternativos: Partial<Record<string, [Incidencia, string]>> = {
  'umero-proximal:placa-pos': ['obliqua', 'Oblíqua do úmero proximal com a placa e as pontas dos parafusos'],
  'clavicula:panoramica': ['ap', 'Panorâmica AP com as duas clavículas inteiras'],
  'cotovelo:coronoide': ['perfil', 'Perfil do cotovelo com o coronoide'],
  'supracondiliana:ap': ['ap', 'AP do cotovelo com o úmero distal'],
  'supracondiliana:fios-pos': ['ap', 'AP do cotovelo com o úmero distal e os fios'],
  'metacarpo:fio-pos': ['ap', 'PA da mão com o metacarpo e o fio'],
  'carpo:pa': ['ap', 'PA do punho com o carpo inteiro'],
  'coluna:cervical': ['perfil', 'Perfil da coluna cervical'],
  'coluna:cobb': ['ap', 'PA ou AP da coluna em pé com as vértebras dos dois extremos da curva'],
  'transtrocanterica:dhs-pos': ['ap-perfil', 'AP e perfil do quadril com o DHS e a cabeça femoral'],
  'colo-femur:canulados-pos': ['ap', 'AP do quadril com os parafusos canulados'],
  'quadril-adulto:dunn': ['perfil', 'Perfil de Dunn a 45° do quadril'],
  'quadril-infantil:epifisiolise': ['perfil', 'Perfil de rã já disponível no exame original. Não force a posição do quadril'],
  'diafise:tibia': ['ap', 'AP da tíbia inteira'],
  'pe-trauma:pilao': ['ap', 'AP do tornozelo com o pilão tibial'],
  'pe-trauma:quinto': ['obliqua', 'Oblíqua do pé com a base do quinto metatarso'],
  'pe-trauma:talus': ['nao-sei', 'Perfil do tornozelo ou incidência de Canale do tálus'],
  'calcaneo:axial': ['axial', 'Axial de Harris com o calcâneo inteiro'],
  'pe:perfil': ['perfil', 'Perfil do pé em carga'],
  'pe:plano': ['perfil', 'Perfil do pé em carga'],
  'pe:cavo': ['perfil', 'Perfil do pé em carga'],
  'pe:retrope': ['ap', 'AP do retropé'],
}

/** A lista é a mesma do pedido de abertura da ferramenta principal. AP/PA compartilham a opção frontal. */
export function conferirVista(rota: string, incidencia: Incidencia, ferramenta = rota) {
  const pedida = alternativos[ferramenta]?.[0] ?? incidencias[rota] ?? 'ap'
  if (pedida === 'nao-sei') return incidencia === 'perfil' ? undefined : 'Confirme a incidência no exame original'
  if (incidencia === 'nao-sei') return 'Confirme a incidência'
  if (incidencia === pedida) return
  if (VISTAS[incidencia].every(v => VISTAS[pedida].includes(v))) {
    const falta = VISTAS[pedida].find(v => !VISTAS[incidencia].includes(v))
    if (falta) return `Para completar, falta ${falta === 'ap' ? (rota === 'radio-distal' || rota === 'metacarpo' ? 'PA' : 'AP') : ROTULOS[falta].toLowerCase()}`
  }
  return `${ROTULOS[incidencia]} não corresponde à vista pedida`
}

function orientacao(rota: string): { dica: string; fonte: string; url?: string } {
  if (['quadril', 'transtrocanterica', 'colo-femur', 'quadril-adulto', 'diafise'].includes(rota)) return {
    dica: 'Na AP, compare o perfil dos trocânteres menores quando os dois estiverem visíveis. Se um estiver muito mais aparente, confira a rotação antes de comparar os lados.',
    fonte: 'Mao et al., 2024, fig. 3 · estudo em espécimes', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11415034/',
  }
  if (['joelho-curto', 'placa', 'trauma', 'blount'].includes(rota)) return {
    dica: 'Na AP do joelho, confira a patela centrada e a cabeça da fíbula pouco sobreposta à tíbia. Se houver muita sobreposição, reveja a rotação.',
    fonte: 'Rockwood e Green, cap. 62, seção Radiographs',
  }
  if (rota === 'joelho-perfil') return {
    dica: 'Confira se os côndilos femorais estão sobrepostos no perfil.',
    fonte: 'Rockwood e Green, cap. 62, fig. 62-21',
  }
  if (rota === 'radio-distal') return {
    dica: 'Confira se a PA foi feita em posição neutra e se o perfil é verdadeiro. A rotação do antebraço pode mudar a inclinação medida.',
    fonte: 'Jensen et al., 2021, pp. 182–189',
  }
  if (rota === 'tornozelo') return {
    dica: 'Confirme se a imagem frontal é uma AP ou uma mortalha. Confira a posição do pé. A flexão plantar pode simular alargamento medial.',
    fonte: 'Lampridis et al., 2018, seção Imaging', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5994620/',
  }
  return { dica: 'Confira o lado, a posição e a incidência no exame original antes de usar os pontos.', fonte: 'Pedido da ferramenta' }
}

export function conferirImagem(rota: string, dados: DadosImagem, revisao: Revisao) {
  const { incidencia = 'nao-sei', escala, pontos, largura, altura } = dados
  const alternativa = alternativos[dados.ferramenta ?? rota]
  const vista = conferirVista(rota, incidencia, dados.ferramenta)
  const bordas = bordasTocadas(pontos, largura, altura)
  const par = composta(incidencia)
  const semEscala = escala !== 'medida' && escala !== 'dispensada'
  const alertas: string[] = []
  if (bordas.length) alertas.push(`Marcação na borda ${bordas.join(' e ')}. Confira se a imagem cortou o osso`)
  if (revisao.corte) alertas.push('Falta parte da anatomia. Confira o arquivo original sem recorte')
  if (dados.inclinacaoPelve) alertas.push('Linha interlágrimas inclinada. Confira a posição da pelve e os dois pontos')
  if (revisao.rotacao) alertas.push('Rotação ou vista duvidosa. Reveja a posição antes de interpretar as medidas')
  if (revisao.semMarcador && semEscala) alertas.push('Sem marcador. Não use uma dimensão presumida como medida real')
  if (vista) alertas.push(vista)
  if (semEscala) alertas.push(escala === 'conferir' ? 'Confira a origem da escala antes de usar milímetros' : 'Sem escala medida')
  if (par && escala !== 'dispensada') alertas.push('Cada vista precisa de escala própria')
  const pedido = [alternativa?.[1] ?? RADIOGRAFIA[rota], 'Inclua as referências ósseas inteiras e o marcador de lado']
  if (semEscala) pedido.push('Para medir em milímetros, inclua uma referência de tamanho conhecido no plano do osso em cada vista')
  return { alertas, pedido: pedido.join('. ') + '.', semEscala, ...orientacao(alternativa ? dados.ferramenta ?? rota : rota) }
}
