import {test,expect} from "vitest";
import {readFileSync} from "node:fs";
// @ts-ignore: módulo .mjs sem tipos, usado também pelo script de linha de comando
import {aplicar,conferirMapa,contar} from "../../../scripts/temas/ajustes.mjs";
import {ehUmaDas13,indiceDeResumos} from "./areas";

type Classe={area:string;tema:string;subtema:string};
const ler=(caminho:string)=>JSON.parse(readFileSync(caminho,"utf8"));
const ajustes=ler("scripts/temas/ajustes-temas.json");
const temas:Record<string,Classe>=ler("public/provas/temas.json");
const idsDoTep:string[]=ler("public/provas/catalogo.json").filter((p:{id:string})=>p.id.startsWith("tep-"))
  .flatMap((p:{id:string})=>ler("public/provas/"+p.id+".json").map((q:{numero:number})=>p.id+":"+q.numero));

test("O mapa de correções é coerente e aplicar duas vezes não muda nada",()=>{
  expect(conferirMapa(ajustes)).toEqual([]);
  const base={"tep-1998:1":{area:"Pediatria",tema:"Imunizações",subtema:"Vacinas"},
    "tep-2021:1":{area:"Pediatria",tema:"Sem classificação",subtema:"Sem subtema"},
    "x:1":{area:"Pediatria",tema:"Oncologia",subtema:"Prova de oncologia"}};
  const uma=aplicar(base,ajustes);
  expect(uma["tep-1998:1"]).toEqual({area:"Pediatria",tema:"Imunizações",subtema:"Vacinação e imunobiológicos"});
  expect(uma["tep-2021:1"]).toEqual({area:"Pediatria",tema:"Outros temas",subtema:"Ortopedia"});
  expect(uma["x:1"]).toEqual(base["x:1"]);
  expect(aplicar(uma,ajustes)).toEqual(uma);
});

test("O temas.json publicado já está com as correções; se foi gerado de novo, rode node scripts/temas/aplicar-ajustes.mjs",()=>{
  expect(aplicar(temas,ajustes)).toEqual(temas);
});

test("Toda objetiva do TEP tem tema, salvo as listadas com motivo, e nenhum assunto fica em duas áreas",()=>{
  const c=contar(temas,idsDoTep);
  const deFora=new Set(ajustes.semClassificar.map((s:{id:string})=>s.id));
  const semTema=idsDoTep.filter(id=>!temas[id]||temas[id].tema==="Sem classificação");
  expect(semTema.filter(id=>!deFora.has(id))).toEqual([]);
  expect(c.sem).toBe(semTema.length);
  expect(c.emDuasAreas).toEqual([]);
  for(const area of c.areas.keys()) expect(ehUmaDas13(area)||area==="Outros temas",area).toBe(true);
  const nomes=[...new Set(idsDoTep.map(id=>temas[id].subtema))];
  const semAcentoNemCaixa=new Set(nomes.map(n=>n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")));
  expect(semAcentoNemCaixa.size).toBe(nomes.length);
});

test("Os resumos (os 45 antigos e os novos) continuam achados a partir de um assunto do acervo",()=>{
  const resumos:{id:string;titulo:string;subtemas?:string[];ligacoes?:{questoes:string[]}[]}[]=ler("public/biblioteca-tep.json");
  expect(resumos.length).toBeGreaterThanOrEqual(45);
  const achar=indiceDeResumos(resumos);
  const achados=new Set([...new Set(idsDoTep.map(id=>temas[id].subtema))].map(a=>achar(a)?.id).filter(Boolean));
  // O resumo de uma doença só não tem assunto no acervo: chega-se a ele pelas questões que só ele explica.
  const deDoenca=resumos.filter(r=>!r.subtemas?.length);
  const primeiro=new Map<string,string>();
  for(const r of resumos)for(const q of (r.ligacoes??[]).flatMap(l=>l.questoes))if(!primeiro.has(q))primeiro.set(q,r.id);
  const pelaQuestao=new Set(primeiro.values());
  expect(deDoenca.filter(r=>!pelaQuestao.has(r.id)).map(r=>r.titulo)).toEqual([]);
  expect(resumos.filter(r=>r.subtemas?.length&&!achados.has(r.id)).map(r=>r.titulo)).toEqual([]);
});
