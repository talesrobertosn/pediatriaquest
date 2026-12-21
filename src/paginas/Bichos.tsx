import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Mascote } from '../componentes/mascote/Mascote'
import { GatoPixel } from '../componentes/mascote/GatoPixel'
import { CorujaPixel, LINHAS_CORUJA, LINHAS_CORUJA_POSES, type EstadoCoruja } from '../biblioteca/sala/CorujaPixel'
import type { IdComportamento } from '../componentes/mascote/comportamentos'
import { DragaoPixel } from '../componentes/mascote/DragaoPixel'
import { LINHAS_DRAGAO, LINHAS_ESQUELETO, LINHAS_GATO, type IdLinhaGato, type IdLinhaDragao } from '../componentes/mascote/sprites'
import { CONCEITOS_CORUJA, FALAS_GATO } from '../componentes/mascote/falasBichos'
import { FALAS_GERAIS } from '../componentes/mascote/falas'
import { luzNoBicho } from '../componentes/mascote/luz'
import { usarPeriodo } from '../estado/aparencia'
import { Icone } from '../componentes/Icone'
import { href } from '../util/rotas'
import '../estilos/paginas/Bichos.css'

/*
 * A sala dos bichos (01/11/2026; plano em docs/design/MASCOTES.md, seções 5.4 e 6.3): a ficha dos quatro mascotes, com o
 * retrato vivo (poses de verdade, com a luz da lareira da sala), quem cada um é, onde mora e uma fala por toque; e o
 * álbum das raridades que a pessoa já viu na página inicial (localStorage['bichos:album'], gravado pelo diretor de
 * cena). Nada aqui conta ponto nem muda o estudo: é o cantinho de quem gosta deles.
 */

type Raridade = { id: string; nome: string; pista: string; de: 'esqueleto' | 'gato' | 'coruja' | 'dragao' }
const RARIDADES: Raridade[] = [
  // Pistas que dizem o que fazer (Tales, 09/11/2026: "tem que aparecer muito fácil").
  { id: 'chama-consolidada', nome: 'Conhecimento consolidado', pista: 'Toque na espada fincada na fogueira da página inicial.', de: 'esqueleto' },
  { id: 'coruja-cochilo', nome: 'A coruja cochila', pista: 'Toque três vezes seguidas na coruja.', de: 'coruja' },
  { id: 'miau', nome: 'Você fala gato', pista: 'Na página inicial, digite miau.', de: 'gato' },
  { id: 'louva-o-sol', nome: 'Louvado seja o sol', pista: 'Na página inicial, digite louvaosol. Ou espere: ela também aparece sozinha.', de: 'esqueleto' },
  { id: 'estus', nome: 'O frasco de café', pista: 'Na página inicial, digite estus. Ou espere o esqueleto beber sozinho.', de: 'esqueleto' },
  { id: 'codigo-antigo', nome: 'O código antigo', pista: 'No computador, aperte ↑ ↑ ↓ ↓ ← → ← → B A na página inicial.', de: 'esqueleto' },
  { id: 'gato-dourado', nome: 'O gato dourado', pista: 'Uma visita em cada dez, o gato acorda dourado. Volte mais tarde.', de: 'gato' },
  { id: 'estrela-cadente', nome: 'A estrela cadente', pista: 'À noite, fique um pouco na página inicial: a coruja olha para o céu.', de: 'coruja' },
  { id: 'nevoa', nome: 'A névoa do chefe', pista: 'Fique na página inicial: o esqueleto avista uma névoa no caminho.', de: 'esqueleto' },
  { id: 'mimico', nome: 'O baú suspeito', pista: 'Fique na página inicial: um baú aparece e o gato desconfia.', de: 'gato' },
  { id: 'osso-trocado', nome: 'O osso trocado', pista: 'Fique na página inicial: o esqueleto se monta com uma costela fora do lugar.', de: 'esqueleto' },
  { id: 'meia-noite', nome: 'O gato da meia-noite', pista: 'Abra a página inicial entre meia-noite e uma da manhã.', de: 'gato' },
  { id: 'tesouro-espada', nome: 'A espada do tesouro', pista: 'Na página Indique e ganhe, toque na espada no alto do ouro.', de: 'esqueleto' },
  { id: 'dragao-fogo', nome: 'O fogo do dragão', pista: 'Na página Indique e ganhe, toque no dragão em cima do ouro.', de: 'dragao' },
  { id: 'dragao-praca', nome: 'O dragão na praça', pista: 'Na Praça do Pinheiro da página inicial, o dragão pousa de vez em quando perto da fogueira.', de: 'dragao' },
  { id: 'gato-recrutador', nome: 'O gato recrutador', pista: 'Na página Indique e ganhe, toque três vezes no gato.', de: 'gato' },
]

