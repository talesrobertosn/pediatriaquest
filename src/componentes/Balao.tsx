import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {BookOpen} from "lucide-react";
import {encerrarFala,fecharBalao,emSilencio,prepararFalas,registrarVisita,tempoDeLeitura,tocarNaTurma,useBalao} from "./conversa";
import type {Dica} from "./falas";
import {posicionar,type Caixa,type Lugar,type Obstaculo} from "./posicaoBalao";
import {nomes,useTurma} from "./Turma";
import type {Quem} from "./Personagem";
import "./balao.css";

const caixaDe=(el:Element):Caixa=>{const r=el.getBoundingClientRect();return {x:r.left,y:r.top,l:r.width,a:r.height}};
/** O desenho dentro do botão. O recorte tem folga em volta, e o balão encosta no bicho, não no recorte. */
function corpo(ancora:HTMLElement):Caixa{
  const c=caixaDe(ancora);
  return {x:c.x+c.l*.12,y:c.y+c.a*.06,l:c.l*.76,a:c.a*.9};
}
const MASCOTES=".ator,.caminhante";
/** O que o balão evita: botões e links, os outros dois da turma e, se der, o texto da página. */
function obstaculo(el:Element):Obstaculo{
  if(el instanceof HTMLElement&&el.matches(MASCOTES)){
    // Tatá dorme deitado: a metade de cima do recorte dele é chão vazio.
    const c=corpo(el),vazio=el.matches(".ator-tata,[data-quem=tata]")?c.a*.35:0;
    return {...c,y:c.y+vazio,a:c.a-vazio,peso:.4};
  }
  return {...caixaDe(el),peso:el.matches("h1,h2,h3,p")?.05:el.matches(".cabecalho")?.3:1};
}
function obstaculos(balao:HTMLElement,ancora:HTMLElement):Obstaculo[]{
  const itens=[...document.querySelectorAll("a[href],button,input,select,textarea,summary,.cabecalho,h1,h2,h3,p")]
    .filter(el=>!balao.contains(el)&&el!==ancora&&!el.matches(".chamar,.abajur")&&!el.closest("[inert]"));
  return itens.map(obstaculo).filter(c=>c.l>1&&c.a>1&&c.y<innerHeight&&c.y+c.a>0&&c.x<innerWidth&&c.x+c.l>0);
}
const fonteDaDica=({livro,edicao,pagina}:Dica["fonte"])=>
  `${livro}, ${edicao}, ${typeof pagina==="number"||/^\d/.test(pagina)?"p. ":""}${pagina}`;
const quemE=(el:HTMLElement)=>(el.dataset.ator??el.dataset.turma) as Quem|undefined;

