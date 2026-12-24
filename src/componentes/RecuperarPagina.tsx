import { Component, type ReactNode } from "react";

// O Vite pode pedir arquivos de uma versão anterior numa aba já aberta.
// Não tratar erros de renderização nem falhas comuns da API como atualização.
export function falhaDeModulo(erro: unknown) {
  return erro instanceof Error &&
    /^(Unable to preload CSS for |Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading (CSS )?chunk .+ failed)/i.test(erro.message);
}

// A chave da página no App recria este limite quando o aluno muda de rota.
// A recarga é sempre manual para não interromper a sessão nem criar um ciclo offline.
export class RecuperarPagina extends Component<{children: ReactNode; alternativa?: ReactNode}> {
  state = { falhou: false };

  static getDerivedStateFromError(erro: unknown) {
    if (!falhaDeModulo(erro)) throw erro;
    return { falhou: true };
  }

  render() {
    if (!this.state.falhou) return this.props.children;
    if (this.props.alternativa) return this.props.alternativa;
    return <section role="alert">
      <h1>Não foi possível abrir esta página</h1>
      <p>A conexão pode ter falhado ou o site foi atualizado. Confira a internet e recarregue esta página.</p>
      <button type="button" className="botao principal" onClick={() => window.location.reload()}>
        Recarregar página
      </button>
    </section>;
  }
}
