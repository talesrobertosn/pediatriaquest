import marca from "../arte/marca-504.webp";
import { CalendarDays } from "lucide-react";
import { RODAPE, href } from "./portal/rotas";

/** O rodapé, na estrutura do Orto Questões: a marca à esquerda, três colunas curtas e a linha de baixo. */
export const Rodape = () => (
  <footer className="rodape">
    <div className="rodape-dentro">
      <div className="rodape-grade">
        <div className="rodape-marca">
          <a href="#/" className="rodape-marca__logo marca" aria-label="Ped Questões, página inicial"><img src={marca} alt="" width="900" height="300" loading="lazy" decoding="async"/><img className="letras-noite" src={marca} alt="" aria-hidden="true" loading="lazy" width={900} height={300} decoding="async"/></a>
          <p>Questões do Título de Especialista em Pediatria e de outras provas, com resumos, cronograma e calculadoras.</p>
          <p className="rodape-marca__autor">Da mesma casa do Orto Questões.</p>
        </div>
        {RODAPE.map((coluna) => (
          <nav key={coluna.titulo} className="rodape-coluna" aria-label={coluna.titulo}>
            <p className="rodape-coluna__titulo">{coluna.titulo}</p>
            <div className="rodape-coluna__links">
              {coluna.titulo==="Estudar"&&<><a href={import.meta.env.BASE_URL+"provas-anteriores/"}>Provas anteriores com gabarito</a><a href={import.meta.env.BASE_URL+"questoes/"}>Questões por tema</a></>}
              {coluna.titulo==="Projeto"&&<a href={import.meta.env.BASE_URL+"banco-de-questoes-de-pediatria/"}>Tudo o que o site tem</a>}
              {coluna.titulo==="Projeto"&&<a href={import.meta.env.BASE_URL+"blog/"}>Blog do Ped Questões</a>}
              {coluna.links.map(([destino, rotulo]) => {
                const destaque = destino === "/cronograma";
                return <a key={destino} href={href(destino)} className={destaque ? "rodape-coluna__destaque" : undefined}>{destaque && <CalendarDays size={15} aria-hidden="true"/>}{rotulo}</a>;
              })}
            </div>
          </nav>
        ))}
      </div>
      <div className="rodape-base">
        <p className="rodape-base__aviso">Ferramentas de apoio ao estudo e ao plantão; não substituem o julgamento clínico.</p>
        <p className="rodape-base__frase">Estude com constância. A prova agradece.</p>
        <p className="rodape-base__nome">© {new Date().getFullYear()} Ped Questões · pedquestoes.com.br</p>
      </div>
    </div>
  </footer>
);
