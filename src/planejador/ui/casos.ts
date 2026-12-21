/** Casos padrão do protótipo. Os dois primeiros são radiografias reais CC0 do Wikimedia Commons (Mikael Häggström,
 * consentimento escrito do paciente); os demais são do acervo do OrtoQuestões, sem identificação. */
export interface Caso {
  id: string
  titulo: string
  arquivo: string
  grupo: 'Quadril' | 'Outros (módulos futuros)'
  /** Plano pronto (JSON) para abrir junto. */
  plano?: string
  nota?: string
  /** Radiografia pós-operatória real do mesmo paciente: entra no Conferir (Pós real), sem medir. */
  pos?: string
  /** O que a cirurgia real usou (informado pelo autor), para o "planejado × usado" do Conferir. */
  usado?: { acesso: string; cupula: string; haste: string }
  /** Pós real medido (JSON com um plano sobre a imagem do pós: marcos, cúpula real e escala dela), para o "planejado × realizado". */
  posPlano?: string
  /** O que o pós mostra e o JSON não guarda (anteversão pela elipse, conferências da escala). */
  posNotas?: { anteversao: string; cabeca: string }
}

export const CASOS: Caso[] = [
  { id: 'real-necrose-pre', titulo: 'Radiografia real — necrose da cabeça femoral esquerda (pré-operatório)', arquivo: 'quadril-real-necrose-pre.jpg', grupo: 'Quadril', nota: 'Radiografia real, CC0 (Mikael Häggström, Wikimedia Commons, com consentimento escrito do paciente). Tem esfera de calibração entre as coxas, mas a fonte não informa o diâmetro: digite o valor real na calibração; os milímetros dependem dele.' },
  { id: 'real-atq-pos', titulo: 'Radiografia real — mesma paciente após ATQ esquerda', arquivo: 'quadril-real-atq-pos.jpg', grupo: 'Quadril', nota: 'Radiografia real, CC0 (Mikael Häggström, Wikimedia Commons, com consentimento escrito do paciente). Pós-operatório do caso anterior; sem esfera de calibração visível.' },
  { id: 'pelve-1', titulo: 'Pelve AP normal — ATQ direita planejada', arquivo: 'pelve-ap-normal-1.jpg', grupo: 'Quadril', plano: 'pelve-ap-normal-1.plano.json', nota: 'Planos A e B prontos; escala hipotética (sem esfera).' },
  { id: 'pelve-2', titulo: 'Pelve AP normal (2)', arquivo: 'pelve-ap-normal-2.jpg', grupo: 'Quadril' },
  { id: 'pelve-3', titulo: 'Pelve AP normal (3)', arquivo: 'pelve-ap-normal-3.jpg', grupo: 'Quadril' },
  { id: 'coxartrose-direita-autor', titulo: 'Coxartrose à direita: pré e pós', arquivo: 'atq-direita-autor-pre.webp', grupo: 'Quadril', plano: 'atq-direita-autor.plano.json', pos: 'atq-direita-autor-pos.webp', posPlano: 'atq-direita-autor-pos.plano.json', posNotas: { anteversao: '≈ 8° (Lewinnek) a 11° (Widmer), ±4°', cabeca: '≈ 27 mm medidos (não informado)' }, usado: { acesso: 'posterolateral do quadril direito', cupula: '48 mm, não cimentada (press-fit), 1 parafuso de 30 mm', haste: 'cimentada, tamanho 1, com cimento ósseo' }, nota: 'Radiografias cedidas pelo autor (Tales), uso autorizado. Pré-operatório de coxartrose à direita com pontos de partida e, no Conferir, o pós-operatório real da ATQ para comparar. Escala do pós pela cúpula de 48 mm (0,360 mm/px, ±1%); a do pré transferida pela cabeça femoral esquerda, medida nas duas (40,3 mm; 0,380 mm/px, ±3%).' },
  { id: 'pos-atq-e', titulo: 'Pós-operatório de ATQ esquerda', arquivo: 'pelve-pos-atq-esquerda.jpg', grupo: 'Quadril', nota: 'Bom para conferir offset e discrepância no pós.' },
  { id: 'pos-atq-2', titulo: 'Pós-operatório de ATQ (2)', arquivo: 'pos-atq-2.jpg', grupo: 'Quadril', nota: 'Resolução baixa.' },
  { id: 'quadril-e', titulo: 'Quadril esquerdo AP', arquivo: 'quadril-ap-esquerdo.png', grupo: 'Quadril', nota: 'Unilateral: sem contralateral para comparar.' },
  { id: 'crianca-2', titulo: 'Pelve de criança, 2 anos', arquivo: 'pelve-crianca-2-anos.jpg', grupo: 'Quadril', nota: 'Pediátrica: medidas de ATQ não se aplicam.' },
  { id: 'crianca-6', titulo: 'Pelve de criança, 6 anos', arquivo: 'pelve-crianca-6-anos.jpg', grupo: 'Quadril', nota: 'Pediátrica: medidas de ATQ não se aplicam.' },
  { id: 'joelho-ap', titulo: 'Joelho AP', arquivo: 'joelho-ap.jpg', grupo: 'Outros (módulos futuros)' },
  { id: 'joelho-perfil', titulo: 'Joelho perfil', arquivo: 'joelho-perfil.jpg', grupo: 'Outros (módulos futuros)' },
  { id: 'pe-ap', titulo: 'Pé AP', arquivo: 'pe-ap.jpg', grupo: 'Outros (módulos futuros)' },
  { id: 'pe-perfil', titulo: 'Pé perfil', arquivo: 'pe-perfil.jpg', grupo: 'Outros (módulos futuros)' },
  { id: 'punho-ap', titulo: 'Punho AP', arquivo: 'punho-ap.jpg', grupo: 'Outros (módulos futuros)' },
  { id: 'punho-perfil', titulo: 'Punho perfil', arquivo: 'punho-perfil.jpg', grupo: 'Outros (módulos futuros)' },
  { id: 'punho-7', titulo: 'Punho de criança, 7 anos', arquivo: 'punho-crianca-7-anos.jpg', grupo: 'Outros (módulos futuros)' },
]

export const CASO_PADRAO = 'real-necrose-pre'
