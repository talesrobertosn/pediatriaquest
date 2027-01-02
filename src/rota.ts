import { useEffect, useState } from "react";

export const rotaDoEndereco=()=>location.hash || "#/"+location.pathname.slice(import.meta.env.BASE_URL.length).replace(/(index\.html|\/)$/,"");

/** Telas do aplicativo que têm página própria, com endereço que o Google segue (ele ignora o que vem depois do "#"). */
const COM_PAGINA=/^(resumos(\/[a-z0-9-]+)?|temas|vacinas)$/;
/** O link de uma dessas telas: endereço de verdade quando ela tem página; "#" nas outras e quando há filtro ou trecho. */
export const linkPublico=(caminho:string)=>COM_PAGINA.test(caminho)&&caminho!=="resumos/caderno"?import.meta.env.BASE_URL+caminho+"/":"#/"+caminho;
/** A rota com "#" para onde um link do aplicativo leva, venha ele com "#" ou com o endereço de verdade. */
export function rotaDoLink(destino:string|null|undefined){
  if(destino?.startsWith("#/"))return destino;
  const raiz=import.meta.env.BASE_URL;
  if(!destino?.startsWith(raiz)||!destino.endsWith("/"))return;
  const caminho=destino.slice(raiz.length,-1);
  return COM_PAGINA.test(caminho)?"#/"+caminho:undefined;
}
/** No clique comum, abre a tela sem recarregar o site. Com Ctrl ou botão do meio, vale o endereço de verdade. */
export function navegarSemRecarregar(){
  document.addEventListener("click",e=>{
    if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const link=e.target instanceof Element?e.target.closest("a[href]"):null;
    if(!link||link.hasAttribute("target")||link.hasAttribute("download"))return;
    const destino=link.getAttribute("href"),rota=destino?.startsWith("#")?undefined:rotaDoLink(destino);
    if(!rota)return;
    e.preventDefault();
    if(rota!==rotaDoEndereco())location.hash=rota;
  });
}

/** O que vem depois do "#", separado em caminho e consulta. Ex.: "#/treinar?situacao=erradas". */
const partes = (): [string, string] => {
  const hash = rotaDoEndereco().replace(/^#\/?/, "");
  const corte = hash.indexOf("?");
  // O atlas lê a própria consulta e recomeça quando ela muda: para ele o endereço fica inteiro.
  return corte < 0 || hash.startsWith("atlas?") ? [hash, ""] : [hash.slice(0, corte), hash.slice(corte + 1)];
};
const decodificar = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Rota atual, lida do endereço depois do "#". Ex.: "#/calculadoras/apgar" vira ["calculadoras", "apgar"]. */
const ler = (): string[] => partes()[0].split("/").filter(Boolean).map(decodificar);
/** A consulta do endereço (depois do "?"): filtros que chegam prontos por um link. */
export const lerConsulta = () => new URLSearchParams(partes()[1]);
/** Troca só a consulta, sem criar página nova no histórico nem mexer na rolagem. */
export function trocarConsulta(consulta: string) {
  const alvo = "#/" + partes()[0].replace(/\/+$/, "") + (consulta ? "?" + consulta : "");
  if (window.location.hash !== alvo) window.history.replaceState(window.history.state, "", alvo);
}

export const useRota = (): string[] => {
  const [rota, setRota] = useState<string[]>(ler);
  useEffect(() => {
    const aoMudar = () => {
      setRota(ler());
      window.scrollTo(0, 0);
    };
    // Ao voltar de um caminho público para uma rota com fragmento, pode
    // haver só popstate. Aguarde a restauração da rolagem pelo navegador.
    let pendente:number|undefined;
    const aoVoltar=()=>{
      window.clearTimeout(pendente);
      if(!location.hash)aoMudar();
      else pendente=window.setTimeout(aoMudar,0);
    };
    const aoTrocarFragmento=()=>{
      window.clearTimeout(pendente);
      aoMudar();
    };
    window.addEventListener("hashchange", aoTrocarFragmento);
    window.addEventListener("popstate",aoVoltar);
    return () => {
      window.clearTimeout(pendente);
      window.removeEventListener("hashchange",aoTrocarFragmento);
      window.removeEventListener("popstate",aoVoltar);
    };
  }, []);
  return rota;
};

/** O login e o cadastro são o mesmo formulário. Desmontá-lo ao voltar apaga o recado de confirmação da Gigi. */
export const chaveDaPagina=(rota:string[])=>rota[0]==="conta"&&rota[1]==="criar"?"conta":rota.join("/");
