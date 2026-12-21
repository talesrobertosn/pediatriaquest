/**
 * Botão "Ajuda" de cada módulo: abre o guia rápido num diálogo modal nativo (foco preso dentro,
 * Escape fecha) e devolve o foco ao botão. Não troca de rota: as marcações continuam onde estavam.
 */
import { useId, useRef } from 'react'
import { guiaDaRota } from './guias'
import { proximoNaTrilha } from './rotas'

export function BotaoAjuda({ rota }: { rota: string }) {
  const dlg = useRef<HTMLDialogElement>(null), bt = useRef<HTMLButtonElement>(null)
  const id = useId(); const g = guiaDaRota(rota); const prox = proximoNaTrilha(rota)
  const abrir = () => { const d = dlg.current; if (d && !d.open) d.showModal() }
  const fechar = () => dlg.current?.close()
  return (
    <>
      <button ref={bt} type="button" className="botao-ajuda" aria-haspopup="dialog" aria-label="Ajuda: guia rápido deste módulo" onClick={abrir}>
        <span aria-hidden="true">?</span><span className="ajuda-rotulo">Ajuda</span>
      </button>
      <dialog ref={dlg} className="guia-rapido" aria-labelledby={id} onClose={() => bt.current?.focus()} onClick={(e) => { if (e.target === dlg.current) fechar() }}>
        <div className="guia-rapido-topo">
          <h2 id={id}>{g.titulo}</h2>
          <button type="button" className="botao" onClick={fechar}>Fechar</button>
        </div>
        <ol>{g.passos.map((p, k) => <li key={k}><span className="so-leitor">Passo {k + 1}: </span>{p}</li>)}</ol>
        {g.dicas.length > 0 && <ul className="guia-dicas">{g.dicas.map((p, k) => <li key={k}>{p}</li>)}</ul>}
        {prox && <p className="guia-proximo">Terminou aqui? Próximo na trilha do R1 ({prox.posicao}): <a href={`#/${prox.rota}`} onClick={fechar}>{prox.titulo} →</a></p>}
        <p className="guia-pe">
          Fechar este guia (Escape ou Fechar) não muda nada no que você marcou.{' '}
          <a href="#/glossario" target="_blank" rel="noopener">Glossário em outra aba</a>.{' '}
          Educacional · não validado clinicamente.
        </p>
      </dialog>
    </>
  )
}
