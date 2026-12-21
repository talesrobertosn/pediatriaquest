import { recurso } from '../../config'
import { NUMEROS_ULTRASSOM as N } from '../../ultrassom/numeros'
import { href } from '../../util/rotas'
import { Icone } from '../Icone'
import '../../estilos/componentes/SecaoAtlas.css'

/**
 * Ultrassom na página de vendas (04/12/2026), logo depois do Atlas 3D e no mesmo quadro verde: o simulador aberto
 * (um print de verdade), os três passos, os números e uma faixa com algumas regiões. O botão leva à página de
 * entrada (#/ultrassom), aberta a todos, que explica tudo.
 */
const FAIXA: Array<[string, string]> = [
  ['ombro', 'Ombro'], ['joelho', 'Joelho'], ['tornozelo', 'Tornozelo'], ['punho', 'Punho'], ['quadril-bebe', 'Quadril do bebê'], ['efast', 'e-FAST'],
]

export function SecaoUltrassom() {
  const img = (nome: string) => recurso(`ultrassom/hub/${nome}.webp`)
  return (
    <section className="vd-secao vd-us" aria-labelledby="vd-titulo-us">
      <header className="vd-cabeca" data-revelar>
        <p className="vd-sobre">Ultrassom · novo</p>
        <h2 id="vd-titulo-us">Deslize o transdutor. <em>Veja o corte.</em></h2>
        <p>A anatomia do Atlas 3D atravessada por um ultrassom de verdade. Você move o transdutor sobre a pele, a imagem muda ao vivo e, ao lado, aparece a ilustração anatômica do mesmo plano, com o nome de cada estrutura.</p>
      </header>

      <div className="vd-atlas__palco vd-us__palco" data-revelar>
        <figure className="vd-us__tela">
          <img src={img('tela-960')} srcSet={`${img('tela-960')} 960w, ${img('tela')} 1392w`} sizes="(max-width: 64rem) 92vw, 40rem" width={1392} height={860}
            alt="O simulador de ultrassom aberto no ombro: os cortes clássicos, o ombro em 3D com o transdutor e a imagem do supraespinal." loading="lazy" decoding="async" />
        </figure>
        <div className="vd-us__lado">
          <ol className="vd-atlas__passos">
            <li><span className="px-numero">1</span><div><h3>Encoste o transdutor</h3><p>Arraste, gire e incline, ou escolha um corte clássico e veja o caminho até ele.</p></div></li>
            <li><span className="px-numero">2</span><div><h3>Leia a imagem ao vivo</h3><p>Eco, sombra acústica e anisotropia saem de um motor físico de ultrassom.</p></div></li>
            <li><span className="px-numero">3</span><div><h3>Confira na anatomia</h3><p>A ilustração do mesmo plano, o contorno ou os dois juntos, com os nomes.</p></div></li>
          </ol>
          <dl className="vd-us__numeros">
            <div><dt>regiões</dt><dd>{N.regioes}</dd></div>
            <div><dt>cortes clássicos</dt><dd>{N.cortes}</dd></div>
            <div><dt>patologias</dt><dd>{N.patologias}</dd></div>
            <div><dt>procedimentos</dt><dd>{N.procedimentos}</dd></div>
          </dl>
          <a className="botao botao--ouro vd-us__botao" href={href('/ultrassom')}><Icone nome="transdutor" tamanho={16} /> Conhecer o ultrassom</a>
        </div>
      </div>

      <ul className="vd-us__faixa" data-revelar aria-label="Algumas regiões do ultrassom">
        {FAIXA.map(([id, nome]) => (
          <li key={id}><a href={href(`/ultrassom/${id}`)}><img src={img(`regiao-${id}`)} width={480} height={415} alt="" loading="lazy" decoding="async" /><span>{nome}</span></a></li>
        ))}
      </ul>
      <p className="vd-us__nota">Também cotovelo, mão, quadril, coxa, panturrilha, pé, pescoço, abdome, pelve e obstetrícia; Doppler colorido, {N.manobras} manobras dinâmicas, desafio e quiz. Para assinantes, no computador e no celular.</p>
    </section>
  )
}
