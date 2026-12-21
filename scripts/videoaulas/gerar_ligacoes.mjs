// Vídeos (30/11/2026): o mapa leve que liga questões e subtemas aos vídeos, para a questão, o Treinar, o Cronograma
// e o Início mostrarem "assista ao vídeo" sem baixar as legendas (os dados completos ficam só na seção de vídeos).
//   node scripts/videoaulas/gerar_ligacoes.mjs   (o gerar_dados.mjs já chama no fim)
// Saída: src/videoaulas/dados/ligacoes.json e src/videoaulas/dados/todos.ts (a lista de vídeos que o catálogo importa)
//   videos: [{ slug, numero, titulo, subtemas, noAr, fila, capitulos }]   noAr = já tem id do YouTube; fila = posição na fila (o "Avise-me"); capitulos = capítulos prontos (conquistas)
//   questoes: { idDaQuestao: [slug, capítulo, início em segundos, título do capítulo] }
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pasta = 'src/videoaulas/dados'
const videos = []
const arquivos = []
const questoes = {}
for (const arq of readdirSync(pasta).filter((a) => a.endsWith('.json') && a !== 'ligacoes.json').sort()) {
  const v = JSON.parse(readFileSync(join(pasta, arq), 'utf8'))
  arquivos.push(arq)
  videos.push({ slug: v.slug, numero: v.numero, titulo: v.titulo, subtemas: v.subtemas ?? [v.titulo], noAr: !!v.youtubeId, fila: v.fila ?? null, capitulos: v.capitulos.filter((c) => !c.emProducao).length })
  for (const c of v.capitulos) {
    if (c.emProducao) continue
    for (const id of c.questoes) questoes[id] ??= [v.slug, c.n, Math.floor(c.inicio), c.titulo]
  }
}
writeFileSync(join(pasta, 'ligacoes.json'), JSON.stringify({ videos, questoes }) + '\n')
const nomeVar = (arq) => 'v_' + arq.replace(/\.json$/, '').replace(/[^a-zA-Z0-9]/g, '_')
writeFileSync(join(pasta, 'todos.ts'), [
  '// Gerado por scripts/videoaulas/gerar_ligacoes.mjs: um import por vídeo em dados/. Não edite à mão.',
  "import type { Aula } from '../catalogo'",
  ...arquivos.map((a) => `import ${nomeVar(a)} from './${a}'`),
  '',
  `export const TODOS = [${arquivos.map(nomeVar).join(', ')}] as unknown as Aula[]`,
  '',
].join('\n'))
console.log(`${join(pasta, 'ligacoes.json')}: ${videos.length} vídeo(s), ${Object.keys(questoes).length} questões ligadas`)
