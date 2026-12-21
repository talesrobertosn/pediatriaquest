/** Uma referência por grandeza, técnica e unidade. Não use o texto de uma nota como fonte. */
import { REFERENCIAS_QUADRIL_INFANTIL } from '../../nucleo/quadrilInfantil'
import { avaliarLinha, fonteCurta, lerLinhas, regua, tecnicaDistinta } from './avaliar'
import { MONTAGEM_CANULADOS } from '../../nucleo/coloFemur'
import { FONTE_PHILOS } from '../../nucleo/philos'
import { placasOlecrano } from '../../nucleo/implantes/placasOlecrano'
import { placasTibiais } from '../../nucleo/implantes/placasPlanalto'
import { LAUDOS, laudoDe } from './dados'

export interface EntradaReferencia {
  ref?: string
  fonte?: string
  id?: string | null
  faixa?: string
  ajuda?: { id: string }
  val?: string
  un?: string
  nota?: string
  rot?: unknown
  valorExato?: number
}
export interface Referencia {
  texto: string
  fonte?: string
  estado?: 'normal' | 'limitrofe' | 'alterado'
  barra?: { inicio: number; fim: number; valor: number }
  aviso?: string
}
export const SEM_REFERENCIA = 'referência: sem fonte cadastrada'
const sem: Referencia = { texto: SEM_REFERENCIA }
const calibrar = 'Calibre para comparar.'

// O livro pode descrever a técnica sem sustentar os cortes numéricos usados pelo modelo.
// Sem respaldo para o intervalo, mantemos o dado medido e registramos a pendência no N18.
const pendentes = new Set([
  'arco-teto', 'sinfise', 'desvio-vertical', 'drennan', '2.5-angulacao-dorsal',
  '2.2-desvio-foco', '2.1-acd', '2.4-desvio-tuberculo-maior', '2.5-desvio-tuberculo-menor',
  '2.3-extensao-afundamento', '2.6-gap-articular', 'extrusao', 'klein',
  '2.6-rotacao', '2.4-desvio-angular', '2.5-encurtamento', '2.7-translacao-cortical',
  '2.1-angulacao-colo-metacarpo', '2.2-angulacao-diafise-metacarpo',
  'alinhamento-segundo', 'desvio-quinto', '2.1-afundamento-articular',
])
// Nem sempre a primeira fonte do JSON é a que traz o intervalo.
const preferir: Record<string, string> = {
  '2.1-inclinacao-radial': 'rwa10-43-1826', '2.4-tilt-volar': 'rwa10-43-1826',
  '2.3-variancia-ulnar': 'sizinio5-51-3008',
  '2.1-tad': 'rwa10-54-2719',
}
// Valores pontuais ou técnica diferente: sem régua e sem extrapolar um intervalo.
const pontuais: Record<string, string> = {
  mpta: '87°', '2.7-mpta': '87°', mldfa: '87°', ldta: '90°',
  dmaa: 'até 10°',
  'distancia-cc': '11 a 13 mm em média', 'espaco-ac': '1 a 3 mm',
  '2.7-gota-de-lagrima': 'cerca de 70° no perfil',
  '2.3-variancia-ulnar': 'neutra em 61% dos casos. Compare com o outro lado',
}
// Suporta tanto laudos carregados no início quanto módulos carregados por rota.
// Sem a rota, só aceitamos identificadores inequívocos.
// Um identificador repetido continua ambíguo mesmo quando só um dos seus laudos foi aberto.
// O teste de rotas confere esta lista contra todos os arquivos, sem incluí-los no pacote inicial.
export const IDS_COMPARTILHADOS = new Set([
  '2.9-comprimento-parafuso', '2.2-umero-ulnar', '2.4-linha-umeral-anterior', 'mldfa', 'mpta',
])
function porIdUnico(id: string) {
  if (IDS_COMPARTILHADOS.has(id)) return null
  const candidatos = Object.values(LAUDOS).filter(d => Object.prototype.hasOwnProperty.call(d.medidas, id))
  return candidatos.length === 1 ? candidatos[0] : null
}

