import { useState } from 'react'
import type { EstadoCoruja } from '../biblioteca/sala/CorujaPixel'

/**
 * O topo da seção de vídeos muda a cada visita (pedido do Tales, 01/12/2026: "cada vez que o usuário entre na página
 * ela está de maneira diferente", como na página inicial): a cena pintada, a frase e a coruja (pose e lugar). A luz da
 * cena segue a hora do dia sozinha; trocar manhã, tarde e noite à mão é só do administrador.
 * O sorteio evita repetir o da visita anterior (guardado só neste aparelho, sem ir para a nuvem).
 */

/** Cenas do topo (public/pixel/<cena>-<período>(-960).webp, 1440 x 600). */
export const CENAS_TOPO = [
  { cena: 'inicio/cena-observatorio', nome: 'o observatório' },
  { cena: 'inicio/cena-cais', nome: 'o cais' },
  { cena: 'inicio/cena-vale', nome: 'o vale' },
  { cena: 'inicio/cena-praca', nome: 'a praça' },
  { cena: 'inicio/cena-forja', nome: 'a forja' },
  { cena: 'inicio/cena-abrigo', nome: 'o abrigo' },
] as const

/** Título e linha de apoio do topo. Nunca "aula": a seção é "Vídeos". */
export const FRASES_TOPO: { titulo: string; apoio: string }[] = [
  { titulo: 'O vídeo que continua no treino', apoio: 'Cada capítulo termina numa **questão real da prova**. Assista no ritmo do plantão e retome do ponto em que parou.' },
  { titulo: 'O tema inteiro, com a prova junto', apoio: 'Os vídeos percorrem o assunto **pelas questões que caíram**, capítulo por capítulo, e levam direto ao resumo.' },
  { titulo: 'Entre um plantão e outro', apoio: 'Capítulos curtos, **o ponto exato em que você parou** guardado e as questões do tema a um toque.' },
  { titulo: 'Assista, responda, leia', apoio: 'O vídeo explica, a **questão do capítulo** confere e o resumo da Biblioteca aprofunda. Tudo na mesma página.' },
  { titulo: 'A prova, explicada em capítulos', apoio: 'Cada vídeo nasce dos resumos do Orto Questões e **termina nas questões que caem** no TEOT e no TARO.' },
  { titulo: 'Revise o tema antes de treinar', apoio: 'Um vídeo para pegar o fio, **as questões do tema** para fixar e o resumo para fechar as lacunas.' },
]

/**
 * A coruja do topo: pose e lugar na cena, sempre à direita (no computador o texto ocupa a esquerda). `lugar` é o chão,
 * o meio ou o céu da cena; `virada` espelha o desenho; `fala` é o balãozinho (vazio para nenhum).
 */
export interface CorujaTopo { estado: EstadoCoruja; lugar: 'chao' | 'meio' | 'ceu'; virada: boolean; fala: string }
export const CORUJAS_TOPO: CorujaTopo[] = [
  { estado: 'pipoca', lugar: 'chao', virada: false, fala: 'Trouxe pipoca.' },
  { estado: 'fones', lugar: 'chao', virada: true, fala: 'Com fone, nem o plantão atrapalha.' },
  { estado: 'anotando', lugar: 'chao', virada: false, fala: 'Anotei o que cai.' },
  { estado: 'claquete', lugar: 'chao', virada: false, fala: 'Gravando o próximo.' },
  { estado: 'assistindo', lugar: 'chao', virada: true, fala: 'Já está passando.' },
  { estado: 'cafe', lugar: 'chao', virada: true, fala: 'Café e um capítulo.' },
  { estado: 'livro', lugar: 'chao', virada: false, fala: 'O resumo está aqui.' },
  { estado: 'pensando', lugar: 'meio', virada: false, fala: 'Qual cai mais?' },
  { estado: 'voando', lugar: 'ceu', virada: true, fala: '' },
  { estado: 'capelo', lugar: 'chao', virada: true, fala: 'Rumo à prova.' },
  { estado: 'piscando', lugar: 'chao', virada: false, fala: '' },
  { estado: 'olhando', lugar: 'meio', virada: true, fala: '' },
]

/** Poses da coruja nos painéis da página do vídeo (sem as que pedem céu). */
export const CORUJAS_PAINEL: EstadoCoruja[] = ['anotando', 'livro', 'pipoca', 'piscando', 'cafe', 'fones']

