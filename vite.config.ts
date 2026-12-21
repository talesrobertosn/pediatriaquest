import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import type { OutputBundle, OutputChunk } from 'rollup'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Uma questão e um comentário por arquivo, gerados só no build. Os arquivos
 * por tema continuam sendo a fonte (os scripts de importação e de comentários
 * escrevem neles), mas o celular não precisa baixar os comentários de Trauma
 * inteiros (450 KB compactados) para ler o comentário de uma questão: busca
 * acervo/c/<id>.json, de 1 a 3 KB. O site volta ao arquivo do tema se um
 * destes faltar (no `vite dev`, por exemplo, eles não existem).
 */
/**
 * Cofre de conteúdo (Tales, 11/12/2026): com VITE_CONTEUDO_PROTEGIDO=true (o deploy só liga depois de conferir
 * o cofre no Supabase), questões com gabarito, comentários, resumos inteiros e baralhos dos flashcards saem do
 * site publicado; o site os pede às funções entregar_*. Ficam os índices (sem gabarito nem texto de comentário)
 * e as imagens.
 */
const CAMINHOS_PROTEGIDOS = ['acervo/temas', 'acervo/comentarios', 'acervo/q', 'acervo/c', 'acervo/resumao.json', 'biblioteca/capitulos']
function tirarConteudoProtegido(saida: string) {
  for (const pasta of CAMINHOS_PROTEGIDOS) rmSync(join(saida, pasta), { recursive: true, force: true })
  const flashcards = join(saida, 'flashcards')
  if (existsSync(flashcards)) {
    for (const arquivo of readdirSync(flashcards)) {
      if (arquivo.endsWith('.json') && arquivo !== 'indice.json') rmSync(join(flashcards, arquivo), { force: true })
    }
  }
}

function fatiarAcervo(): Plugin {
  let saida = 'dist'
  return {
    name: 'fatiar-acervo',
    apply: 'build',
    configResolved(config) { saida = config.build.outDir },
    closeBundle() {
      // Índice leve da Biblioteca (11/11/2026): o mesmo índice sem a lista de seções, metade do arquivo
      // (230 KB compactados viram uns 110). As caixas de sugestão da inicial, do cronograma e dos flashcards
      // usam este (biblioteca/conteudo.ts, carregarIndiceBibliotecaLeve); a Biblioteca e a busca, o completo.
      const indiceBiblioteca = join(saida, 'biblioteca', 'indice.json')
      if (existsSync(indiceBiblioteca)) {
        const completo = JSON.parse(readFileSync(indiceBiblioteca, 'utf8')) as { capitulos: Array<Record<string, unknown>> }
        const leve = { ...completo, capitulos: completo.capitulos.map(({ secoes: _secoes, ...resto }) => resto) }
        writeFileSync(join(saida, 'biblioteca', 'indice-leve.json'), JSON.stringify(leve))
        writeFileSync(indiceBiblioteca, JSON.stringify(completo))
      }
      const acervo = join(saida, 'acervo')
      if (!existsSync(join(acervo, 'temas'))) return
      // Os arquivos-fonte são JSON indentado (legível no repositório e nos
      // scripts). Publicados, vão compactos: o índice cai de 1,5 MB para 0,7 MB
      // (10% a menos depois do gzip) e o celular gasta metade do tempo no
      // JSON.parse. Mesmo conteúdo, só sem espaços.
      const compactar = (pasta: string) => {
        if (!existsSync(pasta)) return
        for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith('.json'))) {
          const caminho = join(pasta, arquivo)
          try { writeFileSync(caminho, JSON.stringify(JSON.parse(readFileSync(caminho, 'utf8')))) } catch { /* não é JSON válido: fica como está */ }
        }
      }
      // Os baralhos de flashcards também (13/11/2026): 5,5 MB viram 4,7 MB a menos de JSON.parse ao abrir a Cripta.
      for (const pasta of [acervo, join(acervo, 'temas'), join(acervo, 'comentarios'), join(saida, 'flashcards')]) compactar(pasta)
      const escrever = (pasta: string, dados: Record<string, unknown>) => {
        mkdirSync(join(acervo, pasta), { recursive: true })
        for (const [id, valor] of Object.entries(dados)) {
          if (!/^[a-z0-9-]+$/i.test(id)) continue
          writeFileSync(join(acervo, pasta, `${id}.json`), JSON.stringify(valor))
        }
      }
      if (process.env.VITE_CONTEUDO_PROTEGIDO === 'true') {
        tirarConteudoProtegido(saida)
        return
      }
      for (const arquivo of readdirSync(join(acervo, 'temas')).filter((f) => f.endsWith('.json'))) {
        const dados = JSON.parse(readFileSync(join(acervo, 'temas', arquivo), 'utf8'))
        const questoes: Array<{ id: string }> = Array.isArray(dados) ? dados : dados.questoes
        escrever('q', Object.fromEntries(questoes.map((q) => [q.id, q])))
      }
      if (existsSync(join(acervo, 'comentarios'))) {
        for (const arquivo of readdirSync(join(acervo, 'comentarios')).filter((f) => f.endsWith('.json'))) {
          escrever('c', JSON.parse(readFileSync(join(acervo, 'comentarios', arquivo), 'utf8')))
        }
      }
    },
  }
}

