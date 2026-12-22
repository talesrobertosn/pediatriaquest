import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {exportarEstudo,mesclarEstudo,validarEstudo} from "./backupEstudo";
import {padrao,chaveLocal} from "./filtros/motor";

const marca={id:"1840000000001",nota:"Lembrar",cor:"verde",ancora:{
  capitulo:"vacinas",versao:1,prefixo:"a ",sufixo:" de",
  trechos:[{bloco:"b1",inicio:2,fim:7,exato:"lista"}]
}};
const dados={versao:1,favoritos:["vacinas","anemias"],lidos:["vacinas"],ultimo:{id:"vacinas",titulo:"Vacinas"},
  grifos:{vacinas:[marca]},posicoes:{vacinas:"b1"},filtros:[{nome:"Revisar",f:{...padrao,provas:["tep-2019"],temas:["A/B"]}}]};
const conteudo=new Map<string,string>();
const salvar=vi.fn((k:string,v:string)=>{conteudo.set(k,v)});
beforeEach(()=>{
  conteudo.clear();salvar.mockClear();
  vi.stubGlobal("localStorage",{
    get length(){return conteudo.size},key:(i:number)=>[...conteudo.keys()][i]??null,
    setItem:salvar,getItem:(k:string)=>conteudo.get(k)??null,removeItem:(k:string)=>conteudo.delete(k)
  });
});
afterEach(()=>{vi.unstubAllGlobals()});

test("validação pura e cópia de ida e volta sem capturar outras chaves",()=>{
  const copia=validarEstudo(JSON.parse(JSON.stringify(dados)));
  expect(salvar).not.toHaveBeenCalled();
  conteudo.set("orto:leituras","sigilo");
  conteudo.set("ped:livros:busca","sigilo");
  conteudo.set("ped:leitor:v1:vacinas:texto","sigilo");
  conteudo.set("ped:leitor:visual:v1","sigilo");
  expect(mesclarEstudo(copia)).toBe(true);
  expect(exportarEstudo()).toEqual(dados);
  expect(conteudo.get("orto:leituras")).toBe("sigilo");
  expect(conteudo.get("ped:leitor:v1:vacinas:texto")).toBe("sigilo");
  expect(conteudo.has(chaveLocal)).toBe(true);
});
test("reúne notas e prioriza última leitura, filtros e posições locais sem duplicar",()=>{
  const local={...dados,ultimo:{id:"anemias",titulo:"Anemias"},favoritos:["anemias"],posicoes:{vacinas:"b9"},
    grifos:{vacinas:[{...marca,nota:"Local"}]},filtros:[{nome:"Revisar",f:{...padrao,limite:5}}]};
  expect(mesclarEstudo(validarEstudo(local))).toBe(true);
  const entrada=validarEstudo({...dados,grifos:{vacinas:[marca,{...marca,id:"1840000000002",nota:"Outra"}]}});
  expect(mesclarEstudo(entrada)).toBe(true);
  const chamadas=salvar.mock.calls.length;
  expect(mesclarEstudo(entrada)).toBe(true);
  expect(salvar.mock.calls.length).toBe(chamadas);
  expect(exportarEstudo()).toEqual({...local,favoritos:["anemias","vacinas"],
    grifos:{vacinas:[{...marca,nota:"Local\n\n•••\n\nLembrar"},entrada.grifos.vacinas[1]]}});
});
test("rejeita dados editoriais, chaves arbitrárias, âncoras inconsistentes e filtros inválidos",()=>{
  const f=(campo:object)=>({filtros:[{nome:"Teste",f:{...padrao,...campo}}]});
  const m=(campo:object)=>({grifos:{vacinas:[{...marca,...campo}]}});
  for(const parcial of [
    {versao:2},{texto:"x"},{ultimo:{...dados.ultimo,texto:"x"}},{favoritos:["../a"]},{lidos:["constructor"]},
    {posicoes:JSON.parse('{"__proto__":"b0"}')},{posicoes:{vacinas:"-1"}},{posicoes:{"a:pos":"b1"}},
    m({cor:"x"}),m({nota:42}),m({ancora:{...marca.ancora,capitulo:"outro"}}),
    m({ancora:{...marca.ancora,trechos:[{...marca.ancora.trechos[0],fim:12}]}}),
    f({tipo:"constructor"}),f({modo:"x"}),f({ordem:"x"}),f({imagem:1}),f({provas:["a:2"]}),
    f({temas:[null]}),f({limite:-1}),f({dificuldade:"invalida"})
  ])expect(()=>validarEstudo({...dados,...parcial})).toThrow();
  expect(salvar).not.toHaveBeenCalled();
});
test("não deixa uma restauração parcial ao atingir a cota",()=>{
  conteudo.set("ped:livros:favoritos",'["antigo"]');
  salvar.mockImplementationOnce((k,v)=>{conteudo.set(k,v)}).mockImplementationOnce(()=>{throw Error("quota")});
  expect(mesclarEstudo(validarEstudo(dados))).toBe(false);
  expect([...conteudo]).toEqual([["ped:livros:favoritos",'["antigo"]']]);
});
test("não substitui o conteúdo local quando uma gravação antiga está danificada",()=>{
  conteudo.set("ped:leitor:v1:vacinas","valor incompleto");
  expect(mesclarEstudo(validarEstudo(dados))).toBe(false);
  expect(salvar).not.toHaveBeenCalled();
});

