import { useMemo, type ReactNode } from 'react'
import { Icone } from '../componentes/Icone'
import { recurso } from '../config'
import { usarPremium } from '../conta/premium'
import { href } from '../util/rotas'
import { REGIOES } from '../ultrassom/regioes'
import { comPatologia } from '../ultrassom/regioes/patologias'
import type { Regiao } from '../ultrassom/regioes/tipos'
import '../estilos/paginas/Desempenho.css'
import '../estilos/paginas/UltrassomHub.css'

/*
 * Ultrassom: a página de entrada (#/ultrassom, pedido do Tales em 04/12/2026: "uma página hub para o ultrassom, daí
 * um botão para abrir o ultrassom, explicando tudinho"). No padrão do Desempenho (Desempenho.css, raiz .dpg): papel
 * branco, verde-azulado e ardósia, Plus Jakarta nos títulos e números, seções por extenso e botões reais, numa coluna
 * só: sem menu lateral nem barra de atalhos (Tales, 04/12/2026: "nunca mais faça isso"). As imagens são prints do próprio simulador
 * (public/ultrassom/hub/, scripts/ultrassom/prints_hub.mjs); os números são contados das regiões, não escritos à mão.
 * O simulador abre por cima, em #/ultrassom/<região>; fechar volta para cá.
 */

type NomeIcone = Parameters<typeof Icone>[0]['nome']
type IdSecao = 'topo' | 'como' | 'regioes' | 'treinar' | 'mexer' | 'origem' | 'duvidas'

const imagem = (nome: string) => recurso(`ultrassom/hub/${nome}.webp`)

/** Nome curto, grupo e o que se vê, por região (o resto vem da própria região). */
const FICHAS: Record<string, { nome: string; grupo: Grupo; texto: string }> = {
  ombro: { nome: 'Ombro', grupo: 'superior', texto: 'Manguito rotador, cabeça longa do bíceps, acromioclavicular e plexo braquial.' },
  cotovelo: { nome: 'Cotovelo', grupo: 'superior', texto: 'Epicôndilos, bíceps distal, nervo ulnar no túnel cubital e os recessos.' },
  punho: { nome: 'Punho', grupo: 'superior', texto: 'Túnel do carpo, canal de Guyon, compartimentos extensores e escafossemilunar.' },
  mao: { nome: 'Mão', grupo: 'superior', texto: 'Flexores e polia A1, flexor longo do polegar e colateral ulnar do polegar.' },
  quadril: { nome: 'Quadril', grupo: 'inferior', texto: 'Recesso anterior, feixe femoral, trocânter, lábio e nervo isquiático.' },
  coxa: { nome: 'Coxa', grupo: 'inferior', texto: 'Origem dos isquiotibiais, reto femoral e nervo isquiático na coxa.' },
  joelho: { nome: 'Joelho', grupo: 'inferior', texto: 'Quadríceps e patelar, colaterais, meniscos, fossa poplítea e pata de ganso.' },
  perna: { nome: 'Panturrilha', grupo: 'inferior', texto: 'Gastrocnêmio medial nos dois eixos e o plantar delgado.' },
  tornozelo: { nome: 'Tornozelo', grupo: 'inferior', texto: 'Calcâneo, talofibular anterior, fibulares, túnel do tarso e sindesmose.' },
  pe: { nome: 'Pé', grupo: 'inferior', texto: 'Fáscia plantar, espaço de Morton e placa plantar do segundo dedo.' },
  'quadril-bebe': { nome: 'Quadril do bebê', grupo: 'crianca', texto: 'O plano padrão de Graf, do tipo I ao III, com as linhas e os ângulos.' },
  pescoco: { nome: 'Pescoço', grupo: 'tronco', texto: 'Tireoide, carótida, jugular e vago e o plexo braquial interescalênico.' },
  abdome: { nome: 'Abdome', grupo: 'tronco', texto: 'Fígado e vesícula, rins, baço, pâncreas, aorta, cava e porta.' },
  pelve: { nome: 'Pelve', grupo: 'tronco', texto: 'Bexiga, próstata, vasos ilíacos e o nervo femoral no iliopsoas.' },
  efast: { nome: 'e-FAST', grupo: 'tronco', texto: 'As seis janelas do trauma, sem e com líquido livre.' },
  obstetricia: { nome: 'Obstetrícia', grupo: 'crianca', texto: 'Feto de 14 a 34 semanas: cabeça, coração, abdome, fêmur e placenta.' },
}