// Rótulos curtos para os seletores. A lista de poses vem das próprias folhas.
const ROTULOS: Partial<Record<IdComportamento | IdLinhaGato, string>> = {
  alongar: 'Alongamento', raiox: 'Raio X', malabares: 'Malabares', reflexo: 'Reflexo', marshmallow: 'Marshmallow',
  foice: 'Foice', abobora: 'Abóbora', velas: 'Castiçal', morcegos: 'Morcegos', estudioso: 'De óculos',
  mago: 'Mago', inverno: 'Inverno', pergaminho: 'Pergaminho', trofeu: 'Troféu', descansando: 'Descanso',
  orientando: 'Orientando', ortopedia: 'Ortopedista', escrevendo: 'Escrevendo', aventureiro: 'Aventureiro',
  mago2: 'De manto', quadro: 'Na lousa', fogueira: 'Na fogueira', carinho: 'Carinho', comemora2: 'Meta do dia',
  acesso_jaleco: 'De jaleco', acesso_social: 'De blazer', martelar: 'Na forja', aticar: 'Atiçando', luneta: 'Luneta',
  boneco_neve: 'Na neve', pescou_bota: 'Pesca da bota', natal_chocolate: 'Chocolate', natal_tricotar: 'Tricô',
  natal_castanhas: 'Castanhas', natal_cantar: 'Cantando', natal_cochilo: 'Na manta', vigia: 'De vigia',
  vagalume: 'Vaga-lume', tala: 'Com tala', espreguicando: 'Espreguiça', brincando: 'Novelo',
  olhando_cima: 'Para cima', lambendo: 'Lambendo', derretido: 'Ao sol',
}
function rotular({ id, nome }: { id: IdComportamento | IdLinhaGato; nome: string }) {
  return { id, nome: ROTULOS[id] ?? nome }
}
const POSES_ESQUELETO = LINHAS_ESQUELETO.map(rotular)
const POSES_GATO = LINHAS_GATO.map(rotular)
const CORUJA = [...LINHAS_CORUJA, ...LINHAS_CORUJA_POSES]
const NOMES_CORUJA: Record<(typeof CORUJA)[number], string> = {
  parada: 'Pousada', andando: 'Andando', voando: 'Voando', pousando: 'Pousando', lendo: 'Lendo', dormindo: 'Dormindo', acenando: 'Acenando', olhando: 'Olhando',
  apontando: 'Apontando', comemorando: 'Comemorando', pensando: 'Pensando', consolando: 'Consolando', livro: 'Livro aberto',
  capelo: 'Formatura', cafe: 'Café', 'voo-curto': 'Voo curto', assistindo: 'Assistindo', piscando: 'Piscando',
  pipoca: 'Pipoca', fones: 'De fones', anotando: 'Anotando', claquete: 'Claquete', cochilando: 'Cochilando',
  alarme: 'Alarme', lupa: 'Com a lupa', relogio: 'Relógio', radiografia: 'Radiografia', martelinho: 'Martelinho',
  carimbo: 'Carimbo', degrau: 'No degrau', corrimao: 'No corrimão', juiza: 'Juíza', transferidor: 'Transferidor',
  estrela: 'Estrela dourada', ampulheta: 'Ampulheta', prancheta: 'Lista de revisão', osso: 'Mostrando o osso', luneta: 'De luneta', trofeu: 'Troféu',
}
const NOMES_DRAGAO: Record<IdLinhaDragao, string> = {
  parado: 'Parado', voando: 'Voando', pousando: 'Pousando', fogo: 'Soltando fogo', dormindo: 'Dormindo',
  rugindo: 'Rugindo', decolando: 'Decolando', olhando: 'Olhando', bocejando: 'Bocejando',
}
const FALAS_DRAGAO = [
  'Eu conto as moedas. Você conta os dias de estudo.',
  'O café esfriou? Um sopro meu resolve.',
  'A coruja pediu silêncio. Hoje eu vou rugir baixinho.',
]
const TOTAL = LINHAS_ESQUELETO.length + LINHAS_GATO.length + CORUJA.length + LINHAS_DRAGAO.length

