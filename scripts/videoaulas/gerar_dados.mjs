// Vídeos (30/11/2026): gera o arquivo de dados de um vídeo a partir da pasta de saída da produção.
//
//   node scripts/videoaulas/gerar_dados.mjs [pasta] [slug] [--youtube <link ou id>]
//   padrão: ~/OrtoQuestoes-Biblioteca/aulas/01-coluna-toracolombar  coluna-toracolombar
//
// Lê dois formatos:
// - o do motor (marketing/videos/motor/, a partir de 01/12/2026): ORTO_VIDEOS/NN-slug/capitulos.json com o início de
//   cada capítulo no vídeo completo, e a legenda video-NN-slug-completo.vtt (ou a de cada capítulo em capitulos/);
//   o número e o título vêm do video.py, gravados no capitulos.json. Sem slug, ele sai do nome da pasta sem o NN-.
// - o do vídeo 01 (o primeiro produtor): um capitulo.json e uma .vtt por capítulo; os que ainda não têm capitulo.json
//   entram como "em produção", com a duração prevista. O início de cada capítulo é a soma das durações anteriores.
// Saída: src/videoaulas/dados/<slug>.json e as miniaturas em public/videoaulas/<slug>/cNN.jpg (320 px, JPG leve).
// O youtubeId que já estiver no arquivo é mantido; --youtube troca (aceita o link inteiro ou só o id).
// No fim, gerar_ligacoes.mjs atualiza o mapa leve e a lista de vídeos do catálogo.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

const argumentos = process.argv.slice(2)
const opcao = (nome) => { const i = argumentos.indexOf(nome); return i >= 0 ? argumentos.splice(i, 2)[1] : undefined }
const youtube = opcao('--youtube')
const pasta = argumentos[0] ?? join(homedir(), 'OrtoQuestoes-Biblioteca/aulas/01-coluna-toracolombar')
const slug = argumentos[1] ?? (argumentos[0] ? basename(pasta.replace(/\/+$/, '')).replace(/^\d+[-_]/, '') : 'coluna-toracolombar')
// VIDEOS_DADOS e VIDEOS_PUBLICO trocam as pastas de saída (o teste usa uma pasta temporária e não mexe no site).
const destinoDados = join(process.env.VIDEOS_DADOS ?? 'src/videoaulas/dados', `${slug}.json`)
const destinoMiniaturas = join(process.env.VIDEOS_PUBLICO ?? 'public/videoaulas', slug)
// Quadros escolhidos à mão para o protótipo aprovado do vídeo 01 (um por capítulo); sem eles, o quadro do meio da amostra.
const QUADROS_ESCOLHIDOS = slug === 'coluna-toracolombar' ? join(homedir(), 'OrtoQuestoes-Biblioteca/prototipos/videoaulas/caps') : ''

/** Títulos e durações previstas dos capítulos do vídeo 01 que ainda estavam sendo produzidos (formato antigo). */
const PREVISTOS = {
  '08': { titulo: 'Corticoide e arma de fogo', duracao: 290 },
  '09': { titulo: 'Anquilosada, luxação e complicações', duracao: 420 },
  '10': { titulo: 'Revisão e questões', duracao: 600 },
}

/** Área do video.py (como na FILA.md) → área do site. */
const AREAS = {
  'coluna': 'coluna', 'ortopedia pediatrica': 'pediatria', 'mao e punho': 'mao', 'trauma adulto': 'trauma',
  'ombro e cotovelo': 'ombro-cotovelo', 'quadril': 'quadril', 'joelho': 'joelho', 'pe e tornozelo': 'pe-tornozelo',
  'tumores osseos e de partes moles': 'tumores', 'conceitos basicos': 'conceitos-basicos', 'osteometabolicas': 'osteometabolicas',
}
const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** A fila do site (src/videoaulas/fila.ts): o vídeo é achado nela pelo título. */
const FILA = [...readFileSync('src/videoaulas/fila.ts', 'utf8').matchAll(/\{ fila: (\d+), area: '([^']+)', titulo: (['"])(.*?)\3/g)]
  .map((m) => ({ fila: Number(m[1]), area: m[2], titulo: m[4] }))

function idDoYoutube(texto) {
  const t = String(texto).trim()
  const m = t.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/)
  if (m) return m[1]
  if (/^[\w-]{11}$/.test(t)) return t
  throw new Error(`não reconheci o id do YouTube em "${t}"`)
}

