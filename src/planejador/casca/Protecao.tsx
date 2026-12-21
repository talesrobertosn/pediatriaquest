import { Component, type ReactNode } from 'react'

/** Se um módulo falhar, mostra o que houve e o caminho de volta, em vez de uma tela vazia. */
export class Protecao extends Component<{ children: ReactNode; chave: string }, { erro: Error | null }> {
  state = { erro: null as Error | null }
  static getDerivedStateFromError(erro: Error) { return { erro } }
  componentDidUpdate(anterior: { chave: string }) { if (anterior.chave !== this.props.chave && this.state.erro) this.setState({ erro: null }) }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div className="sp-falha" role="alert">
        <h1>Este módulo encontrou um erro</h1>
        <p>Nada foi enviado a lugar nenhum; seus planos salvos continuam neste navegador.</p>
        <p className="sp-falha-tecnico">{this.state.erro.message}</p>
        <p><a className="sp-acao sp-acao-forte" href="#/">Voltar ao início</a> <button onClick={() => location.reload()}>Recarregar</button></p>
      </div>
    )
  }
}
