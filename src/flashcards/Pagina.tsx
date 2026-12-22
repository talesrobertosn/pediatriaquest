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
  const { valor: baralhos, tentar } = useIndice();
  useProgresso(); // troca de conta: o estudo recomeça com os dados da outra pessoa (key abaixo)
  if (baralhos === undefined) return <p role="status">Abrindo os baralhos…</p>;
  if (baralhos === null) return <section className="fl"><h1>Flashcards</h1><p role="alert">Não foi possível abrir os baralhos. Seu progresso continua guardado. <button type="button" className="fl-link" onClick={tentar}>Tentar de novo</button></p></section>;
  const [, pagina, area = "", subtema = ""] = rota;
  if (!pagina || !baralhos.length) return <ListaBaralhos baralhos={baralhos} />;
  const comConta = (tela: JSX.Element) => <ExigeConta sobre="flashcards" caminho={"/" + rota.join("/")}>{tela}</ExigeConta>;
  if (pagina === "cartoes" && area) return comConta(<CartaoDaBusca baralhos={baralhos} id={area}/>);
  if (pagina === "cartoes") return comConta(<Navegador baralhos={baralhos} />);
  const caminho = [area, subtema].filter(Boolean).join("/");
  const itens = pagina === "estudar" ? noRecorte(baralhos, caminho) : [];
  if (!itens.length) return <section className="fl"><h1>Baralho não encontrado</h1><p>Ele pode ter mudado de nome. <a href="#/flashcards">Ver os baralhos</a></p></section>;
  const titulo = subtema ? itens[0].subtema : area ? itens[0].area : "Todos os baralhos";
  return comConta(<Estudo key={chaveDados + "/" + caminho} baralhos={baralhos} caminho={caminho} titulo={titulo} />);
}
