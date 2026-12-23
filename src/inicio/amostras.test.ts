import {existsSync,readFileSync,readdirSync} from "node:fs";
import {expect,it} from "vitest";
import {CARTAS,CASO,MANCHAS} from "./amostras";
const json=(a:string)=>JSON.parse(readFileSync(a,"utf8"));
const lisa=(s:string)=>s.replace(/==|\[\[.*?\]\]/g,"").replace(/\s+/g," ").replace(/[.\s]+$/,"").toLowerCase();

it("as fotos do Início são da doença certa e têm ficha",()=>{
  const d=json("public/exantemas/doencas.json"),ds=(Array.isArray(d)?d:d.doencas) as {id:string;nome:string;figuras?:{arquivo:string}[]}[];
  for(const m of MANCHAS){
    const f=ds.find(x=>x.id===m.id)!;
    expect(f.nome).toBe(m.certa);
    expect(m.opcoes).toContain(m.certa);
    for(const o of m.opcoes) expect(ds.map(x=>x.nome)).toContain(o);
    expect(f.figuras?.map(x=>x.arquivo)).toContain(m.arquivo);
    expect(existsSync("public/figuras/"+m.arquivo)).toBe(true);
  }
});
it("o caso do Início é um caso do Investiga",()=>{
  const rotulos=new Map(json("public/investiga/achados.json").grupos.flatMap((g:{itens:{id:string;rotulo:string}[]})=>g.itens.map(i=>[i.id,i.rotulo])));
  expect(CASO.ids.map(i=>rotulos.get(i))).toEqual(CASO.achados);
  expect(json("public/investiga/casos.json").some((c:{esperado:string;marcados:string[]})=>c.esperado===CASO.esperado&&c.marcados.join()===CASO.ids.join())).toBe(true);
  expect(CASO.opcoes).toContain(CASO.certa);
});
it("os cartões do Início são iguais aos do baralho",()=>{
  const todos=readdirSync("public/flashcards",{recursive:true}).map(String).filter(a=>a.includes("/")&&a.endsWith(".json"))
    .flatMap(a=>json("public/flashcards/"+a).cartoes as {id:string;frente:string;verso:string}[]);
  for(const c of CARTAS){const o=todos.find(x=>x.id===c.id)!;expect(lisa(c.frente)).toBe(lisa(o.frente));expect(lisa(c.verso)).toBe(lisa(o.verso))}
});
it("toda foto aberta tem autor, licença e origem, e está em alguma ficha",()=>{
  const fotos=json("src/exantemas/fotosAbertas.json") as {arquivo:string;autor:string;licenca:string;enderecoLicenca:string;pagina:string}[];
  const texto=readFileSync("public/exantemas/doencas.json","utf8");
  expect(readdirSync("public/figuras/exantemas").map(a=>"exantemas/"+a).sort()).toEqual(fotos.map(f=>f.arquivo).sort());
  for(const f of fotos){
    expect(f.autor.length).toBeGreaterThan(1);
    expect(f.pagina).toMatch(/^https:\/\/(commons\.wikimedia\.org|wwwn\.cdc\.gov\/phil|pmc\.ncbi\.nlm\.nih\.gov\/articles)\//);
    if(!f.licenca.startsWith("Dom")) expect(f.enderecoLicenca).toContain("creativecommons.org");
    expect(texto).toContain(f.arquivo);
  }
});