function segundos(carimbo) {
  const partes = carimbo.trim().replace(',', '.').split(':').map(Number)
  return partes.reduce((s, p) => s * 60 + p, 0)
}

/** Falas da legenda: [início em segundos, texto], na ordem. */
function lerVtt(caminho) {
  const blocos = readFileSync(caminho, 'utf8').replace(/\r/g, '').split(/\n\n+/)
  const falas = []
  for (const bloco of blocos) {
    const linhas = bloco.split('\n')
    const i = linhas.findIndex((l) => l.includes('-->'))
    if (i < 0) continue
    const texto = linhas.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    if (texto) falas.push([segundos(linhas[i].split('-->')[0]), texto])
  }
  return falas
}

/** Miniatura 320 px de um quadro (sips no Mac; sem sips, copia o JPG como está). */
function miniaturaDe(origem, nome) {
  const destino = join(destinoMiniaturas, nome)
  try { execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '62', '-Z', '320', origem, '--out', destino], { stdio: 'ignore' }) }
  catch { copyFileSync(origem, destino) }
  return nome
}

/** Um quadro do capítulo: o escolhido à mão, senão o do meio da amostra de 16. */
function quadroDoCapitulo(num, pastaCapitulo) {
  const escolhido = QUADROS_ESCOLHIDOS && join(QUADROS_ESCOLHIDOS, `c${num}.jpg`)
  if (escolhido && existsSync(escolhido)) return escolhido
  const amostras = pastaCapitulo && join(pastaCapitulo, 'quadros-amostra')
  if (amostras && existsSync(amostras)) {
    const quadros = readdirSync(amostras).filter((f) => f.endsWith('.jpg')).sort()
    if (quadros.length) return join(amostras, quadros[Math.floor(quadros.length / 2)])
  }
  return null
}

const anterior = existsSync(destinoDados) ? JSON.parse(readFileSync(destinoDados, 'utf8')) : {}
const geral = JSON.parse(readFileSync(join(pasta, 'capitulos.json'), 'utf8'))
const doMotor = Array.isArray(geral.capitulos) && geral.capitulos.length > 0 && geral.capitulos.every((c) => typeof c.inicio === 'number')
mkdirSync(destinoMiniaturas, { recursive: true })

let inicio = 0
const capitulos = []
if (doMotor) {
  // Formato do motor: início e duração já medidos no vídeo completo.
  const completo = readdirSync(pasta).find((f) => /-completo\.vtt$/.test(f))
  const falasCompleto = completo ? lerVtt(join(pasta, completo)) : null
  geral.capitulos.forEach((c, k) => {
    const n = Number(c.numero ?? String(c.nome ?? '').slice(0, 2)) || k + 1
    const num = String(n).padStart(2, '0')
    const fim = c.inicio + c.duracao
    let falas
    if (falasCompleto) falas = falasCompleto.filter(([t]) => t >= c.inicio - 0.05 && t < fim - 0.05)
    else {
      const leg = [join(pasta, 'capitulos', c.legenda ?? ''), join(pasta, 'capitulos', `${String(c.nome).replace(/_/g, '-')}.vtt`)].find((x) => existsSync(x) && x.endsWith('.vtt'))
      falas = leg ? lerVtt(leg).map(([t, texto]) => [c.inicio + t, texto]) : []
    }
    const quadro = quadroDoCapitulo(num, c.nome ? join(pasta, c.nome) : null)
    const miniatura = quadro ? miniaturaDe(quadro, `c${num}.jpg`) : undefined
    capitulos.push({ n, titulo: c.titulo, inicio: arred(c.inicio), duracao: arred(c.duracao), questoes: c.questoes ?? [],
      falas: falas.map(([t, texto]) => [arred(t), texto]), ...(miniatura ? { miniatura } : {}) })
  })
  // Continuação de um capítulo (07b, mesmo número): o site junta com o anterior, porque o player usa o número como
  // identidade (próximo capítulo e capítulos vistos).
  for (let k = capitulos.length - 1; k > 0; k--) {
    const [a, b] = [capitulos[k - 1], capitulos[k]]
    if (a.n !== b.n) continue
    a.duracao = arred(b.inicio + b.duracao - a.inicio)
    a.questoes = [...a.questoes, ...b.questoes]
    a.falas = [...a.falas, ...b.falas]
    capitulos.splice(k, 1)
  }
  inicio = geral.duracao ?? geral.capitulos.reduce((s, c) => s + c.duracao, 0)
} else {
  // Formato do vídeo 01: uma pasta NN_nome por capítulo, com capitulo.json e a legenda.
  const pastas = readdirSync(pasta).filter((p) => /^\d\d_/.test(p)).sort()
  for (const p of pastas) {
    const num = p.slice(0, 2)
    const n = Number(num)
    const arquivo = join(pasta, p, 'capitulo.json')
    const info = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : null
    const legenda = info?.legenda ? join(pasta, info.legenda) : null
    const pronto = !!info && !!legenda && existsSync(legenda) && existsSync(join(pasta, info.arquivo ?? ''))
    if (!pronto) {
      const previsto = PREVISTOS[num] ?? { titulo: p.slice(3).replace(/_/g, ' '), duracao: 300 }
      capitulos.push({ n, titulo: previsto.titulo, inicio: arred(inicio), duracao: previsto.duracao, questoes: [], falas: [], emProducao: true })
      inicio += previsto.duracao
      continue
    }
    const falas = lerVtt(legenda).map(([t, texto]) => [arred(inicio + t), texto])
    const quadro = quadroDoCapitulo(num, join(pasta, p))
    const miniatura = quadro ? miniaturaDe(quadro, `c${num}.jpg`) : undefined
    capitulos.push({ n, titulo: info.titulo, inicio: arred(inicio), duracao: info.duracao, questoes: info.questoes ?? [], falas, ...(miniatura ? { miniatura } : {}) })
    inicio += info.duracao
  }
}