/**
 * Pré-carga por rota. As páginas são carregadas sob demanda, e o navegador só
 * descobria o código da página aberta depois de baixar e rodar o código
 * principal: no celular, uma volta inteira de rede a mais antes de aparecer
 * qualquer coisa. Aqui o index.html ganha um script mínimo que olha o endereço
 * e já pede, junto com o resto, os arquivos da página certa.
 */
const PAGINAS_PRE_CARGA: Record<string, string> = {
  '': 'src/paginas/Inicio.tsx',
  treinar: 'src/paginas/Treinar.tsx',
  sessao: 'src/paginas/Sessao.tsx',
  resumo: 'src/paginas/Resumo.tsx',
  questao: 'src/paginas/QuestaoDireta.tsx',
  revisao: 'src/paginas/Revisao.tsx',
  dados: 'src/paginas/Apoio.tsx',
  cronograma: 'src/paginas/PlanoEstudo.tsx',
  assinatura: 'src/paginas/Assinatura.tsx',
  ranking: 'src/paginas/Ranking.tsx',
  // Demais páginas que recebem visita direta (links de e-mail, anúncios,
  // atalhos do aplicativo instalado): sem estas, a página só começava a descer
  // depois do código principal rodar.
  'plano-de-estudo': 'src/paginas/PlanoEstudo.tsx',
  conta: 'src/paginas/Conta.tsx',
  entrar: 'src/paginas/Conta.tsx',
  'simulado-nacional': 'src/paginas/SimuladoNacional.tsx',
  resumao: 'src/paginas/Resumao.tsx',
  favoritas: 'src/paginas/Favoritas.tsx',
  erros: 'src/paginas/CadernoErros.tsx',
  conquistas: 'src/paginas/Ranking.tsx',
  'temas-que-mais-caem': 'src/paginas/TemasQueMaisCaem.tsx',
  indicar: 'src/paginas/Indicar.tsx',
  convite: 'src/paginas/Indicar.tsx',
  ligas: 'src/paginas/Ligas.tsx',
  flashcards: 'src/paginas/Flashcards.tsx',
  termos: 'src/paginas/Termos.tsx',
  'condicoes-assinatura': 'src/paginas/CondicoesAssinatura.tsx',
  'direitos-autorais': 'src/paginas/DireitosAutorais.tsx',
  sobre: 'src/paginas/Apoio.tsx',
  projeto: 'src/paginas/Apoio.tsx',
  contato: 'src/paginas/Apoio.tsx',
  // Mesmas exceções do App (e de util/preCarga.ts): subpágina e aba que trocam de componente.
  'conta/assinatura': 'src/paginas/DetalhesAssinatura.tsx',
  'ranking/flashcards': 'src/paginas/RankingCripta.tsx',
}

