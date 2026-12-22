import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
// @ts-ignore: módulo .mjs sem tipos, usado também pelo script de linha de comando
import {publicarProva} from "../../../scripts/comentarios/publicacao.mjs";
import {aplicarEdicao,aplicarNoComentario} from "../../treino/edicoes";
import type {Questao} from "../../treino/tipos";
import {AtalhosAdmin} from "./AtalhosAdmin";
import {destinos,inserirFigura,legendaValida,limparLegenda,montarExportacao,paraEdicao,paraFormulario,problemas} from "./formulario";
import {medidas,nomeSeguro} from "./imagensQuestao";

const host="https://abcdefghijklmnopqrst.supabase.co", bucket=host+"/storage/v1/object/public/ped-questoes/";
beforeEach(()=>vi.stubGlobal("__CONTA_PED__",{url:host,chave:"publica"}));
afterEach(()=>vi.unstubAllGlobals());

const q={id:"tep-2021:17",numero:17,enunciado:"Enunciado",alternativas:["um","dois","três","quatro"],gabarito:"B",imagem:"figuras/2021-17.png",
  area:"Pediatria",tema:"Ética",subtema:"Alta",prova:{id:"tep-2021",nome:"TEP 2021",ano:2021,tipo:"objetiva",total:1,corrigidas:1,fonte:""}} as Questao;
const c={conceito:"Abertura.\n\n### Primeira\n\nTexto um.\n\n### Segunda\n\nTexto dois.",correta:"**B: dois.** Sim.",incorretas:{A:"Não A.",C:"Não C."},
  referencias:[{livro:"Tratado",edicao:"6ª ed.",pagina:43},"Norma solta"],geradoEm:"2026-12-22",conferido:true};
const form=()=>paraFormulario(q,q,c);
const figura={arquivo:bucket+"tep-2021/17/1-alta.webp",legenda:"Fonte: Tratado, Fig. 1, p. 43. Veja a seta."};
const linha="![Fonte: Tratado, Fig. 1, p. 43. Veja a seta.]("+figura.arquivo+")";

test("Abrir e salvar sem mexer não gera edição",()=>expect(paraEdicao(form(),q,c)).toEqual({}));

test("Só o que mudou vira edição, e abrir de novo devolve o mesmo formulário",()=>{
  const f={...form(),enunciado:"Outro ",gabarito:"",tema:"Bioética",manterImagem:false,alerta:"Mudou.",conferido:false};
  const e=paraEdicao(f,q,c);
  expect(e).toEqual({enunciado:"Outro",tema:"Bioética",gabarito:null,imagem:null,comentario:{alerta:"Mudou.",conferido:false}});
  const volta=paraFormulario(q,aplicarEdicao(q,e),aplicarNoComentario(c,e.comentario));
  expect(paraEdicao(volta,q,c)).toEqual(e);
});
test("Apagar o alerta fica registrado, e a letra do gabarito não leva análise de errada",()=>{
  expect(paraEdicao({...form(),alerta:""},q,{...c,alerta:"Velho"}).comentario).toEqual({alerta:""});
  expect(paraEdicao({...form(),gabarito:"C"},q,c).comentario).toEqual({incorretas:{A:"Não A."}});
});

test("Os destinos seguem as seções do comentário; sem comentário, só a questão",()=>{
  expect(destinos(form(),q).map(d=>d.valor)).toEqual(["conceito.0","conceito.1","conceito.2","conceito.fim","correta","incorretas.A","incorretas.C","questao"]);
  expect(destinos(form(),q)[1].rotulo).toContain("Primeira");
  expect(destinos(paraFormulario(q,q,null),q).map(d=>d.valor)).toEqual(["questao"]);
});
test("A figura entra no fim da seção escolhida e a marca de conferido cai",()=>{
  const f=inserirFigura(form(),"conceito.1",figura);
  expect(f.conceito).toBe("Abertura.\n\n### Primeira\n\nTexto um.\n\n"+linha+"\n\n### Segunda\n\nTexto dois.");
  expect(f.conferido).toBe(false);
  expect(inserirFigura(form(),"conceito.0",figura).conceito).toBe("Abertura.\n\n"+linha+"\n\n### Primeira\n\nTexto um.\n\n### Segunda\n\nTexto dois.");
  for(const d of ["conceito.2","conceito.fim"]) expect(inserirFigura(form(),d,figura).conceito.endsWith("Texto dois.\n\n"+linha)).toBe(true);
  expect(inserirFigura(form(),"incorretas.A",figura).incorretas.A).toBe("Não A.\n\n"+linha);
  const naQuestao=inserirFigura(form(),"questao",figura);
  expect(naQuestao).toMatchObject({figuras:[figura],conferido:true});
  expect(problemas(f,q)).toEqual([]);
});