const CHAVE = 'oq-videos-sorteio'

function lerUltimo(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, number> } catch { return {} }
}

/** Sorteia um índice de 0 a n-1 diferente do da visita anterior (para `nome`) e guarda o novo. */
export function sortear(nome: string, n: number, aleatorio = Math.random): number {
  if (n <= 1) return 0
  const ultimo = lerUltimo()
  const antes = ultimo[nome]
  let i = Math.floor(aleatorio() * (n - 1))
  if (typeof antes === 'number' && antes >= 0 && antes < n) { if (i >= antes) i++ } else i = Math.floor(aleatorio() * n)
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...ultimo, [nome]: i })) } catch { /* vale só nesta visita */ }
  return i
}

/** O sorteio da visita: fixo enquanto a página está aberta. */
export function usarSorteio<T>(nome: string, lista: readonly T[]): T {
  const [i] = useState(() => sortear(nome, lista.length))
  return lista[i]
}

/**
 * O "Experimente:" da busca (Tales, 02/12/2026: "não ficar sempre o mesmo", um fluxo). Cada vídeo no ar tem termos que
 * a busca acha nas falas ou nos capítulos dele; a cada visita saem 4, um de cada vídeo por vez a partir do último
 * postado, evitando os da visita anterior. Vídeo novo sem lista aqui entra com o começo do título.
 * O teste (fixtures/testar_videoaulas.mjs) confere que cada termo acha alguma coisa na busca.
 */
export const SUGESTOES_BUSCA: Record<string, string[]> = {
  'coluna-toracolombar': ['bulbocavernoso', 'TLICS', 'cimento', 'Chance', 'Denis', 'explosão', 'ASIA'],
  'genuvaro-genuvalgo-torcoes': ['Blount', 'Langenskiöld', 'anteversão', 'coxa vara', 'Drennan', 'Cozen', 'Hilgenreiner'],
  'outras-fraturas-crianca': ['Tillaux', 'triplanar', 'Delbet', 'clavícula', 'tuberosidade', 'Salter'],
  'lesoes-fisarias': ['Peterson', 'Ogden', 'Ranvier', 'Thurston', 'epifisiodese', 'Salter-Harris'],
  'anatomia-do-ombro': ['quadrangular', 'manguito', 'glenoumeral', 'supraescapular', 'torácico longo', 'plexo braquial'],
  'anatomia-do-quadril': ['circunflexa medial', 'corona mortis', 'Kocher-Langenbeck', 'ilioinguinal', 'piriforme', 'Köhler'],
  'instabilidade-anterior-do-ombro': ['Bankart', 'Hill-Sachs', 'glenoid track', 'Latarjet', 'remplissage', 'ISIS'],
  'fratura-do-umero-proximal': ['Neer', 'Hertel', 'calcar', 'placa bloqueada', 'ProFHER', 'artroplastia reversa'],
  'lesoes-dos-tendoes-flexores': ['Kleinert', 'Hunter', 'Boyes', 'Bunnell', 'Duran', 'tenólise'],
  'hernia-de-disco-lombar': ['Lasègue', 'cauda equina', 'pedículo', 'foraminal', 'microdiscectomia', 'Spurling'],
  'lesoes-do-biceps': ['SLAP', 'tenodese', 'Popeye', 'Yergason', 'Speed', 'sinostose'],
  'anatomia-mao-punho': ['Martin-Gruber', 'Riche-Cannieu', 'Guyon', 'escafoide', 'semilunar', 'gota de lágrima'],
  'anatomia-mao-punho-parte-2': ['Henry', 'Thompson', 'Lister', 'Boyd', 'fasciotomia'],
  'anatomia-mao-punho-parte-3': ['tenar', 'lumbrical', 'Kaplan', 'polia', 'túnel do carpo'],
  'cabeca-do-radio-e-cotovelo': ['Mason', 'Essex-Lopresti', 'zona segura', 'posterolateral', 'Horii', 'Broberg'],
  'cabeca-do-radio-e-cotovelo-parte-2': ['tríade terrível', 'coronoide', 'Regan-Morrey', 'Monteggia', 'transolecraniana', 'Mayo'],
  'lesoes-do-manguito-rotador': ['Neer', 'Hawkins', 'Jobe', 'Patte', 'bear hug', 'os acromiale'],
  'lesoes-do-manguito-rotador-parte-2': ['Goutallier', 'Ellman', 'Cofield', 'Hamada', 'sinal da vírgula', 'Grammont', 'tendinite calcária', 'grande dorsal'],
  'paralisia-cerebral': ['GMFCS', 'Vulpius', 'Strayer', 'Rancho', 'Reimers', 'rizotomia'],
  'fratura-da-escapula': ['Goss', 'glenopolar', 'Ideberg', 'Judet', 'Zelle', 'Ogawa'],
  'fraturas-metacarpos-falanges': ['Bennett', 'Rolando', 'boxeador', 'Jahss', 'Seymour', 'jersey'],
  'lesoes-tendoes-extensores': ['Elson', 'Boyes', 'Doyle', 'botoeira', 'Burton', 'Curtis'],
  'ossificacao-e-crescimento': ['CRITOE', 'Menelaus', 'Sauvegrain', 'navicular', 'trirradiada', 'Ranvier'],
  'joelho-da-crianca': ['Meyers', 'Wrisberg', 'Cozen', 'saucerização', 'espinha tibial', 'Ogden'],
  'outras-infeccoes-osteoarticulares': ['Pott', 'Kingella', 'brucelose', 'Salmonella', 'SAPHO', 'Lyme'],
  'luxacao-do-joelho': ['Schenck', 'Stener', 'Wagner', 'dial', 'arqueado', 'poplíteo'],
  'fratura-do-umero-distal': ['Dubberley', 'Kocher', 'tróclea', 'coluna', 'tirante', 'olecrano'],
  'neuropatia-ulnar': ['Guyon', 'Osborne', 'Froment', 'Wartenberg', 'McGowan', 'pronador'],
  'omartrose-e-artroplastia-do-ombro': ['Walch', 'notching', 'reversa', 'glenoide', 'deltoide', 'manguito'],
  'antebraco-e-punho-da-crianca': ['galho verde', 'Galeazzi', 'Monteggia', 'remodela', 'Blount', 'fise'],
  'artroplastia-total-do-quadril': ['Charnley', 'Dorr', 'offset', 'cimenta', 'osteólise', 'Gruen'],
  'malformacoes-congenitas-da-mao': ['sindactilia', 'polidactilia', 'Madelung', 'Apert', 'Wassel', 'fenda'],
}

