import {rotaDoEndereco} from "../rota";
import { useEffect, useRef, useState } from "react";
import { TrendingUp, Trophy } from "lucide-react";
import rostoPepe from "../arte/turma/retrato-pepe.webp";
import {lazy,Suspense} from "react";
import {registrarVisita} from "./portal/recentes";
import {RecuperarPagina} from "./RecuperarPagina";
import { LINKS, LINKS_CELULAR, estaEm, href } from "./portal/rotas";
import { Personagem } from "./Personagem";
import { useTurma } from "./Turma";
import "./navegacao.css";

const carregarMenu=()=>import("./portal/Portal");
const MenuModal=lazy(()=>carregarMenu().then(m=>({default:m.MenuModal})));
// Como no Orto, adiantar o menu quando o navegador estiver livre.
if(typeof window!=="undefined"){
  const adiantar=()=>{void carregarMenu().catch(()=>undefined)};
  if(window.requestIdleCallback) window.requestIdleCallback(adiantar,{timeout:6000});
  else window.setTimeout(adiantar,4000);
}

function MenuIndisponivel({fechar}:{fechar:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const caixa=ref.current!;
    caixa.showModal();
    return ()=>caixa.close();
  },[]);
  return <dialog ref={ref} aria-labelledby="menu-falhou" onCancel={fechar} style={{maxWidth:"min(90vw,26rem)",border:0,borderRadius:20,padding:24}}>
    <h2 id="menu-falhou">O menu não carregou</h2>
    <p>Você pode continuar nesta página. Para tentar de novo, salve o que estiver fazendo e recarregue o site.</p>
    <button type="button" className="botao" onClick={fechar}>Continuar aqui</button>{" "}
    <button type="button" className="botao principal" onClick={()=>window.location.reload()}>Recarregar</button>
  </dialog>;
}

/**
 * Os destinos de cima (computador) e de baixo (celular, até 640 px), na ordem do Orto Questões: os principais ficam
 * sempre; os secundários saem quando a barra de cima aperta e continuam no Menu. O botão Menu abre o portal
 * (Ctrl + K abre já na busca). No item atual, quem acompanha o estudo aparece: em cima do link, no computador, e no
 * lugar do ícone, no celular.
 */
// Ordem da folha icones-barra.webp, da esquerda para a direita.
const casas = ["/","/treinar","/resumos","/calculadoras","/cronograma","/desempenho","/menu"];
function IconeBarra({destino}:{destino:string}){
  // A folha não tem o desenho dos temas nem o do ranking: entram ícones da mesma família usada nos botões do site.
  if(destino==="/temas") return <TrendingUp size={23} strokeWidth={2.4}/>;
  if(destino==="/ranking") return <Trophy size={22} strokeWidth={2.3}/>;
  const posicao=casas.indexOf(destino)*100/6+"% center";
  return <i className="navegacao-mobile__arte" style={{maskPosition:posicao,WebkitMaskPosition:posicao}}/>;
}

const lerCaminho = () => "/" + rotaDoEndereco().replace(/^#\/?/, "").replace(/\?.*$/, "").replace(/\/+$/, "");

export function Navegacao({ celular = false }: { atual?: string; celular?: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const [menu, abrir] = useState<"busca" | "menu" | null>(null);
  const { guia, pausa } = useTurma();
  const caminho = lerCaminho();
  useEffect(() => {
    if (celular) return;
    registrarVisita();
    window.addEventListener("hashchange", registrarVisita);
    return () => window.removeEventListener("hashchange", registrarVisita);
  }, [celular]);
  // Ctrl+K / Cmd+K abre o menu já na busca, de qualquer página. Só a barra que está à vista responde.
  useEffect(() => {
    function atalho(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "k" || !nav.current?.offsetWidth || document.querySelector('dialog[open],[aria-modal="true"]')) return;
      e.preventDefault();
      abrir("busca");
    }
    window.addEventListener("keydown", atalho);
    return () => window.removeEventListener("keydown", atalho);
  }, []);
  const atual = (destino: string) => (estaEm(caminho, destino) ? "page" as const : undefined);
  const janela = menu && <RecuperarPagina alternativa={<MenuIndisponivel fechar={()=>abrir(null)}/>}><Suspense fallback={<span role="status">Abrindo menu…</span>}><MenuModal buscar={menu === "busca"} encerrar={() => abrir(null)} caminho={caminho} /></Suspense></RecuperarPagina>;

  if (celular) return <>
    <nav ref={nav} className="navegacao-mobile" aria-label="Navegação móvel">
      {LINKS_CELULAR.map((link) => {
        const aqui = atual(link.destino);
        return <a key={link.destino} href={href(link.destino)} aria-current={aqui}>
          <span className="navegacao-mobile__icone" aria-hidden="true">
            {aqui ? <Personagem quem={guia} tamanho={28} quieto={pausa} movimento="retrato" /> : <IconeBarra destino={link.destino}/>}
            {link.selo && !aqui && <i className="selo-beta selo-beta--ponto" />}
          </span>
          <span className="navegacao-mobile__rotulo">{link.curto ?? link.rotulo}</span>
          {link.selo && <span className="so-leitor">, {link.selo.toLowerCase()}</span>}
        </a>;
      })}
      <button type="button" className="navegacao-mobile__menu" onClick={() => abrir("menu")} aria-haspopup="dialog" aria-expanded={!!menu}>
        <span className="navegacao-mobile__icone" aria-hidden="true"><IconeBarra destino="/menu"/></span>
        <span className="navegacao-mobile__rotulo">Menu</span>
      </button>
    </nav>
    {janela}
  </>;

  return <>
    <nav ref={nav} className="cabecalho__nav cabecalho__nav-principal" aria-label="Principal">
      {LINKS.map((link) => {
        const aqui = atual(link.destino);
        return <a key={link.destino} className={"nav-link" + (link.secundario ? " nav-link--secundario" : "")} href={href(link.destino)} aria-current={aqui}>
          {aqui && <span className="nav-link__guia" data-rosto={guia} aria-hidden="true"><Personagem quem={guia} tamanho={27} quieto={pausa} movimento="retrato" /></span>}
          {link.curto ? <><span className="nav-link__longo">{link.rotulo}</span><span className="nav-link__curto" aria-hidden="true">{link.curto}</span></> : link.rotulo}
          {link.selo && <span className="selo-beta">{link.selo}</span>}
        </a>;
      })}
      <button type="button" className="nav-link nav-link--menu" onClick={() => abrir("menu")} aria-haspopup="dialog" aria-expanded={!!menu} aria-keyshortcuts="Control+K" title="Menu (Ctrl + K)">
        <span className="nav-link--menu__disco" aria-hidden="true" style={{ backgroundImage: "url(" + rostoPepe + ")" }} /><span>Menu</span>
      </button>
    </nav>
    {janela}
  </>;
}