function preCargaPorRota(): Plugin {
  return {
    name: 'pre-carga-por-rota',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, contexto) {
        const pacote = contexto.bundle as OutputBundle | undefined
        if (!pacote) return html
        const pedacos = Object.values(pacote).filter((p): p is OutputChunk => p.type === 'chunk')
        const entrada = pedacos.find((p) => p.isEntry)
        const jaNaEntrada = new Set([entrada?.fileName, ...(entrada?.imports ?? [])])
        const arquivosDe = (modulo: string) => {
          const pedaco = pedacos.find((p) => p.facadeModuleId?.replace(/\\/g, '/').endsWith(modulo))
          if (!pedaco) return null
          const vistos = new Set<string>()
          const visitar = (nome: string) => {
            if (vistos.has(nome) || jaNaEntrada.has(nome)) return
            vistos.add(nome)
            pedacos.find((p) => p.fileName === nome)?.imports.forEach(visitar)
          }
          visitar(pedaco.fileName)
          const css = [...vistos].flatMap((nome) => [...(pedacos.find((p) => p.fileName === nome)?.viteMetadata?.importedCss ?? [])])
          return { js: [...vistos], css }
        }
        const mapa: Record<string, { js: string[]; css: string[] }> = {}
        for (const [rota, modulo] of Object.entries(PAGINAS_PRE_CARGA)) {
          const arquivos = arquivosDe(modulo)
          if (arquivos) mapa[rota] = arquivos
        }
        const script = `<script>(function(){try{var m=${JSON.stringify(mapa)};var h=location.hash.replace(/^#\\/?/,''),c=h.split('?'),s=c[0].split('/'),r=s[0]||'';if(r==='conta'&&s[1]==='assinatura')r='conta/assinatura';else if(r==='ranking'&&/(^|&)aba=(flashcards|cripta)(&|$)/.test(c[1]||''))r='ranking/flashcards';var a=m[r];if(!a)return;var b=document.baseURI;a.js.forEach(function(f){var l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=new URL(f,b).href;document.head.appendChild(l)});a.css.forEach(function(f){var l=document.createElement('link');l.rel='preload';l.as='style';l.crossOrigin='';l.href=new URL(f,b).href;document.head.appendChild(l)})}catch(e){}})()</script>`
        // O crossOrigin vazio igual ao do carregador do Vite: sem ele, o navegador
        // não reaproveita a pré-carga e baixa o CSS da página de novo.
        // Antes do CSS: script em linha depois de uma folha de estilo espera a
        // folha chegar, e a pré-carga perderia justamente o tempo que quer ganhar.
        return html.replace('<script type="module"', script + '\n    <script type="module"')
      },
    },
  }
}

/**
 * Origem do Supabase para o preconnect do index.html (toda página consulta o
 * aviso do site e a conta logo na abertura). O mesmo endereço padrão de
 * src/conta/supabase.ts, trocado pela variável de ambiente quando ela existe.
 */
const SUPABASE_PADRAO = 'https://oojrfzfjmkgmjcgzczln.supabase.co'
function origemSupabase(): Plugin {
  let origem = new URL(SUPABASE_PADRAO).origin
  return {
    name: 'origem-supabase',
    configResolved(config) {
      const definida = loadEnv(config.mode, config.envDir ?? process.cwd(), 'VITE_').VITE_SUPABASE_URL?.trim()
      try { if (definida) origem = new URL(definida).origin } catch { /* endereço inválido: fica o padrão */ }
    },
    // Antes do Vite ler o HTML: ele decodifica os href, e "%SU..." não é um escape válido.
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/%SUPABASE_ORIGEM%/g, origem) },
  }
}

/**
 * Caminho de publicação.
 *
 * O padrão é RELATIVO ("./"), e essa escolha resolve um problema de uma vez:
 * o mesmo build funciona em usuario.github.io/ortoquestoes/ e em
 * ortoquestoes.com.br/, sem variável de ambiente e sem janela em que o site
 * fica quebrado durante a troca de endereço. Isso só é possível porque o
 * roteamento é por hash — o documento está sempre na raiz do diretório, então
 * caminho relativo sempre resolve para o lugar certo.
 *
 * BASE_ORTOQUESTOES continua disponível para forçar um caminho absoluto, caso
 * algum dia o site passe a viver num subdiretório com rotas de servidor.
 */
const base = process.env.BASE_ORTOQUESTOES ?? './'

export default defineConfig({
  base,
  plugins: [react(), origemSupabase(), preCargaPorRota(), fatiarAcervo()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
    rollupOptions: {
      output: {
        // Bibliotecas mudam raramente: em arquivos próprios, continuam no
        // cache do aparelho a cada publicação, e só o código do site desce de novo.
        manualChunks(id) {
          if (id.includes('node_modules/@supabase/')) return 'supabase'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          // O motor das cartas e as versões escritas à mão (compartilhados com as Edge
          // Functions) só servem ao painel: num arquivo próprio, as páginas de
          // administração ficam dentro do orçamento por arquivo.
          if (id.includes('supabase/functions/_shared/cartas')) return 'cartas'
          // Cada vídeo (falas, capítulos, questões) num arquivo próprio: o catálogo cresce
          // um vídeo por semana e não estoura o orçamento por arquivo (vídeo 20, 08/12/2026).
          const video = id.match(/src\/videoaulas\/dados\/([a-z0-9-]+)\.json$/)
          if (video && video[1] !== 'ligacoes') return `videoaula-${video[1]}`
        },
      },
    },
  },
})
