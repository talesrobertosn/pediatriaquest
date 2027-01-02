export function tamanhoVisivel(){
  const tela=window.visualViewport;
  return {largura:window.innerWidth,altura:tela?.height??window.innerHeight,escala:tela?.scale??1};
}

// Não mova uma seleção já visível nem confunda um gesto de zoom com perda de altura.
export function manterNaAltura(alvo:Element){
  const tela=window.visualViewport;
  const y=tela?.offsetTop??0;
  const topo=Math.max(y,document.querySelector(".cabecalho")?.getBoundingClientRect().bottom??0);
  const barra=document.querySelector(".navegacao-mobile")?.getBoundingClientRect();
  const fim=Math.min(y+(tela?.height??innerHeight),barra?.height?barra.top:innerHeight);
  const r=alvo.getBoundingClientRect();
  if(r.height>fim-topo)return;
  const margem=Math.min(6,(fim-topo-r.height)/2);
  const delta=r.bottom>fim?Math.ceil(r.bottom-fim+margem):r.top<topo?Math.floor(r.top-topo-margem):0;
  if(delta)window.scrollBy({top:delta,behavior:"instant"});
}
