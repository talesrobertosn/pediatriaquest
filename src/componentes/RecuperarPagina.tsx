import { Component, useEffect, useState, type ReactNode } from "react";
import { Animado, type Acao } from "./Animado";

// O Vite pode pedir arquivos de uma versão anterior numa aba já aberta.
// Não tratar erros de renderização nem falhas comuns da API como atualização.
export function falhaDeModulo(erro: unknown) {
  return erro instanceof Error &&
    /^(Unable to preload CSS for |Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading (CSS )?chunk .+ failed)/i.test(erro.message);
}

const CHAVE = "ped:recarregou-versao";
/**
 * Do Orto (ErroDePagina.tsx): cada publicação troca o nome dos arquivos, e a aba aberta pede o nome velho.
 * O site se atualiza sozinho uma vez. Sem internet, sem poder anotar a tentativa ou se tentou há menos de um minuto, mostra a página.
 */
// Treino, pagamento e formulário podem ter algo por salvar: ali quem recarrega é a pessoa.
const emUso = /^#\/(sessao|questao|simulado-nacional|planos|conta|minha-pagina|contato|admin|cronograma)\b/;
export function podeRecarregar(agora = Date.now(), online = navigator.onLine, rota = location.hash) {
  if (!online || emUso.test(rota)) return false;
  try {
    if (agora - Number(sessionStorage.getItem(CHAVE) ?? 0) < 60_000) return false;
    sessionStorage.setItem(CHAVE, String(agora));
    return true;
  } catch { return false; }
}

const cenas: Acao[] = ["pagina", "pensa", "aceno"];
function PaginaNaoAbriu() {
  const [online, mudar] = useState(() => navigator.onLine);
  const [cena, trocar] = useState(0);
  useEffect(() => {
    // Quando a internet volta, a página tenta de novo sem ninguém pedir.
    const voltou = () => { mudar(true); if (podeRecarregar()) window.location.reload(); };
    const caiu = () => mudar(false);
    window.addEventListener("online", voltou);
    window.addEventListener("offline", caiu);
    const timer = window.setInterval(() => trocar(c => (c + 1) % cenas.length), 7000);
    return () => { window.removeEventListener("online", voltou); window.removeEventListener("offline", caiu); clearInterval(timer); };
  }, []);
  return <section role="alert" className="pagina-caiu">
    <div className="pagina-caiu__gigi"><Animado personagem="gigi" acao={cenas[cena]} tamanho="100%" /></div>
    <div>
      <h1>{online ? "O site foi atualizado" : "Você está sem internet"}</h1>
      <p className="lide">{online
        ? "Saiu uma versão nova enquanto esta aba estava aberta. Atualize para continuar de onde parou."
        : "Assim que a conexão voltar, esta página abre sozinha."}</p>
      <p>O que você já respondeu continua guardado neste aparelho.</p>
      <div className="pagina-caiu__acoes">
        <button type="button" className="botao principal" onClick={() => window.location.reload()}>{online ? "Atualizar agora" : "Tentar de novo"}</button>
        <a className="botao" href={import.meta.env.BASE_URL} target="_self">Voltar ao início</a>
      </div>
    </div>
  </section>;
}

// `alternativa`: o que aparece no lugar de um pedaço da tela (o Menu), sem recarregar nem tirar a pessoa da página.
export class RecuperarPagina extends Component<{children: ReactNode; alternativa?: ReactNode}> {
  state = { falhou: false };

  static getDerivedStateFromError(erro: unknown) {
    if (!falhaDeModulo(erro)) throw erro;
    return { falhou: true };
  }

  componentDidCatch() {
    if (!this.props.alternativa && podeRecarregar()) window.location.reload();
  }

  render() {
    if (!this.state.falhou) return this.props.children;
    return this.props.alternativa ?? <PaginaNaoAbriu />;
  }
}