type Grupo = 'superior' | 'inferior' | 'crianca' | 'tronco'
const GRUPOS: Array<[Grupo, string]> = [
  ['superior', 'Membro superior'],
  ['inferior', 'Membro inferior'],
  ['crianca', 'Bebê e gestação'],
  ['tronco', 'Pescoço, abdome e trauma'],
]

interface Resumo { regiao: Regiao; cortes: number; patologias: number; procedimentos: number; manobras: number }

function contar(): { lista: Resumo[]; cortes: number; patologias: number; procedimentos: number; manobras: number } {
  const lista = REGIOES.map((regiao) => {
    const comDoenca = comPatologia(regiao).variantes
    return {
      regiao,
      cortes: regiao.vistas.length,
      patologias: comDoenca && comDoenca !== regiao.variantes ? comDoenca.opcoes.length - 1 : 0,
      procedimentos: regiao.procedimentos?.length ?? 0,
      manobras: regiao.manobras?.length ?? 0,
    }
  })
  const soma = (k: 'cortes' | 'patologias' | 'procedimentos' | 'manobras') => lista.reduce((t, r) => t + r[k], 0)
  return { lista, cortes: soma('cortes'), patologias: soma('patologias'), procedimentos: soma('procedimentos'), manobras: soma('manobras') }
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function UltrassomHub() {
  const { premium, carregado, logado } = usarPremium()
  const numeros = useMemo(contar, [])
  const acesso: 'assinante' | 'conta' | 'visitante' | 'conferindo' = premium ? 'assinante' : !logado ? 'visitante' : !carregado ? 'conferindo' : 'conta'

  return (
    <article className="dpg ush">
      <div className="dp-conteudo">
        {/* ---------- Topo: a sala de exame com o simulador na tela e, no mesmo painel, o essencial ---------- */}
        <section className="dp-topo ush-topo" id="ush-topo" aria-labelledby="ush-titulo">
          <div className="ush-topo__cena">
            <div className="ush-topo__titulo">
              <p className="dp-rotulo dp-rotulo--claro"><Icone nome="transdutor" tamanho={14} /> Ultrassom · Novo</p>
              <h1 id="ush-titulo">Deslize o transdutor. Veja o corte.</h1>
              <p>A anatomia do Atlas 3D atravessada por um ultrassom de verdade: a imagem muda ao vivo a cada movimento da sua mão.</p>
            </div>
            <figure className="ush-monitor">
              <img src={imagem('tela')} srcSet={`${imagem('tela-960')} 960w, ${imagem('tela')} 1392w`} sizes="(max-width: 64rem) 92vw, 46rem"
                width={1392} height={860} alt="O simulador aberto no ombro: à esquerda os cortes clássicos e os controles, no meio o ombro em 3D com o transdutor encostado, à direita a imagem do ultrassom do supraespinal no eixo longo." decoding="async" fetchPriority="high" />
            </figure>
          </div>

          <div className="dp-topo__painel ush-topo__painel">
            <div className="dp-topo__mensagem">
              <p className="dp-mensagem">
                São <b>{numeros.lista.length} regiões</b> e <b>{numeros.cortes} cortes clássicos</b>, do ombro ao pé, com a ilustração anatômica do
                mesmo plano ao lado, <b>{numeros.patologias} patologias</b>, <b>{numeros.procedimentos} procedimentos</b> com agulha e Doppler colorido.
                No navegador, no computador e no celular.
              </p>
              <Acoes acesso={acesso} />
            </div>
          </div>
          <dl className="dp-numeros ush-numeros">
            <div className="dp-numero"><dt>Regiões</dt><dd><b>{numeros.lista.length}</b><small>membros, tronco, bebê e gestação</small></dd></div>
            <div className="dp-numero"><dt>Cortes clássicos</dt><dd><b>{numeros.cortes}</b><small>cada um com o texto do que procurar</small></dd></div>
            <div className="dp-numero"><dt>Patologias</dt><dd><b>{numeros.patologias}</b><small>derrames, rupturas, tendinopatias</small></dd></div>
            <div className="dp-numero"><dt>Procedimentos</dt><dd><b>{numeros.procedimentos}</b><small>infiltrações, punções e bloqueios</small></dd></div>
          </dl>
        </section>

        {/* ---------- Como funciona ---------- */}
        <Secao id="como" rotulo="Como funciona" icone="transdutor" titulo="Três passos, a mesma tela"
          texto="À esquerda o corpo em 3D com o transdutor; à direita o monitor do aparelho. Tudo o que você faz num lado aparece no outro.">
          <ol className="ush-passos">
            <Passo n={1} img="transdutor" largura={760} altura={760} alt="O transdutor encostado no ombro em 3D, com o plano do feixe atravessando o deltoide."
              titulo="Encoste o transdutor" texto={<>Arraste o transdutor sobre a pele, gire, incline e balance. Escolha um <b>corte clássico</b> e ele vai até lá sozinho, para você ver o caminho.</>} />
            <Passo n={2} img="monitor-ultrassom" largura={760} altura={658} alt="A imagem do ultrassom do supraespinal no eixo longo, com o tendão sobre a cabeça do úmero."
              titulo="Leia a imagem ao vivo" texto={<>A imagem sai de um <b>motor físico de ultrassom</b>: eco, sombra acústica, reforço posterior e anisotropia aparecem como no aparelho.</>} />
            <Passo n={3} img="monitor-juntos" largura={760} altura={658} alt="O mesmo corte com a ilustração anatômica por cima: deltoide, bolsa subdeltoidea, supraespinal e úmero com os nomes."
              titulo="Confira na anatomia" texto={<>Troque para <b>Ilustração</b>, <b>Contorno</b> ou <b>Juntos</b>: o corte anatômico do mesmo plano, com o nome de cada estrutura.</>} />
          </ol>
        </Secao>

        {/* ---------- As regiões ---------- */}
        <Secao id="regioes" rotulo="As regiões" icone="mapa" titulo="Escolha por onde começar"
          texto="Cada cartão abre o simulador direto na região. Lá dentro, o menu do topo troca de região sem voltar aqui.">
          {GRUPOS.map(([grupo, nome]) => (
            <div key={grupo} className="ush-grupo">
              <h3 className="ush-grupo__titulo">{nome}</h3>
              <ul className="ush-regioes">
                {numeros.lista.filter((r) => FICHAS[r.regiao.id]?.grupo === grupo).map((r) => <CartaoRegiao key={r.regiao.id} resumo={r} />)}
              </ul>
            </div>
          ))}
        </Secao>

        {/* ---------- O que dá para treinar ---------- */}
        <Secao id="treinar" rotulo="O que treinar" icone="alvo" titulo="Muito além de achar o tendão"
          texto="O normal primeiro, depois o que muda na doença, a agulha, o movimento e a prova de que você sabe.">
          <ul className="ush-recursos">
            <Recurso img="patologia" alt="Derrame articular do joelho: o recesso suprapatelar distendido por líquido anecoico, entre a gordura do quadríceps e a pré-femoral."
              rotulo="Patologias" titulo="Paciente normal ou doente"
              texto={<>Troque o paciente no topo do painel: <b>{numeros.patologias} patologias</b> nas regiões, como bursite subacromial, ruptura do supraespinal, tendinite calcárea, cisto de Baker, derrame do joelho e do quadril, ruptura do calcâneo e fratura da fíbula.</>} />
            <Recurso img="doppler" alt="Doppler colorido no feixe femoral: a artéria e a veia em vermelho e azul."
              rotulo="Doppler colorido" titulo="Fluxo nas artérias e nas veias"
              texto={<>Ligue o Doppler e veja a cor mudar com o ângulo do feixe. Com <b>pressão</b>, a veia colaba e a artéria continua pulsando.</>} />
            <Recurso img="agulha" alt="A agulha entrando no plano até a bolsa subacromial, visível como uma linha brilhante."
              rotulo="Procedimentos" titulo="A agulha no plano do feixe"
              texto={<><b>{numeros.procedimentos} procedimentos</b>: infiltrações (subacromial, túnel do carpo, De Quervain, fáscia plantar), punções do quadril e do joelho e bloqueios (interescalênico, femoral, isquiático no poplíteo). A tela confere se a ponta chegou.</>} />
            <Recurso img="manobra" alt="A gaveta anterior do tornozelo no simulador: o controle da manobra e o corte do ligamento talofibular anterior entre a fíbula e o tálus."
              rotulo="Manobras dinâmicas" titulo="O exame em movimento"
              texto={<><b>{plural(numeros.manobras, 'manobra', 'manobras')}</b> com um controle deslizante: impacto subacromial, luxação do nervo ulnar e dos fibulares, gaveta anterior do tornozelo e estresse em valgo do joelho.</>} />
          </ul>
          <ul className="ush-extras">
            <li><Icone nome="alvo" tamanho={18} /><div><h3>Desafio: encontre o corte</h3><p>O transdutor começa longe. Você procura o corte e recebe uma nota pela distância na pele, pelo giro e pela inclinação.</p></div></li>
            <li><Icone nome="interrogacao" tamanho={18} /><div><h3>Quiz de estruturas</h3><p>A tela pede uma estrutura e você toca nela na imagem. Ótimo para fixar a sonoanatomia.</p></div></li>
            <li><Icone nome="riscar" tamanho={18} /><div><h3>Medir e comparar</h3><p>A régua mede na imagem, e o toque na estrutura mostra o valor normal com o autor, a revista e o ano.</p></div></li>
            <li><Icone nome="olho" tamanho={18} /><div><h3>Nomes e congelar</h3><p>Os nomes ficam por cima da imagem quando você quer, e o botão Congelar para a imagem para você estudar com calma.</p></div></li>
          </ul>
        </Secao>

        {/* ---------- Como mexer ---------- */}
        <Secao id="mexer" rotulo="Como mexer" icone="teclado" titulo="Mouse, teclado ou o dedo"
          texto="Os três jeitos fazem a mesma coisa, e os botões do painel também. O botão ? dentro do simulador abre um passeio guiado pela tela.">
          <div className="dp-cartao ush-tabela-caixa">
            <table className="ush-tabela">
              <caption className="so-leitor">Como mover o transdutor</caption>
              <thead><tr><th scope="col">Movimento</th><th scope="col">Mouse</th><th scope="col">Teclado</th><th scope="col">Toque</th></tr></thead>
              <tbody>
                <tr><th scope="row">Deslizar</th><td data-rotulo="Mouse">Arrastar o transdutor no 3D ou a imagem</td><td data-rotulo="Teclado"><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> (Shift: passo maior)</td><td data-rotulo="Toque">Arrastar a imagem</td></tr>
                <tr><th scope="row">Girar</th><td data-rotulo="Mouse">Roda do mouse</td><td data-rotulo="Teclado"><kbd>Q</kbd> <kbd>E</kbd></td><td data-rotulo="Toque">Girar com dois dedos</td></tr>
                <tr><th scope="row">Inclinar</th><td data-rotulo="Mouse">Shift + roda</td><td data-rotulo="Teclado"><kbd>W</kbd> <kbd>S</kbd></td><td data-rotulo="Toque">Botões do painel</td></tr>
                <tr><th scope="row">Balançar</th><td data-rotulo="Mouse">Botões do painel</td><td data-rotulo="Teclado"><kbd>A</kbd> <kbd>D</kbd></td><td data-rotulo="Toque">Botões do painel</td></tr>
                <tr><th scope="row">Eixo longo ou curto</th><td data-rotulo="Mouse">Botão do painel</td><td data-rotulo="Teclado"><kbd>R</kbd></td><td data-rotulo="Toque">Botão do painel</td></tr>
                <tr><th scope="row">Varrer ±1,5 cm</th><td data-rotulo="Mouse">Botão do painel</td><td data-rotulo="Teclado"><kbd>T</kbd></td><td data-rotulo="Toque">Botão do painel</td></tr>
                <tr><th scope="row">Ultrassom ou anatomia</th><td data-rotulo="Mouse">Abas do monitor</td><td data-rotulo="Teclado"><kbd>V</kbd></td><td data-rotulo="Toque">Abas do monitor</td></tr>
                <tr><th scope="row">Nome da estrutura</th><td data-rotulo="Mouse">Clicar na imagem</td><td data-rotulo="Teclado">—</td><td data-rotulo="Toque">Tocar na imagem</td></tr>
              </tbody>
            </table>
          </div>
        </Secao>

        {/* ---------- De onde vem ---------- */}
        <Secao id="origem" rotulo="De onde vem" icone="livro" titulo="Anatomia real, física de verdade, números com fonte"
          texto="Nada na imagem é desenhado à mão: o corte sai da anatomia do atlas e passa por um simulador de ondas de ultrassom.">
          <ul className="ush-origens">
            <li className="dp-cartao"><p className="dp-rotulo"><Icone nome="cubo" tamanho={14} /> Anatomia</p><h3>As malhas do Atlas 3D</h3><p>Ossos, músculos, tendões, nervos, vasos e órgãos dos projetos BodyParts3D e Z-Anatomy, os mesmos do Atlas 3D do site, transformados em tecidos com propriedades acústicas.</p></li>
            <li className="dp-cartao"><p className="dp-rotulo"><Icone nome="raio" tamanho={14} /> Física</p><h3>Um motor de ultrassom</h3><p>O feixe atravessa cada tecido com a sua impedância, atenuação e espalhamento. Por isso aparecem a sombra atrás do osso, o reforço atrás do líquido e o tendão que escurece quando o feixe não está perpendicular.</p></li>
            <li className="dp-cartao"><p className="dp-rotulo"><Icone nome="livro" tamanho={14} /> Valores normais</p><h3>Só com a fonte citada</h3><p>Espessuras, diâmetros e áreas aparecem com o autor, a revista e o ano. Medida sem fonte verificável não entra.</p></li>
          </ul>
          <p className="ush-aviso"><Icone nome="alerta" tamanho={16} /> É um simulador para estudar sonoanatomia e treinar o raciocínio. Não substitui o treino com o aparelho de verdade, com supervisão.</p>
        </Secao>

        {/* ---------- Dúvidas ---------- */}
        <Secao id="duvidas" rotulo="Dúvidas" icone="interrogacao" titulo="Perguntas frequentes" texto="O que costumam perguntar antes de abrir pela primeira vez.">
          <div className="dp-cartao ush-duvidas">
            <details><summary>Funciona no celular?</summary><p>Funciona. No celular, o monitor fica em cima e os controles logo abaixo; você arrasta a imagem com o dedo para deslizar o transdutor e gira com dois dedos. No computador, os cortes, o corpo em 3D e o monitor ficam lado a lado.</p></details>
            <details><summary>Precisa instalar alguma coisa?</summary><p>Não. Abre no navegador, como o resto do site.</p></details>
            <details><summary>Por que a primeira abertura demora um pouco?</summary><p>Na primeira vez, o simulador monta os tecidos da região a partir da anatomia do atlas, o que leva alguns segundos. Depois a região fica guardada no aparelho e abre mais rápido.</p></details>
            <details><summary>A imagem é de um paciente de verdade?</summary><p>Não. É uma imagem simulada, calculada na hora a partir do modelo anatômico. Por isso ela responde a cada movimento do transdutor, coisa que um vídeo gravado não faz.</p></details>
            <details><summary>Quem pode usar?</summary><p>O Ultrassom é dos assinantes do Orto Questões, junto com o Atlas 3D completo, o cronograma e o Simulado Nacional. Esta página fica aberta para todo mundo conhecer.</p></details>
            <details><summary>Dá para ir do Atlas 3D para o Ultrassom?</summary><p>Dá. No Atlas, o botão Ultrassom abre a mesma região no simulador, e daqui o botão Atlas 3D leva de volta para a anatomia.</p></details>
          </div>
        </Secao>

        {/* ---------- Fim ---------- */}
        <aside className="dp-convite ush-fim" aria-labelledby="ush-fim-titulo">
          <div>
            <p className="dp-rotulo"><Icone nome="transdutor" tamanho={14} /> Pronto para começar</p>
            <h3 id="ush-fim-titulo">Comece pelo supraespinal no eixo longo</h3>
            <p>É o corte que mais aparece: o tendão em bico de pássaro sobre a cabeça do úmero, coberto pela bolsa e pelo deltoide.</p>
          </div>
          <Acoes acesso={acesso} grande />
        </aside>
      </div>
    </article>
  )
}

/** Os botões do topo e do fim: abrir para quem assina; para os outros, o caminho até lá. */
function Acoes({ acesso, grande = false }: { acesso: 'assinante' | 'conta' | 'visitante' | 'conferindo'; grande?: boolean }) {
  const tamanho = grande ? ' dp-botao--grande' : ''
  return (
    <div className="ush-acoes">
      {acesso === 'assinante' || acesso === 'conferindo'
        ? <a className={`dp-botao dp-botao--principal${tamanho}`} href={href('/ultrassom/ombro')}><Icone nome="transdutor" tamanho={16} /> Abrir o ultrassom</a>
        : acesso === 'visitante'
          ? <a className={`dp-botao dp-botao--principal${tamanho}`} href={href(`/conta?modo=entrar&voltar=${encodeURIComponent('/ultrassom')}`)}>Entrar ou criar conta <Icone nome="direita" tamanho={16} /></a>
          : <a className={`dp-botao dp-botao--principal${tamanho}`} href={href('/assinatura')}>Conhecer os planos <Icone nome="direita" tamanho={16} /></a>}
      <a className={`dp-botao${tamanho}`} href={href('/atlas')}><Icone nome="cubo" tamanho={16} /> Abrir o Atlas 3D</a>
      {acesso !== 'assinante' && acesso !== 'conferindo' && <p className="ush-acoes__nota"><Icone nome="cadeado" tamanho={13} /> Exclusivo para assinantes</p>}
    </div>
  )
}

function Passo({ n, img, largura, altura, alt, titulo, texto }: { n: number; img: string; largura: number; altura: number; alt: string; titulo: string; texto: ReactNode }) {
  return (
    <li className="ush-passo">
      <figure className="ush-quadro"><img src={imagem(img)} width={largura} height={altura} alt={alt} loading="lazy" decoding="async" /></figure>
      <div className="ush-passo__texto">
        <span className="ush-passo__numero" aria-hidden="true">{n}</span>
        <h3>{titulo}</h3>
        <p>{texto}</p>
      </div>
    </li>
  )
}

function Recurso({ img, alt, rotulo, titulo, texto }: { img: string; alt: string; rotulo: string; titulo: string; texto: ReactNode }) {
  return (
    <li className="ush-recurso">
      <figure className="ush-quadro"><img src={imagem(img)} width={760} height={658} alt={alt} loading="lazy" decoding="async" /></figure>
      <div>
        <p className="dp-rotulo">{rotulo}</p>
        <h3>{titulo}</h3>
        <p>{texto}</p>
      </div>
    </li>
  )
}

function CartaoRegiao({ resumo }: { resumo: Resumo }) {
  const { regiao, cortes, patologias, procedimentos, manobras } = resumo
  const ficha = FICHAS[regiao.id]
  const extras = [
    patologias ? plural(patologias, 'patologia', 'patologias') : null,
    procedimentos ? plural(procedimentos, 'procedimento', 'procedimentos') : null,
    manobras ? plural(manobras, 'manobra', 'manobras') : null,
    regiao.id === 'obstetricia' ? '11 idades gestacionais' : null,
    regiao.id === 'quadril-bebe' ? '5 tipos de Graf' : null,
    regiao.id === 'efast' ? 'com e sem líquido' : null,
  ].filter(Boolean) as string[]
  return (
    <li>
      <a className="ush-regiao" href={href(`/ultrassom/${regiao.id}`)} aria-label={`Abrir o ultrassom: ${ficha?.nome ?? regiao.nome}`}>
        <span className="ush-regiao__imagem"><img src={imagem(`regiao-${regiao.id}`)} width={480} height={415} alt="" loading="lazy" decoding="async" /></span>
        <span className="ush-regiao__corpo">
          <span className="ush-regiao__topo"><strong>{ficha?.nome ?? regiao.nome}</strong><span className="dp-chip">{plural(cortes, 'corte', 'cortes')}</span></span>
          <span className="ush-regiao__texto">{ficha?.texto}</span>
          {extras.length > 0 && <span className="ush-regiao__extras">{extras.join(' · ')}</span>}
          <span className="ush-regiao__abrir">Abrir <Icone nome="direita" tamanho={14} /></span>
        </span>
      </a>
    </li>
  )
}

function Secao({ id, rotulo, icone, titulo, texto, children }: { id: IdSecao; rotulo: string; icone: NomeIcone; titulo: string; texto: ReactNode; children: ReactNode }) {
  return (
    <section className="dp-secao" id={`ush-${id}`} aria-labelledby={`ush-${id}-titulo`}>
      <header className="dp-secao__cabeca">
        <p className="dp-rotulo"><Icone nome={icone} tamanho={14} /> {rotulo}</p>
        <h2 id={`ush-${id}-titulo`}>{titulo}</h2>
        <p>{texto}</p>
      </header>
      {children}
    </section>
  )
}