function lerAlbum(): string[] {
  try { const a = JSON.parse(localStorage.getItem('bichos:album') ?? '[]'); return Array.isArray(a) ? a : [] } catch { return [] }
}
/** Uma frase de cada vez, sem repetir a anterior. */
function usarFala(lista: readonly string[]) {
  const [i, definirI] = useState(() => Math.floor(Math.random() * lista.length))
  return [lista[i], () => definirI((x) => (x + 1 + Math.floor(Math.random() * (lista.length - 1))) % lista.length)] as const
}

function Ficha({ nome, papel, mora, encontrar, fala, outraFala, retrato, poses, pose, definirPose, classe }: {
  nome: string; papel: string; mora: string; encontrar: string; fala: string; outraFala: () => void
  retrato: ReactNode; poses: readonly { id: string; nome: string }[]; pose: string; definirPose: (id: string) => void; classe: string
}) {
  const [volta, repetir] = useState(0)
  const indice = poses.findIndex((p) => p.id === pose)
  const mover = (passo: number) => definirPose(poses[(indice + passo + poses.length) % poses.length].id)
  // A luz da lareira da sala vem da esquerda, quente; o lado de costas esfria um pouco.
  const periodo = usarPeriodo()
  const luz = luzNoBicho(60, 120, [{ x: 0, y: 120, forca: 0.85, alcance: 160, tipo: 'fogo' }], periodo)
  return (
    <article className={`bx-ficha bx-ficha--${classe}`}>
      <div className={`bx-palco ${luz.className}`} style={luz.style}>
        <span className="bx-palco__lareira" aria-hidden="true" />
        <div key={volta} className={`bx-retrato bx-retrato--${classe} bicho-sombra`}>{retrato}</div>
      </div>
      <div className="bx-ficha__texto">
        <p className="bx-ficha__papel">{papel}</p>
        <h2>{nome}</h2>
        <div className="bx-poses" role="group" aria-label={`Poses · ${nome}`}>
          <small aria-live="polite">Pose {indice + 1} de {poses.length}</small>
          <button className="bx-repetir" type="button" onClick={() => repetir((n) => n + 1)}><Icone nome="reiniciar" tamanho={14} /> Repetir</button>
          <button type="button" aria-label="Pose anterior" onClick={() => mover(-1)}>‹</button>
          <select aria-label={`Escolher pose · ${nome}`} value={pose} onChange={(e) => definirPose(e.target.value)}>
            {poses.map((p) => <option key={p.id} value={p.id}>{p.nome.charAt(0).toUpperCase() + p.nome.slice(1)}</option>)}
          </select>
          <button type="button" aria-label="Próxima pose" onClick={() => mover(1)}>›</button>
        </div>
        <dl className="bx-ficha__dados">
          <div><dt>Mora em</dt><dd>{mora}</dd></div>
          <div><dt>Como encontrar</dt><dd>{encontrar}</dd></div>
        </dl>
        <button type="button" className="bx-fala" onClick={outraFala} aria-live="polite">
          <span>{fala}</span>
          <small><Icone nome="reiniciar" tamanho={13} /> Outra fala</small>
        </button>
      </div>
    </article>
  )
}