/** O balão de fala da turma. Um só para o site inteiro, montado em App.tsx. */
export function Balao(){
  const atual=useBalao();
  const {pausa}=useTurma();
  const folha=useRef<HTMLDivElement>(null);
  const [lendo,ler]=useState(false);
  const vez=atual?.vez;

  // As figuras soltas pela página também respondem ao toque. Quem usa teclado tem os mesmos três nos botões do
  // quarto e do rodapé.
  useEffect(()=>{
    registrarVisita();
    const solta=(alvo:EventTarget|null)=>{
      if(!(alvo instanceof Element)||alvo.closest("a,button,label,summary,dialog,[role=button]"))return null;
      return alvo.closest<HTMLElement>("img[data-turma],.animado[data-ator]");
    };
    const tocar=(e:MouseEvent)=>{const el=solta(e.target),quem=el&&quemE(el);if(el&&quem)void tocarNaTurma(quem,el)};
    const perto=(e:PointerEvent)=>{
      if(e.target instanceof Element&&e.target.closest("img[data-turma],.animado[data-ator],"+MASCOTES))prepararFalas();
    };
    document.addEventListener("click",tocar);
    document.addEventListener("pointerover",perto,{passive:true});
    window.addEventListener("hashchange",fecharBalao);
    return ()=>{
      document.removeEventListener("click",tocar);
      document.removeEventListener("pointerover",perto);
      window.removeEventListener("hashchange",fecharBalao);
      fecharBalao();
    };
  },[]);

  // Lugar, e depois a companhia: rolagem e passeio levam o balão junto.
  useLayoutEffect(()=>{
    const el=folha.current;
    if(!atual||!el)return;
    const {ancora}=atual;
    let lugar:Lugar,base:Caixa,quadro=0;
    const aplicar=(c:Caixa)=>{
      const x=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,lugar.x+c.x-base.x)),y=lugar.y+c.y-base.y;
      el.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px)`;
      el.dataset.lado=lugar.lado;
      const vertical=lugar.lado==="cima"||lugar.lado==="baixo";
      const alvo=vertical?c.x+c.l/2-x:c.y+c.a*.4-y,fim=vertical?el.offsetWidth:el.offsetHeight;
      el.style.setProperty("--rabo",Math.max(22,Math.min(fim-22,alvo))+"px");
    };
    const calcular=()=>{
      base=corpo(ancora);
      lugar=posicionar(base,{l:el.offsetWidth,a:el.offsetHeight},{l:document.documentElement.clientWidth,a:innerHeight},obstaculos(el,ancora));
      aplicar(base);
    };
    const seguir=()=>{
      if(!ancora.isConnected||emSilencio())return fecharBalao();
      const c=corpo(ancora);
      if(c.y+c.a<0||c.y>innerHeight)return fecharBalao();
      aplicar(c);
      quadro=requestAnimationFrame(seguir);
    };
    calcular();
    quadro=requestAnimationFrame(seguir);
    window.addEventListener("resize",calcular);
    return ()=>{cancelAnimationFrame(quadro);window.removeEventListener("resize",calcular)};
  },[atual?.ancora,vez]);

  // O gesto curto das figuras soltas, que não têm pose própria para trocar.
  useEffect(()=>{
    const ancora=atual?.ancora;
    if(!ancora||pausa||!ancora.matches("img,.animado"))return;
    ancora.dataset.falando=atual.fala.quem;
    return ()=>{delete ancora.dataset.falando};
  },[atual?.ancora,vez,pausa]);

  useEffect(()=>{if(!atual)ler(false)},[atual]);
  // Some sozinho. O tempo para enquanto a pessoa está com o ponteiro ou o foco no balão, ou em outra aba.
  useEffect(()=>{
    if(!vez||!atual||lendo)return;
    const {texto,abertura,dica,dorme}=atual.fala;
    let falta=dorme?6000:tempoDeLeitura(texto+(abertura??""))+(dica?2500:0),inicio=Date.now(),timer=0;
    const contar=()=>{
      clearTimeout(timer);
      if(document.hidden)falta-=Date.now()-inicio;
      else{inicio=Date.now();timer=window.setTimeout(encerrarFala,Math.max(400,falta))}
    };
    contar();
    document.addEventListener("visibilitychange",contar);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",contar)};
  },[vez,lendo]);

  useEffect(()=>{
    if(!atual)return;
    const {ancora}=atual;
    const fora=(e:PointerEvent)=>{
      const alvo=e.target as Node;
      if(!folha.current?.contains(alvo)&&!ancora.contains(alvo))fecharBalao();
    };
    const tecla=(e:KeyboardEvent)=>{
      const link=folha.current?.querySelector("a"),foco=document.activeElement;
      if(e.key==="Escape"){
        if(foco===link)ancora.focus();
        fecharBalao();
      }else if(e.key==="Tab"&&link){
        // O link do balão entra na ordem do teclado logo depois de quem falou.
        if(foco===ancora&&!e.shiftKey){e.preventDefault();link.focus()}
        else if(foco===link){ancora.focus();if(e.shiftKey)e.preventDefault()}
      }
    };
    document.addEventListener("pointerdown",fora);
    document.addEventListener("keydown",tecla);
    return ()=>{document.removeEventListener("pointerdown",fora);document.removeEventListener("keydown",tecla)};
  },[atual]);

  const fala=atual?.fala;
  return createPortal(<div className="balao-turma" aria-live="polite" aria-atomic="true">
    {fala&&<div className="balao" key={vez} ref={folha} data-quem={fala.quem} data-quieto={pausa||undefined}
      onPointerEnter={e=>{if(e.pointerType==="mouse")ler(true)}} onPointerLeave={()=>ler(false)}
      onFocus={()=>ler(true)} onBlur={()=>ler(false)}
      onClick={e=>{if(!(e.target as Element).closest("a")&&!getSelection()?.toString())fecharBalao()}}>
      <span className="balao__nome">{nomes[fala.quem]}<span className="so-leitor">: </span></span>
      <span>{fala.abertura&&<span className="balao__abertura">{fala.abertura} </span>}{fala.texto}</span>
      {fala.dica&&<span className="balao__pe">
        <small>{fonteDaDica(fala.dica.fonte)}</small>
        <a href={"#/resumos/"+encodeURIComponent(fala.dica.resumo)} onClick={fecharBalao}><BookOpen size={15} aria-hidden="true"/>Ver no resumo</a>
      </span>}
    </div>}
  </div>,document.body);
}
