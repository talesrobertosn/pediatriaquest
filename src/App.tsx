import {NotaCalculadoras} from "./calculadoras/Responsabilidade";
import {EsperaTurma} from "./componentes/EsperaTurma";
import { RecuperarPagina } from "./componentes/RecuperarPagina";
import { Aplicativo } from "./componentes/Aplicativo";
import {atualizarPagina} from "./sitePublico";
import { lazy, Suspense, useEffect } from "react";
const Exantemas=lazy(()=>import("./exantemas/Pagina"));
const Investiga=lazy(()=>import("./investiga/Pagina"));
const AvisoSite=lazy(()=>import("./admin/AvisoSite"));
const AvisoLimite=lazy(()=>import("./componentes/AvisoLimite"));
const Nacional=lazy(()=>import("./treino/nacional/Nacional"));
const Admin=lazy(()=>import("./admin/Admin"));
const Flashcards=lazy(()=>import("./flashcards/Pagina"));
const Planos=lazy(()=>import("./paginas/Planos"));
const Login=lazy(()=>import("./treino/Login"));
const Vacinas = lazy(() => import("./biblioteca/vacinas/Pagina"));
const Biblioteca = lazy(()=>import("./biblioteca/Biblioteca").then(m=>({default:m.Biblioteca})));
const Treinar = lazy(()=>import("./paginas/Treinar").then(m=>({default:m.Treinar})));
// Só em npm run dev: a página em que o Tales guarda livros, provas e planilhas no próprio computador.
const BibliotecaLocal = import.meta.env.DEV ? lazy(()=>import("./biblioteca/BibliotecaLocal")) : null;
const Animacoes = import.meta.env.DEV ? lazy(()=>import("./paginas/Animacoes")) : null;
const Atlas3D = lazy(()=>import("./atlas3d/PaginaAtlas").then(m=>({default:m.PaginaAtlas})));
const estudo = ["provas","treinar","sessao","cronograma","minha-pagina","conquistas","desempenho","favoritas","erros","revisao","temas","questao"];
// Páginas que só existem com conta: o visitante vê o convite, como no Orto. O resto da área de estudo abre para todos,
// e a própria página decide o que mostra (exemplo, começo da lista ou a questão só para ler).
const soComConta = { favoritas:"favoritas", erros:"erros", revisao:"revisao" } as const;
import { AguardaConta, ExigeConta } from "./componentes/ConviteConta";
import {rotaDePerfil} from "./treino/passosPerfil";
const CompletarPerfil=lazy(()=>import("./componentes/CompletarPerfil"));
import { Passeio } from "./componentes/Passeio";
import { Balao } from "./componentes/Balao";
import { Cabecalho } from "./componentes/Cabecalho";
import { BarraCelular } from "./componentes/BarraCelular";
import { Rodape } from "./componentes/Rodape";
const Calculadora=lazy(()=>import("./paginas/Calculadora").then(m=>({default:m.Calculadora})));
const Calculadoras=lazy(()=>import("./paginas/Calculadoras").then(m=>({default:m.Calculadoras})));
const Creditos=lazy(()=>import("./paginas/Creditos").then(m=>({default:m.Creditos})));
const EmConstrucao=lazy(()=>import("./paginas/EmConstrucao").then(m=>({default:m.EmConstrucao})));
const Inicio=lazy(()=>import("./paginas/Inicio").then(m=>({default:m.Inicio})));
const Menu=lazy(()=>import("./paginas/Menu").then(m=>({default:m.Menu})));
const NaoEncontrada=lazy(()=>import("./paginas/NaoEncontrada").then(m=>({default:m.NaoEncontrada})));
const Sobre=lazy(()=>import("./paginas/Sobre").then(m=>({default:m.Sobre})));
import { chaveDaPagina, lerConsulta, useRota } from "./rota";
import { secaoPorId } from "./secoes";

/** O filtro do link sobrevive a entrar na conta. */
const comConsulta = () => { const c = lerConsulta().toString(); return c ? "?" + c : ""; };

const Ranking=lazy(()=>import("./treino/ranking/Pagina"));
const CondicoesAssinatura=lazy(()=>import("./paginas/CondicoesAssinatura"));
const Emails=lazy(()=>import("./paginas/Emails"));
const Institucional=lazy(()=>import("./paginas/Institucional"));
function ContaAntiga(){
  useEffect(()=>{window.location.replace("#/minha-pagina")},[]);
  return null;
}