export function Bichos() {
  const [poseEsq, definirPoseEsq] = useState<IdComportamento>('acenar')
  const [poseGato, definirPoseGato] = useState<IdLinhaGato>('sentado')
  const [poseCoruja, definirPoseCoruja] = useState<EstadoCoruja>('parada')
  const [poseDragao, definirPoseDragao] = useState<IdLinhaDragao>('parado')
  const [falaDragao, outraDragao] = usarFala(FALAS_DRAGAO)
  const [falaEsq, outraEsq] = usarFala(FALAS_GERAIS)
  const [falaGato, outraGato] = usarFala(FALAS_GATO)
  const [falaCoruja, outraCoruja] = usarFala(CONCEITOS_CORUJA)
  const album = useMemo(lerAlbum, [])
  const vistas = RARIDADES.filter((r) => album.includes(r.id)).length

  return (
    <div className="bx">
      <header className="bx-topo">
        <p className="bx-topo__selo"><Icone nome="medalha" tamanho={13} /> Sala dos bichos</p>
        <h1>O esqueleto, o gato, a coruja e o dragão</h1>
        <p>Explore as {TOTAL} poses dos quatro mascotes. Use as setas ou escolha uma pose pelo nome.</p>
      </header>

      <section className="bx-fichas" aria-label="Os quatro bichos">
        <Ficha classe="esqueleto" nome="O esqueleto" papel="O guardião da fogueira" mora="O acampamento da página inicial, ao lado do fogo"
          encontrar="Sempre lá. Toque no fogo para ele sentar e se aquecer."
          fala={falaEsq} outraFala={outraEsq} poses={POSES_ESQUELETO} pose={poseEsq} definirPose={(id) => definirPoseEsq(id as IdComportamento)}
          retrato={<Mascote key={poseEsq} comportamento={poseEsq} falar={false} interativo={false} className="bx-esqueleto" />} />
        <Ficha classe="gato" nome="O gato" papel="O preguiçoso oficial" mora="Todos os cantos quentes: a fogueira, a estufa, o tapete do gabinete"
          encontrar="Toque nele quatro vezes seguidas. Ele não gosta, mas aparece de tala."
          fala={falaGato} outraFala={outraGato} poses={POSES_GATO} pose={poseGato} definirPose={(id) => definirPoseGato(id as IdLinhaGato)}
          retrato={<GatoPixel key={poseGato} estado={poseGato} className="bx-gato" />} />
        <Ficha classe="coruja" nome="A coruja" papel="A sábia da biblioteca" mora="Os poleiros: placas, vigas, armários e a cornija da vitrine"
          encontrar="Cada toque, um conceito que cai na prova. A cada quatro, uma dica da página."
          fala={falaCoruja} outraFala={outraCoruja} poses={CORUJA.map((id) => ({ id, nome: NOMES_CORUJA[id] }))} pose={poseCoruja}
          definirPose={(id) => definirPoseCoruja(id as EstadoCoruja)}
          retrato={<CorujaPixel key={poseCoruja} estado={poseCoruja} style={{ '--coruja-escala': 4 } as CSSProperties} />} />
        <Ficha classe="dragao" nome="O dragão" papel="O guardião do tesouro" mora="A pilha de ouro em Indique e ganhe"
          encontrar="Toque no dragão sobre as moedas para ver o sopro de fogo."
          fala={falaDragao} outraFala={outraDragao} poses={LINHAS_DRAGAO.map((id) => ({ id, nome: NOMES_DRAGAO[id] }))}
          pose={poseDragao} definirPose={(id) => definirPoseDragao(id as IdLinhaDragao)}
          retrato={<DragaoPixel estado={poseDragao} />} />
      </section>

      <section className="bx-album" aria-labelledby="bx-album-titulo">
        <header>
          <h2 id="bx-album-titulo">Álbum das raridades</h2>
          <p><b>{vistas}</b> de {RARIDADES.length} achadas. Cada carta diz como encontrar.</p>
        </header>
        <ul>
          {RARIDADES.map((r) => {
            const visto = album.includes(r.id)
            return (
              <li key={r.id} className={visto ? 'bx-carta bx-carta--vista' : 'bx-carta'}>
                <span className={`bx-carta__arte bx-carta__arte--${r.id}`} aria-hidden="true">
                  {r.de === 'dragao' ? <DragaoPixel estado="parado" /> : r.de === 'gato' ? <GatoPixel estado="sentado" /> : r.de === 'coruja' ? <CorujaPixel estado="olhando" /> : <Mascote comportamento="raiox" falar={false} interativo={false} />}
                </span>
                <strong>{visto ? r.nome : '???'}</strong>
                <span>{visto ? 'Você viu esta.' : r.pista}</span>
              </li>
            )
          })}
        </ul>
        <a className="botao bx-voltar" href={href('/')}>Voltar ao acampamento</a>
      </section>
    </div>
  )
}
