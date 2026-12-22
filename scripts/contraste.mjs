// Auditoria estática de fundos sólidos. Não simula cascata entre seletores, imagens ou transparências.
import {readFileSync,readdirSync} from "node:fs";
import postcss from "postcss";

const arquivos=readdirSync("src",{recursive:true}).filter(a=>a.endsWith(".css"));
const folhas=new Map(arquivos.map(a=>[a,postcss.parse(readFileSync("src/"+a,"utf8"))]));
const escuro=s=>/data-tema=["']?(escuro|noite)/.test(s);
function luminancia(hex){
  const [r,g,b]=hex.match(/../g).map(h=>{
    const v=parseInt(h,16)/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b;
}
function resolver(v,vars){
  for(let i=0;i<8&&v?.startsWith("var(");i++)v=vars[v.slice(4,-1)];
  if(v==="white")return "ffffff";
  if(v==="black")return "000000";
  if(/^#[a-f\d]{3}$/i.test(v))return v.slice(1).replace(/./g,"$&$&");
  if(/^#[a-f\d]{6}$/i.test(v))return v.slice(1);
}
for(const noite of [false,true]){
  let total=0,erros=0;
  const tema=noite?"escuro":"claro";
  const variaveis=(folha,vars)=>{
    folha.walkDecls(/^--/,d=>{
      const s=d.parent.selector;
      if((noite||!escuro(s))&&!s.includes("sepia"))vars[d.prop]=d.value;
    });
    return vars;
  };
  const base=variaveis(folhas.get("estilo.css"),{});
  function medir(texto,fundo,vars,onde){
    const t=resolver(texto,vars),f=resolver(fundo,vars);
    if(!t||!f)return;
    const a=luminancia(t),b=luminancia(f);
    const razao=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    total++;
    if(razao<4.5){
      erros++;
      console.log(tema,onde,"#"+t,"#"+f,razao.toFixed(2));
    }
  }
  for(const t of ["texto","texto-2","marca-forte","erro"])
    for(const f of ["fundo","cartao","cartao-2","marca-veu"])
      medir(base["--ped-"+t],base["--ped-"+f],base,t+"/"+f);
  for(const [arquivo,folha] of folhas){
    const vars=variaveis(folha,{...base});
    if(arquivo.endsWith("TextoEditorial.css"))vars["--ouro"]=base["--ped-aviso-texto"];
    folha.walkRules(r=>{
      if(!noite&&escuro(r.selector)||r.selector.includes("sepia"))return;
      const props=Object.fromEntries(r.nodes.map(d=>[d.prop,d.value]));
      medir(props.color,props.background??props["background-color"],{...vars,...props},arquivo+":"+r.source.start.line+" "+r.selector);
    });
  }
  console.log(tema,total,"pares,",erros,"para conferir");
}