/** O marcador acompanha valores fora do intervalo sem extrapolar a largura do cartão. */
function barra(x: number, a: number | null, b: number | null, min?: number, max?: number) {
  const de = a ?? x, ate = b ?? x
  const folga = Math.max(1, (ate - de) / 2)
  const piso = Math.min(x, min ?? de - folga), teto = Math.max(x, max ?? ate + folga)
  const pct = (v: number) => Math.max(0, Math.min(100, 100 * (v - piso) / (teto - piso)))
  return { inicio: a === null ? 0 : pct(a), fim: b === null ? 100 : pct(b), valor: pct(x) }
}

function localizar(chave: string, m: EntradaReferencia) {
  const rot = typeof m.rot === 'string' ? m.rot : ''
  const dados = Object.prototype.hasOwnProperty.call(LAUDOS, chave) ? LAUDOS[chave] : laudoDe(chave)
  const id = m.faixa ?? m.id ?? m.ajuda?.id
  if (dados?.medidas) {
    if (id && Object.prototype.hasOwnProperty.call(dados.medidas, id) && !dados.medidas[id].soRotulos) return { dados, id }
    // Respeita também soRotulos (p. ex., comprimento não é encurtamento).
    const linha = lerLinhas(dados, [{ id, rot, val: m.val || 'consulta', un: m.un }])[0]
    if (linha?.id) return { dados, id: linha.id }
    if (id && dados.medidas[id]) return null
  }
  const unico = id && porIdUnico(id)
  return unico && id && !unico.medidas[id].soRotulos && (!dados || chave === 'pe') ? { dados: unico, id } : null
}

/** O glossário e a medida ativa respeitam as mesmas restrições de técnica. */
export function bloquearFaixaDaAjuda(id: string | null | undefined, rot: string): boolean {
  return !!id && (pendentes.has(id) || tecnicaDistinta(id, rot) || id === '2.9-inclinacao-talar')
}

