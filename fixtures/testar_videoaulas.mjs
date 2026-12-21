// Vídeos (30/11/2026): dados do vídeo 01, busca nas falas, capítulo do segundo, progresso "visto", a agenda semanal
// e as ligações com a questão, o Treinar e o Cronograma. Desde 01/12/2026: o topo sorteado, a luz à mão só para o
// administrador, sem transcrição, o volume no player e o vídeo ligado às questões e aos resumos.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const pasta = await mkdtemp(join(tmpdir(), 'oq-videoaulas-'))
try {
  const saida = join(pasta, 'v.mjs')
  await build({ stdin: { contents: "export * from './src/videoaulas/catalogo'; export { avancar, fracaoVista } from './src/videoaulas/progresso'", resolveDir: '.', loader: 'ts' },
    outfile: saida, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', loader: { '.json': 'json' }, define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/', DEV: false, PROD: true, MODE: 'test' }) } })
  const v = await import(pathToFileURL(saida))
  const aula = v.AULAS['coluna-toracolombar']
  assert.ok(aula, 'aula 01 no catálogo')
  assert.equal(aula.capitulos.length, 10, 'dez capítulos')
  assert.equal(typeof aula.youtubeId, 'string', 'youtubeId presente (vazio até subir no YouTube)')
  // Inícios em ordem e contíguos (soma das durações), falas dentro do próprio capítulo.
  aula.capitulos.forEach((c, i) => {
    if (i) assert.ok(Math.abs(c.inicio - (aula.capitulos[i - 1].inicio + aula.capitulos[i - 1].duracao)) < 0.2, `início do capítulo ${c.n}`)
    for (const [t] of c.falas) assert.ok(t >= c.inicio && t <= c.inicio + c.duracao + 1, `fala do capítulo ${c.n} no tempo dele`)
    if (!c.emProducao) {
      assert.ok(c.falas.length > 10, `capítulo ${c.n} com legenda`)
      assert.ok(c.miniatura && existsSync(join('public/videoaulas', aula.slug, c.miniatura)), `miniatura do capítulo ${c.n}`)
    }
  })
  // As questões do capítulo existem no acervo.
  const temas = new Map()
  for (const id of aula.capitulos.flatMap((c) => c.questoes)) {
    const tema = id.replace(/-\d+$/, '')
    if (!temas.has(tema)) temas.set(tema, readFileSync(`public/acervo/comentarios/${tema}.json`, 'utf8'))
    assert.ok(temas.get(tema).includes(`"${id}"`), `questão ${id} no acervo`)
  }
  assert.ok(aula.capitulos.flatMap((c) => c.questoes).length >= 12, 'as questões do vídeo 01')
  // Nada de mascote caveira nem preço na seção.
  for (const arq of ['src/paginas/Videoaulas.tsx', 'src/videoaulas/AulaVideo.tsx', 'src/videoaulas/QuestaoCapitulo.tsx']) {
    const texto = readFileSync(arq, 'utf8')
    assert.ok(!/Esqueleto|esqueleto-poses|R\$|gratuit|grátis/i.test(texto), `${arq} sem caveira nem preço`)
    // Tales (30/11/2026): a seção se chama "Vídeos"; nunca "aula" nem "Videoaulas" nos textos da tela.
    assert.ok(!/['"`>]\s*(Aula|Videoaulas)\b|\b(da|na|a|as) aulas?\b/.test(texto), `${arq} sem "aula" nos textos`)
  }
  for (const r of [...v.buscar('coluna'), ...v.buscar('menisco'), ...v.buscar('TLICS')]) {
    assert.ok(!/aula/i.test(r.tipo === 'fala' ? r.apoio : `${r.titulo} ${r.apoio}`), `busca sem "aula": ${r.titulo}`)
  }
  assert.match(readFileSync('src/App.tsx', 'utf8'), /case 'videos':/, 'rota #/videos')
  assert.match(readFileSync('src/videoaulas/AvisoIA.tsx', 'utf8'), /inteligência artificial/, 'aviso de IA na seção')
  assert.match(readFileSync('src/paginas/Sobre.tsx', 'utf8'), /Os vídeos do Orto Questões são <strong>feitos com inteligência artificial<\/strong>: o roteiro e a narração são/, 'aviso de IA no Sobre')
  // 07/12/2026 (Tales: "deixar bem claro"): o selo "Feito com IA" na videoteca, ao lado do título e no Início; a caixa na seção Como funciona e junto ao título do vídeo.
  assert.match(readFileSync('src/paginas/Videoaulas.tsx', 'utf8'), /<ComoFunciona aulas[\s\S]*<AvisoIA plural[\s\S]*<SeloIA classe/, 'Como funciona, aviso e selo na videoteca')
  assert.match(readFileSync('src/videoaulas/AulaVideo.tsx', 'utf8'), /<SeloIA \/>[\s\S]*<AvisoIA classe="va-aviso-ia--topo" \/>/, 'selo e aviso na página do vídeo')
  assert.match(readFileSync('src/videoaulas/QuadroVideos.tsx', 'utf8'), /Feito com IA/, 'selo no Início')

  assert.equal(v.capituloEm(aula, 0).n, 1)
  assert.equal(v.capituloEm(aula, aula.capitulos[1].inicio).n, 2)
  assert.equal(v.capituloEm(aula, aula.capitulos[1].inicio - 0.5).n, 1)
  assert.equal(v.capituloEm(aula, aula.capitulos[3].inicio + 10).n, 4)
  assert.equal(v.relogio(75), '1:15')
  assert.equal(v.relogio(3725), '1:02:05')
  assert.equal(v.minutos(4363), '1 h 13 min')

  const r = v.buscar('bulbocavernoso')
  assert.ok(r.length && r.every((x) => x.tipo === 'fala' && x.slug === aula.slug && x.t > 0), 'busca acha a fala com o segundo')
  const [antes, trecho] = v.destacar(r[0].titulo, r[0].marca)
  assert.equal(trecho.toLowerCase(), 'bulbocavernoso')
  assert.ok(antes.length >= 0)
  assert.ok(v.buscar('classificacoes').some((x) => x.tipo === 'capitulo'), 'busca sem acento acha o capítulo')
  assert.ok(v.buscar('fisarias').some((x) => x.tipo === 'aula' && !x.slug), 'vídeo por vir aparece sem link')
  assert.equal(v.buscar('a').length, 0, 'busca curta não lista nada')

  // Visto só assistindo e passando de 90% do capítulo.
  const c2 = aula.capitulos[1]
  let p = v.avancar(undefined, aula, c2.inicio + c2.duracao * 0.95, false)
  assert.deepEqual(p.vistos, [], 'pular pelo trilho não marca visto')
  p = v.avancar(p, aula, c2.inicio + c2.duracao * 0.5, true)
  assert.deepEqual(p.vistos, [], 'metade do capítulo não marca')
  p = v.avancar(p, aula, c2.inicio + c2.duracao * 0.92, true)
  assert.deepEqual(p.vistos, [2], 'assistindo até 90% marca visto')
  assert.ok(v.fracaoVista(aula, p) > 0 && v.fracaoVista(aula, p) < 1)
  // Fila: sem datas nem promessa de ritmo; um vídeo só abre com página.
  assert.equal(v.AGENDA[0].slug, 'coluna-toracolombar')
  assert.ok(v.AGENDA.length > 40 && v.AGENDA.every((x) => !('numero' in x)), 'a fila não inventa número: ele vem do video.py')
  const coluna = v.AREAS.find((a) => a.id === 'coluna').aulas[0]
  assert.equal(coluna.numero, '01')
  assert.ok(v.liberado(coluna) && !v.liberado(v.AGENDA[1]))
  assert.equal(v.nomeDoItem(coluna), 'Vídeo 01 · Fraturas da coluna toracolombar')
  assert.equal(v.nomeDoItem(v.AGENDA[1]), v.AGENDA[1].titulo, 'em breve: só o título')
  assert.ok(v.AREAS.every((a) => a.aulas.length > 0), 'só áreas com vídeo na fila')
  for (const arq of ['src/paginas/Videoaulas.tsx', 'src/videoaulas/QuadroVideos.tsx', 'src/videoaulas/VideoDoTema.tsx', 'src/paginas/Treinar.tsx']) {
    assert.ok(!/toda segunda|da semana|por semana|Estreia \$/.test(readFileSync(arq, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), `${arq} sem promessa de ritmo`)
  }

  // 01/12/2026: o sorteio do topo nunca repete a visita anterior; a luz à mão é do administrador; a transcrição saiu;
  // o player tem volume; o vídeo leva às questões e ao resumo (e o resumo leva ao vídeo).
  globalThis.localStorage = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null }, setItem(k, x) { this.m[k] = String(x) } }
  const saida3 = join(pasta, 's.mjs')
  await build({ entryPoints: ['src/videoaulas/sorteio.ts'], outfile: saida3, bundle: true, platform: 'node', format: 'esm', logLevel: 'error' })
  const so = await import(pathToFileURL(saida3))
  let anterior = so.sortear('cena', so.CENAS_TOPO.length)
  for (let i = 0; i < 40; i++) { const agora = so.sortear('cena', so.CENAS_TOPO.length); assert.notEqual(agora, anterior, 'o topo muda a cada visita'); anterior = agora }
  for (const c of so.CENAS_TOPO) for (const p of ['manha', 'tarde', 'noite']) for (const x of ['', '-960']) assert.ok(existsSync(`public/pixel/${c.cena}-${p}${x}.webp`), `cena ${c.cena}-${p}${x}`)
  const poses = readFileSync('src/biblioteca/sala/CorujaPixel.tsx', 'utf8')
  for (const c of so.CORUJAS_TOPO) assert.ok(poses.includes(`'${c.estado}'`), `pose ${c.estado} existe`)
  for (const f of so.FRASES_TOPO) assert.ok(!/aula/i.test(`${f.titulo} ${f.apoio}`), 'frase do topo sem "aula"')
  const pagina = readFileSync('src/paginas/Videoaulas.tsx', 'utf8')
  assert.ok(!/va-topo__luz/.test(pagina), 'sem manhã, tarde e noite à mão')

  // 02/12/2026 (Tales): "Já no ar" só com o último postado, e o "Experimente:" da busca mudando a cada visita.
  const noAr = v.videosNoAr()
  assert.ok(noAr.length >= 1 && noAr.every((x) => x.youtubeId), 'videosNoAr só com vídeos no YouTube')
  for (let i = 1; i < noAr.length; i++) assert.ok((noAr[i - 1].noArDesde ?? '') >= (noAr[i].noArDesde ?? ''), 'do último postado para o primeiro')
  for (const x of noAr) assert.ok(x.noArDesde && !Number.isNaN(Date.parse(x.noArDesde)), `vídeo ${x.numero} com a data em que entrou no ar`)
  assert.deepEqual(v.videosNoAr([{ numero: '01', youtubeId: 'a' }, { numero: '49', youtubeId: 'b', noArDesde: '2026-12-01' }, { numero: '04', youtubeId: 'c', noArDesde: '2026-12-02' }, { numero: '05', youtubeId: '' }]).map((x) => x.numero), ['04', '49', '01'])
  assert.match(pagina, /<Estreia aula=\{ultimo\}/, 'só o último vídeo em destaque')
  assert.ok(!/noAr\.map\(\(aula\) => <Estreia/.test(pagina), 'sem a lista de todas as estreias')
  for (const [slug, termos] of Object.entries(so.SUGESTOES_BUSCA)) {
    assert.ok(v.AULAS[slug], `sugestões de um vídeo que existe: ${slug}`)
    const texto = v.AULAS[slug].capitulos.flatMap((c) => [c.titulo, ...c.falas.map((f) => f[1])]).map(v.normalizar).join(' | ')
    for (const termo of termos) {
      assert.ok(v.normalizar(termo).split(/\s+/).every((p) => texto.includes(p)), `"${termo}" é dito no vídeo ${slug}`)
      assert.ok(v.buscar(termo).length > 0, `"${termo}" acha alguma coisa na busca`)
    }
  }
  for (const x of noAr) assert.ok(v.buscar(so.termosDoVideo(x)[0]).length, `vídeo ${x.numero} com sugestão que a busca acha`)
  const sorte = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const s1 = so.escolherSugestoes(noAr, [], 4, sorte(7))
  assert.equal(s1.length, Math.min(4, noAr.reduce((n, x) => n + so.termosDoVideo(x).length, 0)), 'quatro sugestões')
  assert.equal(new Set(s1).size, s1.length, 'sem repetir termo')
  assert.ok(so.termosDoVideo(noAr[0]).includes(s1[0]), 'a primeira é do último vídeo postado')
  if (noAr.length > 1) assert.ok(so.termosDoVideo(noAr[1]).includes(s1[1]), 'rodízio entre os vídeos')
  const s2 = so.escolherSugestoes(noAr, s1, 4, sorte(11))
  assert.ok(s2.every((x) => !s1.includes(x)), 'a visita seguinte traz outras sugestões')
  assert.deepEqual(so.termosDoVideo({ slug: 'novo', titulo: 'Pé torto congênito, Ponseti' }), ['Pé torto congênito'], 'vídeo novo sem lista usa o título')
  assert.ok(!/SUGESTOES = \[/.test(pagina), 'sem a lista fixa de sugestões')
  const video = readFileSync('src/videoaulas/AulaVideo.tsx', 'utf8')
  assert.ok(!/Transcricao|Transcrição/.test(video), 'a página do vídeo não tem mais transcrição')
  assert.match(video, /aria-label="Volume"/, 'volume no player')
  assert.match(video, /<EstudeOTema/, 'questões e resumo do tema na página do vídeo')
  assert.match(readFileSync('src/paginas/LeitorResumo.tsx', 'utf8'), /<VideoDoTema subtemas=\{capitulo\.subtemas\}/, 'o resumo indica o vídeo do tema')

  // 01/12/2026, segunda parte: progresso e avisos na conta, junção entre aparelhos, aviso de vídeo novo, conquistas,
  // o período sempre automático e as pausas do "Pausa e responde!".
  const saida4 = join(pasta, 'm.mjs')
  await build({ stdin: { contents: "export * from './src/videoaulas/progressoLeve'; export { metricasVideos } from './src/videoaulas/conquistas'; export { juntarVideo, TIPOS_SYNC } from './src/conta/modeloSync'; export { lerCenario } from './src/estado/aparencia'", resolveDir: '.', loader: 'ts' },
    outfile: saida4, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', loader: { '.json': 'json' }, define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/', DEV: false, PROD: true, MODE: 'test' }) } })
  globalThis.window = globalThis.window ?? { dispatchEvent() {}, addEventListener() {}, removeEventListener() {} }
  globalThis.CustomEvent = globalThis.CustomEvent ?? class { constructor(t) { this.type = t } }
  const mv = await import(pathToFileURL(saida4))
  assert.ok(mv.TIPOS_SYNC.includes('videos'), 'tipo videos sincroniza')
  const aparelhoA = { t: 900, vistos: [1, 2, 3], em: 1000 }, aparelhoB = { t: 300, vistos: [1, 4], em: 2000 }
  assert.deepEqual(mv.juntarVideo('p.coluna-toracolombar', aparelhoA, aparelhoB), { t: 300, vistos: [1, 2, 3, 4], em: 2000 }, 'vale o ponto mais recente, com os vistos dos dois')
  assert.deepEqual(mv.juntarVideo('avisos', { lista: ['fila-1'], em: 5 }, { lista: ['fila-2'], em: 9 }), { lista: ['fila-2'], em: 9 }, 'avisos: o mais recente')
  const junto = mv.mapaJunto({ 'coluna-toracolombar': aparelhoA }, { 'p.coluna-toracolombar': aparelhoB, avisos: { lista: [], em: 1 } })
  assert.deepEqual(junto['coluna-toracolombar'].vistos, [1, 2, 3, 4])
  assert.equal(Object.keys(junto).length, 1, 'só p.<slug> vira progresso')
  const met = mv.metricasVideos({ 'coluna-toracolombar': { t: 1, vistos: aula.capitulos.map((c) => c.n), em: new Date(2026, 0, 1, 2).getTime() } })
  assert.deepEqual(met, { vidCapitulos: aula.capitulos.length, vidCompletos: 1, vidCoruja: 1 }, 'conquistas dos vídeos')
  assert.equal(mv.metricasVideos({ x: { t: 1, vistos: [1], em: new Date(2026, 0, 1, 14).getTime() } }).vidCompletos, 0)
  // Período 100% automático: nenhuma escolha guardada vale (nem a antiga da Conta, nem a do botão de administrador).
  globalThis.localStorage.setItem('ortoquestoes:cenario', '"noite"')
  globalThis.localStorage.setItem('oq-cenario-admin', 'noite')
  assert.equal(mv.lerCenario(), 'horario', 'ninguém fixa o período')
  for (const arq of ['src/paginas/Videoaulas.tsx', 'src/estado/aparencia.ts', 'src/biblioteca/sala/usarSalao.ts']) {
    assert.ok(!/trocarCenario|usarCenario|Manhã'|va-topo__luz/.test(readFileSync(arq, 'utf8')), `${arq}: sem botão de período`)
  }
  // Aviso de vídeo novo: só o pedido que já está no ar, uma vez.
  const saida5 = join(pasta, 'a.mjs')
  await build({ stdin: { contents: "export { videoParaAvisar } from './src/videoaulas/AvisoVideoNovo'", resolveDir: '.', loader: 'ts' }, outfile: saida5, bundle: true, platform: 'node', format: 'esm', logLevel: 'error',
    loader: { '.json': 'json', '.css': 'empty', '.png': 'empty' }, jsx: 'automatic', define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/', DEV: false, PROD: true, MODE: 'test' }) } })
  const av = await import(pathToFileURL(saida5))
  const vids = [{ slug: 'a', noAr: true, fila: 3 }, { slug: 'b', noAr: false, fila: 4 }]
  assert.equal(av.videoParaAvisar(['fila-3'], [], vids)?.slug, 'a')
  assert.equal(av.videoParaAvisar(['fila-4'], [], vids), null, 'ainda não saiu: nada')
  assert.equal(av.videoParaAvisar(['fila-3'], ['a'], vids), null, 'avisa uma vez')
  // "Pausa e responde!": cada capítulo com questão tem a sua pausa.
  const pausas = aula.capitulos.filter((c) => c.questoes.length && !c.emProducao).map((c) => c.falas.filter(([, f]) => /^pausa e responde/i.test(f.trim())).length)
  assert.ok(pausas.every((n) => n >= 1), 'toda questão de capítulo tem o seu "Pausa e responde!"')
  assert.match(readFileSync('supabase/migrations/20261201120000_videos_na_conta.sql', 'utf8'), /'sessoes', 'videos'/, 'migração do tipo videos')

  // Ligações (dados/ligacoes.json) em dia com os dados do vídeo.
  const lig = JSON.parse(readFileSync('src/videoaulas/dados/ligacoes.json', 'utf8'))
  for (const c of aula.capitulos.filter((c) => !c.emProducao)) for (const id of c.questoes) assert.equal(lig.questoes[id]?.[1], c.n, `ligação da questão ${id}`)
  assert.equal(lig.videos[0].noAr, !!aula.youtubeId, 'ligacoes.json em dia com o youtubeId (rode gerar_ligacoes.mjs)')
  const saida2 = join(pasta, 't.mjs')
  await build({ stdin: { contents: "export * from './src/videoaulas/VideoDoTema'", resolveDir: '.', loader: 'ts' }, outfile: saida2, bundle: true, platform: 'node', format: 'esm', logLevel: 'error',
    loader: { '.json': 'json', '.css': 'empty' }, jsx: 'automatic', define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/', DEV: false, PROD: true, MODE: 'test' }) } })
  const t = await import(pathToFileURL(saida2))
  if (aula.youtubeId) {
    assert.equal(t.videoIndicado('trauma-0237')?.capitulo?.n, 3, 'questão leva ao capítulo dela')
    assert.ok(t.videoIndicado(undefined, ['Fraturas da coluna toracolombar']), 'subtema leva ao vídeo')
  } else assert.equal(t.videoIndicado('trauma-0237'), null, 'sem id do YouTube, nada indica o vídeo')
  // Formato do motor (marketing/videos/motor/entrega.py): capitulos.json com o início de cada capítulo e a legenda
  // do vídeo completo. Número e título do video.py; link do YouTube pelo --youtube.
  const motor = join(pasta, 'videos', '04-genuvaro-genuvalgo-torcoes')
  mkdirSync(motor, { recursive: true })
  writeFileSync(join(motor, 'capitulos.json'), JSON.stringify({ video: '04', titulo: 'Genuvaro, genuvalgo e torções', area: 'Ortopedia pediátrica', duracao: 150,
    capitulos: [
      { nome: '01_abertura', numero: 1, titulo: 'Abertura', arquivo: '01-abertura.mp4', legenda: '01-abertura.vtt', duracao: 60, questoes: [], inicio: 0 },
      { nome: '02_alinhamento_normal', numero: 2, titulo: 'Alinhamento normal', arquivo: '02-alinhamento-normal.mp4', legenda: '02-alinhamento-normal.vtt', duracao: 90, questoes: ['pediatria-0001'], inicio: 60 },
    ] }))
  writeFileSync(join(motor, 'video-04-genuvaro-genuvalgo-torcoes-completo.vtt'),
    'WEBVTT\n\n1\n00:00:00.500 --> 00:00:03.000\nGenuvaro, genuvalgo e torções\n\n2\n00:01:01.200 --> 00:01:04.000\nCapítulo 2: o alinhamento normal\n\n3\n00:02:10.000 --> 00:02:12.000\nAos dois anos, o joelho fica reto\n')
  execFileSync('node', ['scripts/videoaulas/gerar_dados.mjs', motor, '--youtube', 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=3s'],
    { env: { ...process.env, VIDEOS_DADOS: pasta, VIDEOS_PUBLICO: join(pasta, 'publico') }, stdio: 'pipe' })
  const novo = JSON.parse(readFileSync(join(pasta, 'genuvaro-genuvalgo-torcoes.json'), 'utf8'))
  assert.equal(novo.numero, '04')
  assert.equal(novo.titulo, 'Genuvaro, genuvalgo e torções')
  assert.equal(novo.area, 'pediatria')
  assert.equal(novo.fila, 4, 'achado na fila pelo título')
  assert.equal(novo.youtubeId, 'M7lc1UVf-VE')
  assert.deepEqual(novo.capitulos.map((c) => [c.n, c.inicio, c.falas.length]), [[1, 0, 1], [2, 60, 2]], 'falas do vídeo completo divididas por capítulo')
  assert.deepEqual(novo.capitulos[1].questoes, ['pediatria-0001'])
  const noSite = join('src/videoaulas/dados', 'genuvaro-genuvalgo-torcoes.json')
  assert.ok(!existsSync(noSite) || JSON.parse(readFileSync(noSite, 'utf8')).youtubeId !== 'M7lc1UVf-VE', 'o teste não escreve no site')
  console.log('videoaulas: ok')
} finally {
  await rm(pasta, { recursive: true, force: true })
}
