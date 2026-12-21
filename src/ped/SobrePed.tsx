import { SITE } from '../config'
import { ESPECIALIDADE } from '../especialidade'
import { Personagem } from '../especialidade/Personagem'
import { href } from '../util/rotas'
import { ConhecaATurma } from './ConhecaATurma'

/**
 * O projeto (#/sobre), versão da Fase 1 do Ped: o que o site é, em que pé está e a postura do projeto.
 * Texto prudente de propósito: nada de promessa, número, preço ou data que ainda não foi conferido.
 * A página completa do Orto (paginas/Sobre.tsx) fala de provas e livros de ortopedia e fica fora do Ped.
 */
export function SobrePed() {
  return (
    <article className="ped-inicio limite-leitura">
      <header className="ped-heroi ped-heroi--com-personagem">
        <Personagem quem="gigi" roteiro={['oculos', 'orelhas', 'leitura']} tamanho={168} />
        <span className="ped-heroi__rotulo">O projeto</span>
        <h1>Questões de pediatria comentadas como uma aula.</h1>
        <p>
          O {SITE.nome} é um banco de questões de pediatria em construção. A ideia é simples: a questão de prova, o
          gabarito da banca e a explicação de cada alternativa, com a fonte de cada afirmação.
        </p>
      </header>

      <section className="ped-secao">
        <h2>Em que pé está</h2>
        <p>{ESPECIALIDADE.acervoEmPreparo.titulo}. {ESPECIALIDADE.acervoEmPreparo.texto}</p>
        <p>Contas, ranking e cronograma abrem depois das primeiras questões. Por enquanto, nada aqui é cobrado.</p>
      </section>

      <section className="ped-secao" aria-labelledby="ped-turma">
        <h2 id="ped-turma">Conheça a Turma</h2>
        <p>Pepê, Gigi e Tatá moram no quarto da página inicial. Escolha um movimento de cada um.</p>
        <ConhecaATurma />
      </section>

      <section className="ped-secao">
        <h2>Como o projeto trabalha</h2>
        <ul className="ped-lista">
          <li><strong>A questão vem primeiro</strong><span>O enunciado e o gabarito são os da prova. O comentário explica por que cada alternativa está certa ou errada.</span></li>
          <li><strong>Fonte em cada fato</strong><span>O comentário parte da bibliografia de referência e diz de onde veio cada afirmação.</span></li>
          <li><strong>Redigido com apoio de IA</strong><span>Os comentários são escritos com apoio de inteligência artificial e podem conter erros. Estude sempre pelo livro e pela diretriz.</span></li>
          <li><strong>Corrigido sempre</strong><span>Achou um erro? Avise em Suporte e contato. A correção entra no ar assim que conferida.</span></li>
        </ul>
      </section>

      <section className="ped-secao">
        <h2>Avisos</h2>
        <p>
          O {SITE.nome} é um projeto independente, sem vínculo com sociedades médicas, bancas ou editoras. O conteúdo
          é material de estudo e não substitui o julgamento clínico nem orienta o cuidado de pacientes.
        </p>
        <p>Feito por {SITE.autor}, {ESPECIALIDADE.comunidade}. Da mesma casa do Orto Questões.</p>
        <div className="ped-preparo__acoes">
          <a className="botao botao--principal" href={href('/contato')}>Suporte e contato</a>
          <a className="botao" href={href('/termos')}>Termos de uso e privacidade</a>
        </div>
      </section>
    </article>
  )
}
