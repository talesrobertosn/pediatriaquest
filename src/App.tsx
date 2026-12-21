import { Cabecalho } from "./componentes/Cabecalho";
import { BarraCelular } from "./componentes/BarraCelular";
import { Rodape } from "./componentes/Rodape";
import { Calculadora } from "./paginas/Calculadora";
import { Calculadoras } from "./paginas/Calculadoras";
import { Creditos } from "./paginas/Creditos";
import { EmConstrucao } from "./paginas/EmConstrucao";
import { Inicio } from "./paginas/Inicio";
import { Menu } from "./paginas/Menu";
import { NaoEncontrada } from "./paginas/NaoEncontrada";
import { Sobre } from "./paginas/Sobre";
import { useRota } from "./rota";
import { secaoPorId } from "./secoes";

const pagina = (rota: string[]) => {
  const [primeiro, segundo] = rota;
  if (!primeiro) return <Inicio />;
  if (primeiro === "calculadoras") return segundo ? <Calculadora id={segundo} /> : <Calculadoras />;
  if (primeiro === "menu") return <Menu />;
  if (primeiro === "sobre") return <Sobre />;
  if (primeiro === "creditos") return <Creditos />;
  const secao = secaoPorId(primeiro);
  if (secao && !secao.pronto) return <EmConstrucao secao={secao} />;
  return <NaoEncontrada />;
};

export const App = () => {
  const rota = useRota();
  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <Cabecalho atual={rota[0] ?? ""} />
      <p className="faixa-teste">Versão de teste. As calculadoras ainda não foram revisadas pela pediatra: não usar com paciente.</p>
      <main id="conteudo" tabIndex={-1}>{pagina(rota)}</main>
      <Rodape />
      <BarraCelular atual={rota[0] ?? ""} />
    </>
  );
};