/** Consulta sem valor (ajuda, inventário) também devolve a faixa, sem atribuir um veredito. */
export function referenciaMedida(chave: string, m: EntradaReferencia, exemplo = false): Referencia {
  const id = m.faixa ?? m.id ?? m.ajuda?.id
  if (id && (id === '__proto__' || id in Object.prototype)) return sem
  const rot = typeof m.rot === 'string' ? m.rot : ''
  // Uma ajuda ou fonte de outra técnica não pode criar um veredito para esta incidência.
  if (bloquearFaixaDaAjuda(id, rot)) return sem
  if (chave.split(':')[0] === 'planalto-tibial' && m.un === 'mm') {
    if (id === 'degrau-lateral-confirmado' && rot === 'Degrau no traço' && !exemplo) return {
      texto: 'Degrau acima de 3 mm na fratura isolada do côndilo lateral. Alargamento condilar não avaliado',
      fonte: 'Honkonen, 1994, p. 199', aviso: 'Critério histórico. Confira o alinhamento, a estabilidade e a TC.',
    }
    if (id === 'fenda-planalto-ap') return {
      texto: 'Separação paralela à superfície. Projeção descritiva na AP, sem limite clínico',
      fonte: 'Vaartjes et al., 2022, figura 1, método original na TC',
    }
    if (id === 'transbordamento-planalto-ap') return {
      texto: 'Bordas laterais da tíbia e do fêmur na AP. Alargamento condilar não avaliado',
      fonte: 'Johannsen et al., 2018, p. 688 e Tucker et al., 2024, tabelas 2 e 4',
    }
  }
  if (id === '2.6-cortical-medial' && (!m.un || m.un === 'mm')) return {
    texto: 'Distância sem direção. Confira o apoio medial na AP e o contato anterior no perfil',
    fonte: 'Mao et al., 2019, figuras 1 e 2. Conferir.',
  }
  if (id === 'descoberta-tn' && m.un === '%') return {
    texto: '10 a 30% no adulto. Projeção medial, conferir',
    fonte: 'Polichetti et al., 2023, p. 3 do PDF, figura 3',
  }
  if (!m.un || m.un === '°') {
    if (id === 'cobertura-tn') return {
      texto: 'abaixo de 7° no adulto. Conferir a AP com carga',
      fonte: 'Polichetti et al., 2023, p. 3 do PDF, figura 2',
    }
    if (id === 'hibbs') return {
      texto: 'abaixo de 30° na tela, equivalente a mais de 150° no livro. Conferir a convenção',
      fonte: 'Tachdjian 6ª, p. 759',
    }
    if (id === 'costa-bartani') return {
      texto: 'média de 125,5° (DP 5,9°) nos controles juvenis, sem corte isolado',
      fonte: 'Hamel et al., 2020, p. 5 do PDF, tabela 2',
    }
    if (id === 'declinacao-talus') return {
      texto: 'média pediátrica de 26,5° (DP 5,3°) com o solo real. Apoio estimado, conferir',
      fonte: 'Tachdjian 6ª, p. 697',
    }
  }
  if (id === 'parafusos-segunda-imagem') {
    if (m.un !== 'mm' || !['umero-proximal', 'olecrano'].includes(chave.split(':')[0])) return sem
    return {
      texto: 'Larguras na segunda imagem com calibração própria em mm. Estimativa pela tabela genérica',
      fonte: 'regra do modelo, sem fonte',
      aviso: 'Conferir cada trajeto e a compatibilidade com a placa.',
    }
  }
  if (id === 'parede-31a3') return {
    texto: 'O corte da espessura da parede lateral não se aplica ao padrão 31A3',
    fonte: 'Ratanakornphan et al., 2024, figura 1 e tabela 1. Conferir.',
  }
  if (id === 'tad-estimada' && (!m.un || m.un === 'mm')) return {
    texto: 'Perfil simulado. Meça AP e perfil para avaliar a TAD.',
    fonte: 'Rockwood e Green 10ª ed., p. 2719 do PDF',
    aviso: 'Perfil suposto. Estimativa do modelo, sem fonte para comparação. Conferir.',
  }
  if (id === '2.1-tad' && (exemplo || (m.un && m.un !== 'mm'))) return {
    texto: 'Calibre para comparar a soma de AP e perfil em milímetros',
    fonte: 'Rockwood e Green 10ª ed., p. 2719 do PDF',
  }
  if (id === '2.4-tilt-posterior' && (!m.un || m.un === '°')) return {
    texto: 'Estimativa sem escala própria do perfil. Conferir a técnica',
    fonte: 'Palm et al., 2009, fig. 1. Rockwood e Green 10ª ed., p. 2640 do PDF.',
  }
  if (id === 'palm-orientacao-pendente') return {
    texto: 'confirme a orientação anterior e posterior antes de comparar com o perfil',
    fonte: 'Rockwood e Green 10ª ed., p. 2640 do PDF',
    aviso: 'Conferir a técnica. Sem interpretação do sentido da inclinação.',
  }
  if (!m.un || m.un === 'mm') {
    if (id === '2.1-espaco-medial') return {
      texto: 'Compare com o espaço superior. Confira a rotação e a carga. A imagem comum não avalia o estresse',
      fonte: 'Guild et al., 2025, método 2. Rockwood e Green 10ª ed., p. 3309 do PDF.',
      aviso: exemplo ? calibrar : 'Sem corte isolado de instabilidade. Conferir.',
    }
    if (id === 'tibiofibular-nivel-pendente') return {
      texto: 'Confira o nível de 10 mm acima do plafond antes de comparar',
      fonte: 'Rockwood e Green 10ª ed., p. 3314 do PDF',
      aviso: exemplo ? calibrar : 'Tolerância de 7 a 13 mm é regra do modelo, sem fonte. Conferir.',
    }
    if (id === '2.4-sobreposicao-tibiofibular') return {
      texto: 'Na AP, acima de cerca de 6 mm ou 42% da largura da fíbula. Na mortalha, acima de 1 mm',
      fonte: 'Harper e Keller, 1989, p. 156, em 12 peças anatômicas',
      aviso: exemplo ? calibrar : 'Confira a incidência e a rotação. Sem classificação automática.',
    }
    if (id === '2.7-comprimento-fibula') return {
      texto: 'Ponta da fíbula em média 2,57 mm proximal ao processo lateral do tálus em 66 mortalhas com carga',
      fonte: 'Panchbhavi et al., 2018, p. 91',
      aviso: exemplo ? calibrar : 'Média observada, sem corte de encurtamento. Conferir.',
    }
  }
  if (id === '2.5-angulo-talocrural') {
    if ((m.un && m.un !== '°') || /paralel/i.test(rot)) return sem
    return {
      texto: 'cerca de 83° pela perpendicular ao plafond. Compare os lados na mesma incidência',
      fonte: 'Rockwood e Green 10ª ed., tabela 65-2, p. 3304 do PDF',
      aviso: 'Na mortalha, Rolfe et al., p. 104, observaram média de 78,5° em 50 tornozelos. Sem corte de normalidade. Conferir.',
    }
  }
  if (m.ref?.trim() && m.fonte?.trim()) return { texto: m.ref, fonte: m.fonte, aviso: exemplo && m.un === 'mm' ? calibrar : undefined }
  const catalogo = referenciaImplante(chave, rot, m)
  if (catalogo) return catalogo
  if (chave.split(':')[0] === 'umero-proximal' && (!m.un || m.un === 'mm')) {
    if (id === 'philos' || id === 'philos-long' || /^DePuy Synthes · PHILOS( Long)? 3,5$/.test(rot)) return {
      texto: id === 'philos-long' || rot.includes('Long') ? '160, 196, 232 ou 268 mm' : '90 ou 114 mm',
      fonte: FONTE_PHILOS,
    }
    if (rot === 'Placa × tubérculo maior' && m.un === 'mm' && !id) return {
      texto: 'topo da placa pelo menos 5 mm abaixo do tubérculo maior',
      fonte: 'Rockwood e Green 10ª ed., p. 1369 do PDF, conferir',
      aviso: exemplo ? calibrar : undefined,
    }
  }
  const val = m.val?.trim() ?? ''
  const x = Number.isFinite(m.valorExato) ? m.valorExato! : val && val !== '—' ? Number(val.replace('−', '-').replace(',', '.').replace(/°$/, '')) : NaN
  const faixa = (a: number, b: number, texto: string, fonte: string, estado = x >= a && x <= b): Referencia => ({
    texto, fonte, ...(Number.isFinite(x) ? { estado: estado ? 'normal' : 'alterado', barra: barra(x, a, b) } : {}),
  })
  if (id === 'atq-discrepancia' || (id === 'discrepancia' && laudoDe(chave)?.ferramenta === 'atq')) {
    const texto = 'diferença em módulo abaixo de 1 cm, em geral bem tolerada'
    const fonte = 'Campbell 15ª ed., p. 268'
    if (exemplo || (m.un && m.un !== 'mm')) return { texto, fonte, aviso: calibrar }
    return faixa(-10, 10, texto, fonte, Math.abs(x) < 10)
  }
  // No cartão o ângulo é interno. No laudo é o desvio em relação a 180°.
  if (id === 'atq-colo' || id === 'ccd' || id === '2.4-ccd' || id === '2.5-ccd') {
    if (m.un && m.un !== '°') return sem
    if (id === '2.4-ccd' || id === '2.5-ccd') return {
      texto: 'cerca de 125° como valor típico. Compare com o outro lado',
      fonte: 'Rockwood e Green 10ª ed., p. 2581 do PDF',
      aviso: 'Média brasileira de 130,9° (DP 6,7°) em Torquato et al., 2016, p. 327, tabela 1. Conferir.',
    }
    return { texto: 'média brasileira de 130,9° (DP 6,7°). Compare com o outro lado',
      fonte: 'Torquato et al., 2016, p. 327, tabela 1. Tachdjian, p. 850, cita 135° como valor anatômico.' }
  }
  if ((id === 'hka-interno' || id === 'csa') && m.un && m.un !== '°') return sem
  if (id === 'csa') return faixa(30, 35, '30 a 35° na AP verdadeira (artigos)', 'PMC7732781 e PMC10931389. Campbell 15ª ed., p. 2456, descreve o aumento de carga acima de 35°. Limite inferior de 30° sem fonte nos livros, conferir.')
  if (id === 'hka-interno') return faixa(179, 180, '179 a 180° · reto a 1° de varo', 'Tachdjian, p. 852')
  const alvo = localizar(chave, m)
  if (!alvo) return sem
  const { dados, id: codigo } = alvo
  const def = dados.medidas[codigo]
  if (dados.ferramenta === 'cora') {
    // O intervalo do estudo em adultos é diferente da referência pontual pediátrica.
    if (codigo === 'mldfa' || codigo === 'mpta') {
      if (m.un && m.un !== '°') return sem
      return faixa(85, 90, '85 a 90° em adultos com varo', 'Feucht et al., 2021, p. 3300. Tachdjian, 6ª ed., p. 852, cita 87°. Conferir.')
    }
    if (codigo === 'regra-paley') return {
      texto: 'Geometria da dobradiça em relação à bissetriz e ao corte',
      fonte: 'Rockwood e Green, 10ª ed., figura 31-17, p. 1063 do PDF. Conferir.',
    }
  }
  // Tachdjian apresenta médias e cita um limite geral nos primeiros anos.
  // Sem idade, sexo e população, esse limite não autoriza graduar a displasia.
  if (codigo === 'indice-acetabular') {
    if (m.un && m.un !== '°') return sem
    const medias = REFERENCIAS_QUADRIL_INFANTIL.indiceAcetabularGraus.faixas
    return {
      texto: 'Médias de ' + medias.map(f => String(f.media).replace('.', ',') + '° ' + f.idade).join(', '),
      fonte: medias[0].fonte,
      aviso: 'Limite geral de 30° nos primeiros anos. Confira idade, sexo, lado e população.',
    }
  }
  if (pendentes.has(codigo)) return sem
  const normal = def.faixas.find(f => f.status === 'normal')
  const ref = dados.fontes[preferir[codigo]] ?? def.fontes?.map(k => dados.fontes[k]).find(f => f && (f.pagLivro || f.pagPdf))
  if (!normal || def.semFonteLocal || !ref || !(ref.pagLivro || ref.pagPdf)) return sem
  if (dados.ferramenta === 'patela' && !m.un?.trim()) {
    if (codigo === 'blackburne-peel') return {
      texto: '0,54 a 1,06 em flexão acima de 30°',
      fonte: 'Blackburne e Peel, 1977, p. 241–242. Sizínio 5ª ed., p. 1177 do PDF, cita 0,8 como valor típico. Conferir.',
    }
    if (codigo === 'insall-salvati') return {
      texto: '0,8 a 1,2',
      fonte: 'Insall e Salvati, 1971, p. 101–104. Sizínio 5ª ed., p. 1177 do PDF, descreve 0,8 a 1 no adulto. Conferir.',
    }
    if (codigo === 'caton-deschamps') return {
      texto: '0,8 a 1,2',
      fonte: 'Sizínio 5ª ed., p. 1178 do PDF. Entre 0,6 e menos de 0,8 há divergência com Caton et al., 1982, p. 317–325. Conferir.',
    }
  }
  const fonteBase = fonteCurta(ref) + (ref.pagLivro ? '' : ', p. ' + ref.pagPdf + ' do PDF') +
    (ref.apoia?.includes('página inferida') ? ' (página inferida, conferir)' : '')
  // As faixas do calcâneo divergem. O cartão mantém a origem de cada uma.
  const fonte = codigo === '2.3-pauwels' ? fonteBase + '. Técnica modificada, perpendicular à diáfise. Shen et al., 2016, figura 2c. Conferir.'
    : codigo === '2.3-espaco-tibiofibular' ? fonteBase + '. Harper e Keller, 1989, p. 156, descrevem cerca de 6 mm em 12 peças. O valor isolado não exclui lesão. Conferir.'
    : codigo === '2.5-lwt' ? 'Ratanakornphan et al., 2024, figura 1 e tabela 1. Aplicável a 31A1 e 31A2. Conferir.'
    : codigo === '2.1-tad' ? fonteBase + '. Baumgaertner et al., 1995, p. 1058. AP e perfil calibrados.'
    : codigo === '2.1-bohler' ? fonteBase + '. Greenspan 6ª ed., p. 707 do PDF, descreve 20 a 40°. Conferir.'
    : codigo === '2.2-gissane' ? fonteBase + '. Ver também p. 707 do PDF. Conferir.'
    : fonteBase
  const texto = pontuais[codigo] ?? def.faixas.filter(f => f.status === 'normal').map(f => f.texto).join(' ou ')
  const un = m.un?.trim() || def.unidade || ''
  if (def.unidade === 'mm' && (exemplo || /di[âa]m/.test(un))) return { texto, fonte, aviso: calibrar }
  if (def.unidade && un !== def.unidade && !un.startsWith(def.unidade + ' ')) return sem
  if (codigo === '2.3-espaco-tibiofibular' && m.nota?.includes('fora de')) return { texto, fonte, aviso: 'Confira a altura da medida antes de comparar.' }
  if (pontuais[codigo] || !val || val === '—') return { texto, fonte }
  const l = avaliarLinha({ rot: def.nome, val, valorExato: m.valorExato, un, nota: m.nota, id: codigo }, def)
  if (l.status === 'sem-referencia' || def.faixas.filter(f => f.status === 'normal').length > 1) return { texto, fonte }
  const escala = regua(def, l.num)
  return { texto, fonte, estado: l.status, barra: escala && l.num !== null ? barra(l.num, normal.de, normal.ate, escala.min, escala.max) : undefined }
}

