import {EsperaDaRota} from "../componentes/EsperaTurma";
import {AgendaCartoes} from "./AgendaCartoes";
import {incluirPessoais,usePessoais} from "./pessoais";
import {ListaBaralhos} from "./ListaBaralhos";
import {Estudo} from "./Estudo";
import {Navegador,CartaoDaBusca} from "./Navegador";
import {useIndice} from "./baralhos";
import {noRecorte} from "./fila";
import {chaveDados} from "../treino/historico";
import {useProgresso} from "./progresso";
import { ExigeConta } from "../componentes/ConviteConta";
import "./flashcards.css";

/**
 * Flashcards no estilo Anki. Endereços:
 *   #/flashcards                          os baralhos
 *   #/flashcards/estudar[/area[/subtema]] estudar tudo, uma área ou um subtema
 *   #/flashcards/cartoes                  todos os cartões
 * A lista de baralhos abre para todos; estudar e ver os cartões pedem a conta, como no Orto (FlashcardsJogo.tsx).
 */
export default function Flashcards({ rota }: { rota: string[] }) {
  const { valor: publicados, tentar } = useIndice();
  useProgresso(); // troca de conta: o estudo recomeça com os dados da outra pessoa (key abaixo)
  const pessoais=usePessoais();
  const [, pagina, area = "", subtema = ""] = rota;
  const comConta = (tela: JSX.Element) => <ExigeConta sobre="flashcards" caminho={"/" + rota.join("/")}>{tela}</ExigeConta>;
  if(pagina==="meus")return comConta(pessoais
    ? <Navegador key={chaveDados+"/meus"} meus baralhos={incluirPessoais([],pessoais)}/>
    : <p role="alert">Não foi possível ler seus cartões neste navegador.</p>);
  if (publicados === undefined) return <EsperaDaRota rota={rota}/>;
  if (publicados === null && !pessoais?.length && pagina!=="agenda") return <section className="fl"><h1>Flashcards</h1><p role="alert">Não foi possível abrir os baralhos. Seu progresso continua guardado. <button type="button" className="fl-link" onClick={tentar}>Tentar de novo</button></p></section>;
  const baralhos=incluirPessoais(publicados??[],pessoais??[]);
  if (!pagina) return <>{!publicados&&<p role="alert">Só foi possível abrir os seus cartões. <button onClick={tentar}>Tentar de novo</button></p>}{!pessoais&&<p role="alert">Não foi possível ler seus cartões neste navegador.</p>}<ListaBaralhos baralhos={baralhos} /></>;
  if(pagina==="agenda")return comConta(<>
    {(!publicados||!pessoais)&&<p role="alert">A agenda está incompleta. {!publicados
      ? <button onClick={tentar}>Tentar abrir os baralhos de novo</button>
      : "Não foi possível ler seus cartões neste navegador."}</p>}
    <AgendaCartoes key={chaveDados} ids={baralhos.flatMap(b=>b.ids)}/>
  </>);
  if(pagina==="amanha")return comConta(<Estudo key={chaveDados+"/amanha"} baralhos={baralhos} caminho="" titulo="Revisões de amanhã" adiantar/>);
  if (pagina === "cartoes" && area) return comConta(<CartaoDaBusca key={chaveDados} baralhos={baralhos} id={area}/>);
  if (pagina === "cartoes") return comConta(<Navegador key={chaveDados} baralhos={baralhos} />);
  const caminho = [area, subtema].filter(Boolean).join("/");
  const itens = pagina === "estudar" ? noRecorte(baralhos, caminho) : [];
  if (!itens.length) return <section className="fl"><h1>Baralho não encontrado</h1><p>Ele pode ter mudado de nome. <a href="#/flashcards">Ver os baralhos</a></p></section>;
  const titulo = subtema ? itens[0].subtema : area ? itens[0].area : "Todos os baralhos";
  return comConta(<Estudo key={chaveDados + "/" + caminho} baralhos={baralhos} caminho={caminho} titulo={titulo} />);
}
