import {readFileSync,readdirSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test} from "vitest";
import {Turma} from "../componentes/Turma";
import {Casca} from "./Casca";
import {partes} from "./rotas";

const pasta="src/admin/";
const arquivos=["Casca.tsx","Tela.tsx",...readdirSync(pasta+"modulos").map(n=>"modulos/"+n),...readdirSync(pasta+"ui").map(n=>"ui/"+n),...readdirSync(pasta+"dados").filter(n=>!n.includes(".test.")).map(n=>"dados/"+n)];
const fonte=(n:string)=>readFileSync(pasta+n,"utf8");

test("Todas as partes montam na moldura, com um título e o caminho marcado",()=>{
  Object.assign(globalThis,{localStorage:{getItem:()=>null},matchMedia:()=>({matches:false}),location:{hash:"#/admin"}});
  for(const p of partes){
    const html=renderToStaticMarkup(createElement(Turma,null,createElement(Casca,{rota:["admin",p.id],dados:{cadastros:3,recentes:2,copias:1,atualizado:"2026-12-23T12:00:00Z"},conferir:async()=>true})));
    expect(html.match(/<h1/g),p.id).toHaveLength(1);
    expect(html,p.id).toContain('aria-current="page"');
    expect(html.match(/<main/g),p.id).toHaveLength(1);
  }
});
test("Nenhum preço digitado nas telas novas",()=>{
  for(const n of arquivos)expect(fonte(n),n).not.toMatch(/R\$\s*\d|\b(7980|41880|71760|3990|20940|35880)\b/);
});
test("As telas novas só consultam o servidor pela leitura única",()=>{
  for(const n of arquivos.filter(n=>n!=="dados/usarFonte.tsx"))expect(fonte(n),n).not.toMatch(/\.rpc\(|\.from\(["']|functions\.invoke|fetch\(/);
});
test("Texto do painel sem travessão e sem emoji",()=>{
  for(const n of [...arquivos,"rotas.ts"])expect(fonte(n),n).not.toMatch(/—|\p{Extended_Pictographic}/u);
});
test("O CSS da moldura fica preso ao painel",()=>{
  const css=(fonte("casca.css")+fonte("crescer.css")).replace(/\/\*[\s\S]*?\*\//g,"");
  for(const [,seletor] of css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g))
    if(!/^(to|\d+%)$/.test(seletor.trim()))expect(seletor).toMatch(/\.pn/);
});
