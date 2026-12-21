import { href } from '../util/rotas'
import { recurso } from '../config'
import { Icone } from './Icone'
import { SeloNovo } from './SeloNovo'
import '../estilos/componentes/QuadroAtlas.css'

/**
 * Ultrassom na capa (04/12/2026): o irmão do quadro do Atlas 3D, logo abaixo dele, no mesmo verde-escuro. À direita,
 * o mesmo corte do supraespinal duas vezes (o eco e a ilustração anatômica), que é a ideia do simulador numa
 * imagem. São prints (public/ultrassom/hub/): a capa não carrega nada do simulador.
 */
export function QuadroUltrassom() {
  const img = (nome: string) => recurso(`ultrassom/hub/${nome}.webp`)
  return (
    <section className="qa qa--us ip-entra" aria-labelledby="qus-titulo">
      <div className="qa__texto">
        <span className="qa__selo"><Icone nome="transdutor" tamanho={14} /> Ultrassom <SeloNovo /></span>
        <a className="qa__capa" href={href('/ultrassom')}><strong id="qus-titulo">Deslize o transdutor. Veja o corte.</strong></a>
        <span className="qa__desc">A anatomia do Atlas 3D atravessada por um ultrassom de verdade: a imagem muda ao vivo a cada movimento, com a ilustração do mesmo plano ao lado. Ombro, joelho, tornozelo, mão, quadril do bebê, e-FAST e mais.</span>
        <span className="qa__botoes">
          <a className="botao botao--ouro qa__botao" href={href('/ultrassom')}><Icone nome="transdutor" tamanho={16} /> Conhecer o ultrassom</a>
          <a className="botao qa__botao qa__botao--contorno" href={href('/ultrassom/ombro')}>Começar pelo ombro <Icone nome="direita" tamanho={16} /></a>
        </span>
        <span className="qa__nota">Para assinantes. No computador e no celular, sem instalar nada.</span>
      </div>
      <a className="qa__arte qus__arte" href={href('/ultrassom')} tabIndex={-1} aria-hidden="true">
        <span className="qus__tela"><img src={img('monitor-ultrassom')} width={760} height={658} alt="" loading="lazy" decoding="async" /><i>Ultrassom</i></span>
        <span className="qus__tela"><img src={img('monitor-juntos')} width={760} height={658} alt="" loading="lazy" decoding="async" /><i>Anatomia</i></span>
      </a>
    </section>
  )
}
