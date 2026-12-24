import { BotoesConta } from '../../componentes/ConviteConta'
import { usarFocoModal } from '../../componentes/usarFocoModal'
import { GRUPOS } from '../config'
import { Icone } from '../ped'
import type { Grupo } from '../tipos'

export function ConviteAtlas({ visitante, grupo, fechar }: { visitante: boolean; grupo: Grupo; fechar: () => void }) {
  const modal = usarFocoModal()
  return <div className="at-convite" ref={modal} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="at-convite-titulo"
    onClick={e => { if (e.target === e.currentTarget) fechar() }}>
    <div className="at-convite__cartao">
      <button type="button" className="at-convite__fechar" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tamanho={18} /></button>
      <p className="at-selo">Atlas 3D</p>
      <h2 id="at-convite-titulo">{visitante ? 'Explore também os músculos' : GRUPOS[grupo].rotulo}</h2>
      {visitante ? <>
        <p>Com a conta grátis, você pode combinar ossos e músculos. As demais camadas fazem parte da assinatura.</p>
        <BotoesConta />
        <a href="#/planos">Ver os planos</a>
      </> : <>
        <p>Seu acesso inclui ossos e músculos. Com o plano, você pode combinar todas as camadas e estudar cada sistema do corpo.</p>
        <a className="botao principal" href="#/planos">Ver os planos</a>
      </>}
    </div>
  </div>
}