test("A legenda começa por Fonte e não quebra a linha da figura",()=>{
  expect(["Fonte: ","Tratado, p. 1","fonte: Tratado"].some(legendaValida)).toBe(false);
  expect(legendaValida("Fonte: Tratado, p. 1")).toBe(true);
  expect(limparLegenda(" Fonte: Livro [[p. 1]]\nveja ")).toBe("Fonte: Livro ((p. 1)) veja");
});
test("O que impede de salvar",()=>{
  expect(problemas({...form(),enunciado:" "},q)).toHaveLength(1);
  expect(problemas({...form(),alternativas:["um","","três","quatro"]},q)).toHaveLength(1);
  expect(problemas({...form(),correta:""},q)).toHaveLength(1);
  expect(problemas({...form(),correta:"Sim.\n![Fonte: site](https://outro.example/a.webp)"},q)[0]).toContain("endereço");
  expect(problemas({...form(),conceito:"![Sem fonte](figuras/a.jpeg)"},q)[0]).toContain("Fonte:");
  expect(problemas(paraFormulario(q,q,null),q)).toEqual([]);
});

test("A exportação sai no formato de origem e passa pelo publicador",()=>{
  const f=inserirFigura(inserirFigura({...form(),gabarito:"C",tema:"Bioética"},"conceito.1",figura),"questao",figura);
  const edicao=paraEdicao(f,q,c);
  const s=montarExportacao([{original:q,questao:aplicarEdicao(q,edicao),comentario:aplicarNoComentario(c,edicao.comentario),edicao}],"2026-12-22T12:00:00.000Z");
  const destino="figuras/editor/tep-2021-17-1-alta.webp";
  expect(s.imagens).toEqual([{baixar:figura.arquivo,guardar:"public/"+destino}]);
  expect(s.temas).toEqual({"tep-2021:17":{area:"Pediatria",tema:"Bioética",subtema:"Alta"}});
  expect(s.provas["tep-2021"]).toEqual([{numero:17,enunciado:"Enunciado",alternativas:q.alternativas,gabarito:"C",imagem:q.imagem,figuras:[{...figura,arquivo:destino}]}]);
  const {saida,erros}=publicarProva("tep-2021",s.comentarios["tep-2021"],s.provas["tep-2021"]);
  expect(erros).toEqual([]);
  expect(saida[17].conceito).toContain("("+destino+")");
  expect(JSON.stringify(s.comentarios)).not.toContain("supabase");
});
test("Um comentário real do acervo abre, recebe figura e continua inteiro",()=>{
  const numero=17, real=JSON.parse(readFileSync("public/provas/comentarios/tep-2021.json","utf8"))[numero];
  const bruta=JSON.parse(readFileSync("public/provas/tep-2021.json","utf8")).find((x:{numero:number})=>x.numero===numero);
  const questao={...q,imagem:undefined,...bruta} as Questao, f=paraFormulario(questao,questao,real);
  expect(paraEdicao(f,questao,real)).toEqual({});
  for(const d of destinos(f,questao)){
    const g=inserirFigura(f,d.valor,figura);
    expect(problemas(g,questao),d.valor).toEqual([]);
    if(d.valor.startsWith("conceito")) expect(g.conceito.replace("\n\n"+linha,"")).toBe(f.conceito);
  }
});

test("Sem conta de administrador os atalhos não aparecem",()=>expect(renderToStaticMarkup(createElement(AtalhosAdmin,{q}))).toBe(""));
test("Medidas e nome do arquivo enviado",()=>{
  expect(medidas(3200,1600)).toEqual([1600,800]);
  expect(medidas(300,200)).toEqual([300,200]);
  expect(nomeSeguro("Radiografia de Tórax (1).PNG")).toBe("radiografia-de-torax-1");
  expect(nomeSeguro("???.png")).toBe("imagem");
});
