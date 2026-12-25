type Conexao={saveData?:boolean;effectiveType?:string};
export function podeAntecipar(caminho:string,conexao?:Conexao){
  return /^figuras\/[a-z0-9-]+\.(?:png|webp)$/i.test(caminho)&&!conexao?.saveData&&
    !["2g","slow-2g"].includes(conexao?.effectiveType??"");
}

// A imagem da pergunta seguinte usa o mesmo endereço da figura visível.
// O navegador pode aproveitar o download em curso sem bloquear o cartão atual.
export function anteciparFigura(caminho:string){
  const conexao=(navigator as Navigator&{connection?:Conexao}).connection;
  if(!podeAntecipar(caminho,conexao))return;
  const timer=window.setTimeout(()=>{
    if(document.hidden||!navigator.onLine)return;
    const imagem=new Image();
    imagem.fetchPriority="low";
    imagem.decoding="async";
    imagem.src=import.meta.env.BASE_URL+"provas/"+caminho;
  },350);
  return ()=>window.clearTimeout(timer);
}