const CHAVE_SUGESTOES = 'oq-videos-sugestoes'

/** Os termos de um vídeo: a lista acima ou, para um vídeo novo, o título até a primeira vírgula. */
export function termosDoVideo(video: { slug: string; titulo: string }): string[] {
  return SUGESTOES_BUSCA[video.slug] ?? [video.titulo.split(',')[0].trim()]
}

/**
 * Escolhe `n` sugestões: rodízio entre os vídeos (o primeiro da lista, o último postado, abre a fila), um termo
 * sorteado de cada vez, sem repetir termo e, enquanto der, sem os da visita anterior.
 */
export function escolherSugestoes(videos: { slug: string; titulo: string }[], anteriores: string[] = [], n = 4, aleatorio = Math.random): string[] {
  const restantes = videos.map((v) => {
    const termos = termosDoVideo(v)
    const novos = termos.filter((t) => !anteriores.includes(t))
    const lista = [...(novos.length ? novos : termos)]
    for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(aleatorio() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]] }
    return lista
  })
  const escolhidas: string[] = []
  for (let volta = 0; escolhidas.length < n && restantes.some((r) => r.length); volta++) {
    for (const r of restantes) {
      const termo = r.shift()
      if (termo && !escolhidas.includes(termo)) escolhidas.push(termo)
      if (escolhidas.length >= n) break
    }
  }
  return escolhidas
}

/** As sugestões da visita: fixas enquanto a página está aberta, outras na próxima. */
export function usarSugestoes(videos: { slug: string; titulo: string }[]): string[] {
  const [lista] = useState(() => {
    let anteriores: string[] = []
    try { const v = JSON.parse(localStorage.getItem(CHAVE_SUGESTOES) ?? '[]'); if (Array.isArray(v)) anteriores = v } catch { /* primeira visita */ }
    const escolhidas = escolherSugestoes(videos, anteriores)
    try { localStorage.setItem(CHAVE_SUGESTOES, JSON.stringify(escolhidas)) } catch { /* vale só nesta visita */ }
    return escolhidas
  })
  return lista
}