function arred(x) { return Math.round(x * 10) / 10 }

// A capa do YouTube (youtube/capa.png), também na videoteca do site (Tales, 09/12/2026): 640 px em jpeg.
function capaDoVideo() {
  const origem = join(pasta, 'youtube', 'capa.png')
  if (!existsSync(origem)) return anterior.capa
  try { execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '78', '-Z', '640', origem, '--out', join(destinoMiniaturas, 'capa.jpg')], { stdio: 'ignore' }) }
  catch {
    // Sem o sips (o PC com Windows, Linux): a capa vai em PNG, como saiu do motor.
    copyFileSync(origem, join(destinoMiniaturas, 'capa.png'))
    return 'capa.png'
  }
  return 'capa.jpg'
}
const capa = capaDoVideo()

// Número e título do video.py (no capitulos.json); nunca "aula" (Tales, 30/11/2026).
const numero = String(geral.video ?? geral.aula ?? anterior.numero ?? '01').padStart(2, '0')
const titulo = String(geral.titulo ?? anterior.titulo).replace(/^\s*(aula|v[íi]deo)\s*\d+\s*[·:\-–]\s*/i, '')
const naFila = FILA.find((f) => normalizar(f.titulo) === normalizar(titulo))
const aula = {
  slug,
  numero,
  titulo,
  area: anterior.area ?? naFila?.area ?? AREAS[normalizar(geral.area)] ?? 'conceitos-basicos',
  // Posição na fila (marketing/videos/FILA.md): liga o vídeo à prateleira do site.
  fila: anterior.fila ?? naFila?.fila ?? Number(numero),
  provas: anterior.provas ?? ['TEOT', 'TARO'],
  youtubeId: youtube ? idDoYoutube(youtube) : anterior.youtubeId ?? '',
  ...(capa ? { capa } : {}),
  // Quando entrou no ar: a página de Vídeos destaca o último postado (Tales, 02/12/2026). Fica a data da primeira vez.
  noArDesde: anterior.noArDesde ?? (youtube ? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z') : undefined),
  // Subtemas do acervo que o vídeo ensina: a questão, o Treinar e o Cronograma desses subtemas indicam o vídeo.
  subtemas: anterior.subtemas ?? [titulo],
  capitulos,
}
if (!naFila && anterior.fila === undefined) console.warn(`aviso: "${titulo}" não está na fila do site (src/videoaulas/fila.ts); a prateleira usa a fila ${aula.fila}`)
writeFileSync(destinoDados, JSON.stringify(aula, null, 0).replace(/\{"n":/g, '\n{"n":') + '\n')
const prontos = capitulos.filter((c) => !c.emProducao).length
console.log(`${destinoDados} (${doMotor ? 'formato do motor' : 'formato do vídeo 01'}): ${capitulos.length} capítulos (${prontos} prontos), ${capitulos.reduce((s, c) => s + c.falas.length, 0)} falas, ${Math.round(inicio / 60)} min`)

if (!process.env.VIDEOS_DADOS) await import('./gerar_ligacoes.mjs')
