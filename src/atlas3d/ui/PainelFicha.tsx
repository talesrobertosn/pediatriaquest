import type { ReactNode } from 'react'
import { Icone } from '../ped'
import { grupoDe } from '../config'
import type { Estrutura, Faixa } from '../tipos'
import { LADO, SINGULAR, nomeCompleto, nomeDe, temNomePt } from '../dados/nomes'

interface Props {
  estrutura: Estrutura
  faixa?: Faixa
  favorita: boolean
  isolada: boolean
  aoFocar: () => void
  aoIsolar: () => void
  aoOcultar: () => void
  aoFavoritar: () => void
  /** copia o link desta estrutura */
  aoCompartilhar?: () => void
  aoFechar: () => void
  /** no computador: recolhe o painel no cartão compacto, sem perder a seleção */
  aoRecolher?: () => void
  /** ficha anatômica (músculo, nervo, ligamento) do banco conferido */
  anatomia?: ReactNode
  /** no osso: o que se origina e se insere nele */
  fixacoes?: ReactNode
  /** fora do banco conferido: nome, latim e o que o modelo garante (áreas de origem e inserção) */
  geral?: ReactNode
  /** onde a estrutura fica: sistema › parte › … */
  trilha?: ReactNode
}

/** Ficha da estrutura selecionada: nome, onde fica, ações no modelo e a anatomia conferida, quando existe. */
export function PainelFicha(p: Props) {
  const { estrutura: e } = p
  const grupo = grupoDe(e)
  const titulo = nomeCompleto(e, p.faixa)
  const secundario = [temNomePt(e) && e.la, !temNomePt(e) && e.la, e.en !== nomeDe(e) && e.en].filter(Boolean)[0] as string | undefined

  return (
    <div className="at-ficha">
      <header className="at-ficha__topo">
        <div className="at-ficha__titulos">
          <p className="at-selo">{SINGULAR[grupo]}{e.s !== 'm' ? ` · lado ${LADO[e.s]}` : ''}</p>
          <h2>{titulo}</h2>
          {secundario && <p className="at-ficha__latim">{secundario}</p>}
          {p.trilha}
        </div>
        <span className="at-ficha__botoes">
          {p.aoRecolher && <button type="button" className="at-ficha__fechar" onClick={p.aoRecolher} aria-label="Recolher a ficha" title="Recolher"><Icone nome="baixo" tamanho={18} /></button>}
          <button type="button" className="at-ficha__fechar" onClick={p.aoFechar} aria-label={p.aoRecolher ? 'Limpar a seleção' : 'Fechar os detalhes'} title="Fechar"><Icone nome="fechar" tamanho={18} /></button>
        </span>
      </header>

      <div className="at-ficha__acoes" role="group" aria-label="Ações">
        <button type="button" onClick={p.aoFocar}><Icone nome="alvo" tamanho={17} /><span>Focar</span></button>
        <button type="button" onClick={p.aoIsolar} aria-pressed={p.isolada}><Icone nome="olho" tamanho={17} /><span>{p.isolada ? 'Ver tudo' : 'Isolar'}</span></button>
        <button type="button" onClick={p.aoOcultar}><Icone nome="olho-riscado" tamanho={17} /><span>Esconder</span></button>
        <button type="button" onClick={p.aoFavoritar} aria-pressed={p.favorita}><Icone nome="estrela" tamanho={17} /><span>{p.favorita ? 'Salva' : 'Salvar'}</span></button>
        {p.aoCompartilhar && <button type="button" onClick={p.aoCompartilhar}><Icone nome="link" tamanho={17} /><span>Link</span></button>}
      </div>

      {p.anatomia ? <>{p.anatomia}{p.fixacoes}</> : (p.fixacoes ? <>{p.fixacoes}</> : p.geral ?? (
        <div className="at-sobre">
          <p>{grupo === 'osso' ? 'A ficha deste osso ainda está em preparação.' : 'A ficha desta estrutura ainda está em preparação: entra só com fonte conferida.'}</p>
          {!temNomePt(e) && <p className="at-nota">Nome em português em revisão; por enquanto mostramos o termo do catálogo de origem.</p>}
        </div>
      ))}
    </div>
  )
}