const pagina = (rota: string[]) => {
  const [primeiro, segundo] = rota;
  if(primeiro==="exantemas")return <AguardaConta><Exantemas id={segundo}/></AguardaConta>;
  if(primeiro==="investiga")return <AguardaConta><Investiga/></AguardaConta>;
  if(primeiro==="simulado-nacional")return <AguardaConta><Suspense fallback={<p role="status">Abrindo o simulado…</p>}><Nacional edicao={segundo??lerConsulta().get("edicao")}/></Suspense></AguardaConta>;
  if(primeiro==="flashcards")return <Suspense fallback={<p role="status">Abrindo os flashcards…</p>}><Flashcards rota={rota}/></Suspense>;
  if(primeiro==="planos")return <Suspense fallback={<p role="status">Abrindo planos…</p>}><Planos/></Suspense>;
  if(primeiro==="ranking"&&!segundo)return <Suspense fallback={<p role="status">Abrindo o ranking…</p>}><Ranking/></Suspense>;
  if(primeiro==="minha-conta")return <ContaAntiga/>;
  if(primeiro==="termos"||primeiro==="privacidade"||primeiro==="contato")return <Institucional pagina={primeiro}/>;
  if(primeiro==="emails")return <Emails/>;
  if(primeiro==="condicoes-assinatura")return <CondicoesAssinatura/>;
  if(primeiro==="conta")return <Suspense fallback={<EsperaTurma>Abrindo acesso…</EsperaTurma>}><Login/></Suspense>;
  if(Animacoes && primeiro==="animacoes") return <Animacoes/>;
  if(BibliotecaLocal&&primeiro==="biblioteca-local")return <Suspense fallback={<p role="status">Abrindo a biblioteca local…</p>}><BibliotecaLocal/></Suspense>;
  if (primeiro === "vacinas") return <Suspense fallback={<p role="status">Abrindo calendário…</p>}><Vacinas /></Suspense>;
  if(primeiro==="resumos") return <Suspense fallback={<p role="status">Abrindo biblioteca…</p>}><Biblioteca id={segundo&&segundo+comConsulta()}/></Suspense>;
  if (primeiro==="atlas" || primeiro?.startsWith("atlas?")) return <Suspense fallback={<p role="status">Abrindo o atlas…</p>}><Atlas3D/></Suspense>;
  if (estudo.includes(primeiro)) {
    const area = <Suspense fallback={<EsperaTurma>Abrindo área de estudo…</EsperaTurma>}><Treinar rota={rota}/></Suspense>;
    const sobre = primeiro==="minha-pagina" && segundo ? "pagina" : soComConta[primeiro as keyof typeof soComConta];
    return sobre ? <ExigeConta sobre={sobre} caminho={"/"+rota.join("/")+comConsulta()}>{area}</ExigeConta> : <AguardaConta>{area}</AguardaConta>;
  }
  if (!primeiro) return <Inicio />;
  if (primeiro === "calculadoras") return segundo ? <Suspense fallback={<p role="status">Abrindo calculadora…</p>}><Calculadora id={segundo} /></Suspense> : <Calculadoras />;
  if (primeiro === "menu") return <Menu />;
  if (primeiro === "sobre") return <Sobre />;
  if (primeiro === "creditos") return <Creditos />;
  const secao = secaoPorId(primeiro);
  if (secao && !secao.pronto) return <EmConstrucao secao={secao} />;
  return <NaoEncontrada />;
};

export const App = () => {
  const rota = useRota();
  useEffect(()=>{void atualizarPagina(rota)},[rota]);
  const pular=<a className="pular" href="#conteudo" onClick={e => { e.preventDefault(); document.getElementById("conteudo")?.focus(); }}>Pular para o conteúdo</a>;
  // O painel tem a própria moldura e não recomeça ao trocar de tela: o editor guarda o que está sendo escrito.
  if(rota[0]==="admin")return <>{pular}<RecuperarPagina><Suspense fallback={<main id="conteudo" tabIndex={-1}><p role="status">Verificando acesso…</p></main>}><Admin rota={rota}/></Suspense></RecuperarPagina></>;
  return (
    <>
      {pular}
      <Cabecalho atual={["sessao","questao"].includes(rota[0])?"treinar":rota[0] ?? ""} />
      {import.meta.env.PROD && <Aplicativo pagina={rota[0]} />}
      {import.meta.env.VITE_AVISOS_PED==="1"&&!["sessao","questao","conta"].includes(rota[0])&&<Suspense fallback={null}><AvisoSite/></Suspense>}
      {import.meta.env.VITE_LIMITES_HABILITADOS==="true"&&!["sessao","questao","conta"].includes(rota[0])&&<Suspense fallback={null}><AvisoLimite/></Suspense>}
      <main id="conteudo" tabIndex={-1}>{rota[0] && !["exantemas","investiga","animacoes","simulado-nacional","planos","ranking","condicoes-assinatura","emails","conta","calculadoras","treinar","provas","menu","cronograma","resumos","vacinas","erros","favoritas","revisao","biblioteca-local"].includes(rota[0]) && !rota[1] && <Passeio rota={rota[0]} />}
        {!!rota.length && rotaDePerfil(rota) && <Suspense fallback={null}><CompletarPerfil/></Suspense>}
        <div className="folha" key={chaveDaPagina(rota)}>
          <RecuperarPagina>
            <Suspense fallback={<EsperaTurma>Abrindo página…</EsperaTurma>}>{pagina(rota)}</Suspense>
          </RecuperarPagina>
        </div>
        {["calculadoras","emergencia"].includes(rota[0]) && <NotaCalculadoras/>}
      </main>
      {rota[0]!=="exantemas" && rota[0]!=="investiga" && rota[0]!=="animacoes" && rota[0]!=="biblioteca-local" && !rota[1] && <Passeio rota={rota[0] ?? "inicio"} rodape />}
      <Rodape />
      <Balao />
      <BarraCelular atual={rota[0]==="sessao"?"treinar":rota[0] ?? ""} />
    </>
  );
};