/** Catálogos de implantes. Valores nominais, sem veredito de normalidade.
 * O mesmo rótulo em outra rota, e os tamanhos genéricos, não herdam essas fontes. */
function referenciaImplante(chave: string, rot: string, m: EntradaReferencia): Referencia | undefined {
  const rota = chave.split(':')[0]
  const id = m.faixa ?? m.id
  const aptus = (texto: string, pagina: number) => ({ texto, fonte: 'Medartis APTUS, catálogo, p. ' + pagina })
  if (rota === 'olecrano') {
    const placa = placasOlecrano.find(p => p.codigo === id || (rot === 'Placa dorsal' && m.nota?.split(' ')[0] === p.codigo))
    if (placa) return aptus(placa.codigo + ', ' + placa.comprimento + ' mm, ' + placa.furos + ' furos', placa.pagina)
  }
  if (rota === 'planalto-tibial' || rota === 'placa' || rota === 'trauma') {
    const placa = placasTibiais.find(p => 'traulocking-' + p.codigo === id)
    if (placa) return {
      texto: placa.codigo + ', ' + placa.comprimentoMm + ' mm, ' + placa.furos + ' furos',
      fonte: 'Traumédica, catálogo, p. ' + placa.linha.pagina + ', instruções de uso, p. 43',
    }
  }
  if (rota === 'colo-femur' && id === 'montagem-canulados') {
    return { texto: 'Um inferior e dois superiores em triângulo invertido', fonte: MONTAGEM_CANULADOS.fonte }
  }
  if (rota === 'radio-distal') {
    if (id === 'limite-agua-volar') return {
      texto: 'Limite marcado no perfil. A borda articular é outra referência',
      fonte: 'Campbell 15ª ed., p. 2830 e Green 7ª ed., PDF p. 704, conferir',
    }
    if (id === 'aptus-volar-parafuso') return aptus('Ø 2,5 mm, 8 a 34 mm', 42)
    if (id === 'aptus-adaptive' || /^Placa volar · Medartis APTUS 2,5 TriLock Adaptive II/.test(rot)) return aptus('23 × 50 mm', 45)
    if (id === 'aptus-fpl' || /^Placa volar · Medartis APTUS 2,5 TriLock FPL/.test(rot)) return aptus('25 × 50 mm', 44)
    if (/^(Direita|Esquerda) · largura × comprimento$/.test(rot) && m.un === 'mm') {
      if (m.val?.replace(/^≈\s*/, '') === '23 × 50') return aptus('Adaptive II, 23 × 50 mm', 45)
      if (m.val?.replace(/^≈\s*/, '') === '25 × 50') return aptus('FPL, 25 × 50 mm', 44)
    }
  }
  if (rota === 'clavicula') {
    if (id === 'aptus-clavicula' || /^Medartis APTUS 2,8/.test(rot) || /^Placa superior · [68] furos$/.test(rot)) {
      return aptus('6 furos, 84 mm. 8 furos, 103, 104 ou 106 mm conforme a curvatura', 108)
    }
    if (id === 'aptus-parafuso' || rot === 'Parafusos Ø 2,8') return aptus('8 a 36 mm em passos de 2 mm', 105)
  }
  if (rota === 'tornozelo') {
    if (id === 'aptus-fibula' || /^Medartis TriLock A-4954\.5[12]$/.test(rot)) return aptus('93 × 23 mm, 14 furos', 132)
    if (id === 'tubular-fibula' || /^Traumédica 0801(0[5-9]|1[0-2])$/.test(rot)) return { texto: '5 a 12 furos', fonte: 'Traumédica, instruções de uso, p. 1' }
  }
  if (rota === 'transtrocanterica') {
    if (id === 'hpf2-bloqueio') return { texto: 'Ø 4,5 mm, 30 a 80 mm em passos de 5 mm', fonte: 'Traumédica, catálogo HPF2, p. 9' }
    if (id === 'hpf2-cefalico') return { texto: '80 a 130 mm em passos de 5 mm, rosca de 20 mm', fonte: 'Traumédica, catálogo HPF2, p. 9' }
    if (id === 'dhs-cefalico') return { texto: '50 a 105 mm em passos de 5 mm, rosca de 20 ou 30 mm', fonte: 'Traumédica, catálogo DHS, p. 8–9' }
    if (id === 'hpf2' || (rot === 'Haste' && /^HPF2/.test(m.nota ?? ''))) return { texto: '170 mm, Ø 10, 11 ou 12 mm, 130°', fonte: 'Traumédica, catálogo HPF2, p. 5' }
    if (id === 'dhs-502' || (rot === 'Placa DHS' && /^Placa tubo DHS/.test(m.nota ?? ''))) return { texto: 'série 502, 135°, 62 a 442 mm conforme os furos', fonte: 'Traumédica, catálogo DHS, p. 5' }
  }
  return undefined
}

export function textoReferencia(chave: string, m: EntradaReferencia, exemplo = false): string {
  const r = referenciaMedida(chave, m, exemplo)
  return r.fonte ? `referência: ${r.texto} (${r.fonte})${r.aviso ? ' · ' + r.aviso : ''}` : SEM_REFERENCIA
}