const leitura={bloco:"b4",fracao:0.35,progresso:41,em:123};
const atual={...marca,id:crypto.randomUUID(),marcador:true,favorita:false,criadaEm:130};
test("leva o progresso por bloco, grifos atuais e filtro de quantidade livre com comentário",()=>{
  const nova={...dados,grifos:{vacinas:[marca,atual]},leituras:{
    vacinas:{...leitura,bloco:"",progresso:100,concluidoEm:115},anemias:leitura
  },filtros:[{nome:"Treino",f:{...padrao,comentario:true,limite:17}}]};
  expect(mesclarEstudo(validarEstudo(nova))).toBe(true);
  expect(exportarEstudo()).toEqual(nova);
  const antes=salvar.mock.calls.length;
  expect(mesclarEstudo(validarEstudo(nova))).toBe(true);
  expect(salvar.mock.calls).toHaveLength(antes);
});
test("uma posição antiga também tem prioridade sobre o progresso importado",()=>{
  conteudo.set("ped:leitor:v1:vacinas:pos",JSON.stringify("b8"));
  conteudo.set("ped:livros:leituras",JSON.stringify({anemias:leitura}));
  expect(mesclarEstudo(validarEstudo({...dados,posicoes:{vacinas:"b1",anemias:"b1"},
    leituras:{vacinas:leitura,anemias:{...leitura,bloco:"b1"}}}))).toBe(true);
  expect(exportarEstudo().posicoes).toEqual({vacinas:"b8"});
  expect(exportarEstudo().leituras).toEqual({anemias:leitura});
});
test("rejeita posições, datas, identificadores e campos não previstos",()=>{
  for(const l of [{fracao:-1},{fracao:1.1},{progresso:101},{bloco:"../a"},{em:"hoje"},{concluidoEm:-1},{texto:"privado"}]){
    expect(()=>validarEstudo({...dados,leituras:{vacinas:{...leitura,...l}}})).toThrow();
  }
  for(const m of [{id:"texto"},{favorita:1},{marcador:"sim"},{criadaEm:Infinity}]){
    expect(()=>validarEstudo({...dados,grifos:{vacinas:[{...atual,...m}]}})).toThrow();
  }
  for(const f of [{comentario:1},{limite:1.5},{limite:Number.MAX_VALUE}]){
    expect(()=>validarEstudo({...dados,filtros:[{nome:"Teste",f:{...padrao,...f}}]})).toThrow();
  }
  expect(salvar).not.toHaveBeenCalled();
});

test("reconhece o mesmo trecho em outra versão, preservando as notas e a favorita",()=>{
  const revisada={...marca,id:crypto.randomUUID(),nota:"Anotação nova",favorita:true,
    ancora:{...marca.ancora,versao:2,prefixo:"outra introdução"}};
  const arquivo=validarEstudo({...dados,grifos:{vacinas:[revisada]}});
  expect(mesclarEstudo(validarEstudo(dados))).toBe(true);
  expect(mesclarEstudo(arquivo)).toBe(true);
  expect(mesclarEstudo(arquivo)).toBe(true);
  expect(exportarEstudo().grifos.vacinas).toEqual([{...marca,favorita:true,nota:"Lembrar\n\n•••\n\nAnotação nova"}]);
});
test("colisão de identificador preserva o trecho antigo sem repetir ao reimportar",()=>{
  const outra={...marca,nota:"Original",ancora:{...marca.ancora,versao:2,
    trechos:[{...marca.ancora.trechos[0],exato:"itens"}]}};
  const arquivo=validarEstudo({...dados,grifos:{vacinas:[outra]}});
  expect(mesclarEstudo(validarEstudo(dados))).toBe(true);
  expect(mesclarEstudo(arquivo)).toBe(true);
  const itens=exportarEstudo().grifos.vacinas;
  expect(itens).toHaveLength(2);
  expect(itens[1].id).not.toBe(marca.id);
  expect(itens[1].ancora).toEqual(outra.ancora);
  expect(mesclarEstudo(arquivo)).toBe(true);
  expect(exportarEstudo().grifos.vacinas).toEqual(itens);
});
test("recusa versão inválida e identificador ambíguo no mesmo arquivo",()=>{
  expect(()=>validarEstudo({...dados,grifos:{vacinas:[marca,{...marca,nota:"outra"}]}})).toThrow();
  for(const versao of [0,-1,0.1,"1"]){
    expect(()=>validarEstudo({...dados,grifos:{vacinas:[{...marca,ancora:{...marca.ancora,versao}}]}})).toThrow();
  }
});
