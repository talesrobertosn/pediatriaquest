import {describe,expect,test} from "vitest";
import type {Dados,Prova,Questao,Tentativa} from "../tipos";
import {daConsulta,paraConsulta} from "./consulta";
import {arvoreAssuntos,atalhos,avancados,contar,filtrar,indexar,montarSessao,padrao,recorteValido,recuperar,semInexistentes,temaMaisCobrado,type Recorte} from "./motor";

const prova=(id:string,ano:number,tipo:Prova["tipo"]="objetiva"):Prova=>({id,nome:id.toUpperCase(),ano,tipo,total:0,corrigidas:0,fonte:""});
const p19=prova("tep-2019",2019), p24=prova("tep-2024",2024), disc=prova("discursiva-2009",2009,"discursiva"), ext=prova("ufg-2020",2020,"externa");
let n=0;
const q=(pr:Prova,tema:string,subtema:string,extra:Partial<Questao>={}):Questao=>({
  id:pr.id+":"+(++n),prova:pr,numero:n,area:"Pediatria",tema,subtema,enunciado:"Lactente com febre",alternativas:["a","b"],gabarito:"A",...extra});

// Oito objetivas, uma discursiva e uma externa.
const questoes=[
  q(p19,"Infectologia","Dengue"),                                   // 1 errada
  q(p19,"Infectologia","Dengue",{imagem:"x.png"}),                  // 2 certa, com dúvida
  q(p19,"Infectologia","Meningites",{enunciado:"Escolar com rigidez de nuca"}), // 3 favorita
  q(p19,"Neonatologia","Icterícia neonatal"),                       // 4 chute certo
  q(p24,"Neonatologia","Icterícia neonatal",{gabarito:null}),       // 5 sem gabarito
  q(p24,"Infectologia","Dengue",{gabarito:null}),                   // 6 sem gabarito
  q(p24,"Outros temas","Outros",{comentario:"Texto"}),              // 7 comentada, com anotação
  q(p24,"Outros temas","Outros"),                                   // 8
  q(disc,"Sem classificação","Sem subtema",{gabarito:undefined,alternativas:undefined}),
  q(ext,"Neonatologia","Prova de neonatologia",{enunciado:undefined,alternativas:undefined})
];
const id=(i:number)=>questoes[i-1].id;
const t=(i:number,certa:boolean,confianca:Tentativa["confianca"]="seguro"):Tentativa=>
  ({id:id(i),resposta:certa?"A":"B",certa,data:Date.parse("2026-12-01T12:00:00Z")+i,segundos:30,confianca,modo:"treino"});
const dados:Dados={historico:[t(1,false),t(2,true,"duvida"),t(4,true,"chute")],favoritas:[id(3)],notas:{[id(7)]:"rever",[id(8)]:"  "}};
const base=indexar(questoes,dados);
const todas:Recorte={...padrao,estado:"todas"};
const ids=(f:Recorte)=>filtrar(base,f).map(l=>l.q.numero);

describe("filtrar",()=>{
  test("separa por tipo de prova",()=>{
    expect(ids(todas)).toEqual([1,2,3,4,5,6,7,8]);
    expect(ids({...todas,tipo:"discursiva"})).toEqual([9]);
    expect(ids({...todas,tipo:"externa"})).toEqual([10]);
  });
  test("situação usa a última resposta, as favoritas e as anotações não vazias",()=>{
    expect(ids({...todas,estado:"novas"})).toEqual([3,5,6,7,8]);
    expect(ids({...todas,estado:"erradas"})).toEqual([1]);
    expect(ids({...todas,estado:"certas"})).toEqual([2,4]);
    expect(ids({...todas,estado:"incertas"})).toEqual([2,4]);
    expect(ids({...todas,estado:"favoritas"})).toEqual([3]);
    expect(ids({...todas,estado:"notas"})).toEqual([7]);
  });
  test("dificuldade pessoal: errei ou chutei, acertei com dúvida, acertei seguro",()=>{
    expect(ids({...todas,dificuldade:"alta"})).toEqual([1,4]);
    expect(ids({...todas,dificuldade:"media"})).toEqual([2]);
    expect(ids({...todas,dificuldade:"baixa"})).toEqual([]);
  });
  test("edição, assunto, gabarito, imagem e comentário se somam",()=>{
    expect(ids({...todas,provas:["tep-2024"]})).toEqual([5,6,7,8]);
    expect(ids({...todas,temas:["Infectologia/Dengue"]})).toEqual([1,2,6]);
    expect(ids({...todas,temas:["Infectologia/Dengue"],chave:true})).toEqual([1,2]);
    expect(ids({...todas,temas:["Infectologia/Dengue"],chave:true,imagem:true})).toEqual([2]);
    expect(ids({...todas,comentario:true})).toEqual([7]);
    // A marca que vem do acervo (comentário publicado em public/provas/comentarios) vale igual.
    const comMarca=indexar(questoes.map((x,i)=>i===0?{...x,comentada:true}:x),dados);
    expect(filtrar(comMarca,{...todas,comentario:true}).map(l=>l.q.numero)).toEqual([1,7]);
    expect(contar(comMarca,todas)).toMatchObject({comentadas:2,total:filtrar(comMarca,todas).length});
    expect(contar(comMarca,{...todas,comentario:true})).toMatchObject({comentadas:2,total:2});
    expect(ids({...todas,temas:["Infectologia/Dengue","Neonatologia/Icterícia neonatal"],provas:["tep-2019"]})).toEqual([1,2,4]);
  });
  test("busca ignora acento e maiúscula e exige todas as palavras",()=>{
    expect(ids({...todas,busca:"RIGIDEZ nuca"})).toEqual([3]);
    expect(ids({...todas,busca:"ictericia"})).toEqual([4,5]);
    expect(ids({...todas,busca:"ictericia 2024"})).toEqual([5]);
    expect(ids({...todas,busca:"rigidez dengue"})).toEqual([]);
  });
});

describe("contar",()=>{
  test("o total é o mesmo da filtragem",()=>{
    for(const f of [todas,{...todas,chave:true},{...padrao,temas:["Infectologia/Dengue"]},{...todas,tipo:"externa" as const}])
      expect(contar(base,f).total).toBe(filtrar(base,f).length);
  });
  test("cada situação é contada com os outros filtros valendo",()=>{
    const c=contar(base,{...padrao,estado:"erradas",temas:["Infectologia/Dengue"]});
    expect(c.total).toBe(1);
    expect(c.porEstado).toMatchObject({todas:3,novas:1,erradas:1,certas:1,favoritas:0});
  });
  test("assuntos e áreas ignoram a própria seleção de assunto, e só ela",()=>{
    const c=contar(base,{...todas,chave:true,temas:["Infectologia/Dengue"]});
    expect(c.total).toBe(2);
    expect(Object.fromEntries(c.porAssunto)).toEqual({"Infectologia/Dengue":2,"Infectologia/Meningites":1,"Neonatologia/Icterícia neonatal":1,"Outros temas/Outros":2});
    expect(Object.fromEntries(c.porArea)).toEqual({Infectologia:3,Neonatologia:1,"Outros temas":2});
  });
  test("edições ignoram a própria seleção de edição",()=>{
    const c=contar(base,{...todas,provas:["tep-2019"],temas:["Infectologia/Dengue"]});
    expect(c.total).toBe(2);
    expect(Object.fromEntries(c.porProva)).toEqual({"tep-2019":2,"tep-2024":1});
  });
  test("a soma dos assuntos de uma área bate com a área",()=>{
    const c=contar(base,todas);
    for(const no of arvoreAssuntos(base.filter(l=>l.q.prova.tipo==="objetiva")))
      expect(no.filhos.reduce((s,f)=>s+(c.porAssunto.get(f)??0),0)).toBe(c.porArea.get(no.nome));
  });
  test("dificuldade pessoal é contada sem o próprio filtro",()=>{
    expect(contar(base,{...todas,dificuldade:"media"}).porDificuldade).toEqual({alta:2,media:1,baixa:0});
  });
});

describe("atalhos",()=>{
  test("tema mais cobrado deixa de fora o que não é área",()=>{
    expect(temaMaisCobrado(base)).toBe("Infectologia");
    expect(temaMaisCobrado(base.filter(l=>l.q.tema==="Outros temas"))).toBeUndefined();
  });
  test("cada atalho informa quantas questões tem agora",()=>{
    const a=Object.fromEntries(atalhos(base).map(x=>[x.id,x]));
    expect(a.erradas.n).toBe(1);
    expect(a.ineditas.titulo).toBe("Inéditas de Infectologia");
    expect(a.ineditas.n).toBe(1); // só a 3: a 6 não tem gabarito
    expect(a.favoritas.n).toBe(1);
    expect(a.prova.recorte).toMatchObject({modo:"simulado",limite:100,minutos:240});
    expect(a.simulado.recorte).toMatchObject({modo:"simulado",limite:30,chave:true});
    expect(a.simulado.n).toBe(6);
    expect(a.revisar.n).toBe(contar(base,{...todas,estado:"revisarHoje"}).total);
  });
});

describe("sessão",()=>{
  test("respeita o limite e não repete questão",()=>{
    const f={...todas,limite:5};
    const s=montarSessao(filtrar(base,f),f,42);
    expect(s).toHaveLength(5);
    expect(new Set(s).size).toBe(5);
  });
  test("a mesma semente dá a mesma ordem",()=>{
    const f={...padrao,limite:0};
    expect(montarSessao(filtrar(base,f),f,7)).toEqual(montarSessao(filtrar(base,f),f,7));
  });
  test("ordem do caderno e por ano",()=>{
    expect(montarSessao(filtrar(base,{...todas,ordem:"recente",limite:0}),{...todas,ordem:"recente",limite:0},1).map(i=>+i.split(":")[1])).toEqual([5,6,7,8,1,2,3,4]);
    expect(montarSessao(filtrar(base,{...todas,ordem:"antiga",limite:3}),{...todas,ordem:"antiga",limite:3},1).map(i=>+i.split(":")[1])).toEqual([1,2,3]);
  });
});

describe("recuperar e validar",()=>{
  test("sugere só mudanças que trazem questões, no máximo duas",()=>{
    const f:Recorte={...padrao,estado:"favoritas",busca:"dengue",temas:["Infectologia/Dengue"],chave:true};
    expect(filtrar(base,f)).toHaveLength(0);
    const r=recuperar(base,f);
    expect(r.map(x=>x.n)).toEqual([2]);
    expect(r[0].parcial).toEqual({estado:"todas"});
    expect(recuperar(base,{...padrao,busca:"palavra inexistente"}).map(x=>x.rotulo)).toEqual(["Limpar a busca no texto"]);
    expect(recuperar([],{...padrao,busca:"dengue"})).toEqual([]);
  });
  test("conta os filtros avançados fora do padrão",()=>{
    expect(avancados({...padrao,chave:true})).toBe(0);
    expect(avancados({...padrao,chave:false,provas:["a","b"],imagem:true,ordem:"prova",dificuldade:"alta"})).toBe(6);
    expect(avancados({...padrao,tipo:"externa",chave:false})).toBe(0);
  });
  test("tira assunto e edição que saíram do acervo",()=>{
    const f={...padrao,temas:["Infectologia/Dengue","Antigo/Assunto"],provas:["tep-1900","tep-2019"]};
    expect(semInexistentes(base,f)).toMatchObject({temas:["Infectologia/Dengue"],provas:["tep-2019"]});
    expect(semInexistentes(base,padrao)).toBe(padrao);
  });
  test("aceita filtros salvos antes do campo de comentário e recusa formato estranho",()=>{
    expect(recorteValido(padrao)).toBe(true);
    expect(recorteValido({...padrao,comentario:true})).toBe(true);
    expect(recorteValido({...padrao,estado:"x"} as unknown as Recorte)).toBe(false);
    expect(recorteValido({...padrao,temas:[1]} as unknown as Recorte)).toBe(false);
    expect(recorteValido(null)).toBe(false);
  });
});

describe("O que a turma mais erra",()=>{
  test("sem agregado não há atalho",()=>{
    expect(atalhos(base).some(a=>a.id==="turmaErra")).toBe(false);
  });
  test("prioriza as mais erradas antes do limite, cruza os temas e exige gabarito",()=>{
    const linhas=indexar(questoes,dados,new Map([[id(1),40],[id(2),0],[id(4),30],[id(5),10]]));
    const atalho=atalhos(linhas).find(a=>a.id==="turmaErra")!;
    expect(atalho.n).toBe(3);
    const f={...atalho.recorte,limite:2,chave:false};
    expect(montarSessao(filtrar(linhas,f),f,42)).toEqual([id(2),id(4)]);
    expect(contar(linhas,{...f,temas:["Infectologia/Dengue"]}).porEstado.turmaErra).toBe(2);
  });
});

describe("categoria da prova",()=>{
  const r4=q({...prova("ufpr-2021-pediatria",2021,"externa"),nome:"UFPR · Pré-requisito em Pediatria 2021"},"Neonatologia","Triagem");
  const conc=q({...prova("olinda",2021,"externa"),nome:"Prefeitura de Olinda · Pediatra 2021"},"Neonatologia","Triagem");
  const linhas=indexar([r4,conc],{historico:[],favoritas:[],notas:{}});
  test("separa as residências dos concursos e, sem categoria, junta tudo",()=>{
    const f:Recorte={...padrao,tipo:"externa",estado:"todas"};
    expect(filtrar(linhas,{...f,categoria:"r4"}).map(l=>l.q.id)).toEqual([r4.id]);
    expect(contar(linhas,{...f,categoria:"concurso"}).total).toBe(1);
    expect(filtrar(linhas,f)).toHaveLength(2);
  });
  test("vai e volta pelo endereço e não vale para o TEP",()=>{
    const f:Recorte={...padrao,tipo:"externa",categoria:"r4"};
    expect(daConsulta(new URLSearchParams(paraConsulta(f)))).toEqual(f);
    expect(daConsulta(new URLSearchParams("categoria=r4"))).not.toHaveProperty("categoria");
    expect(daConsulta(new URLSearchParams("prova=externa&categoria=xx"))).not.toHaveProperty("categoria");
    expect(recorteValido({...padrao,categoria:"r4"})).toBe(false);
  });
});

describe("inéditas de outras bancas",()=>{
  const a=q(ext,"Neonatologia","Triagem",{enunciado:"Qual conduta?",alternativas:["Uma","Outra"]});
  const b=q(prova("ufg-2021",2021,"externa"),"Neonatologia","Triagem",
    {enunciado:"  QUAL   conduta? ",alternativas:["Outra","Uma"],gabarito:"B"});
  const f:Recorte={...padrao,tipo:"externa"};
  const vazio:Dados={historico:[],favoritas:[],notas:{}};
  test("conta uma vez no conjunto, sem ocultar a edição selecionada",()=>{
    const linhas=indexar([a,b],vazio);
    const contagem=contar(linhas,f);
    expect(contagem.total).toBe(1);
    expect(contagem.porEstado.novas).toBe(1);
    expect(contagem.porProva.get(b.prova.id)).toBe(1);
    expect(contagem.porAssunto.get("Neonatologia/Triagem")).toBe(1);
    expect(filtrar(linhas,{...f,provas:[b.prova.id]}).map(l=>l.q.id)).toEqual([b.id]);
    expect(filtrar(linhas,{...f,estado:"todas"})).toHaveLength(2);
  });
  test("a resposta a uma edição impede que a outra seja tratada como inédita",()=>{
    const linhas=indexar([a,b],{...vazio,historico:[{...t(1,false),id:b.id}]});
    expect(filtrar(linhas,{...f,provas:[a.prova.id]})).toHaveLength(0);
    expect(filtrar(linhas,{...f,estado:"erradas"}).map(l=>l.q.id)).toEqual([b.id]);
  });
  test("preserva questões incompletas, figuras diferentes e alternativas distintas",()=>{
    const outras=[{...a,imagem:"um.png"},{...b,imagem:"dois.png"},
      {...a,id:"x",alternativas:undefined},{...b,id:"y",alternativas:undefined},
      {...b,id:"z",alternativas:["Uma","Terceira"]}];
    expect(filtrar(indexar([a,...outras],vazio),f)).toHaveLength(6);
  });
});

describe("sessões mistas e especialidades de residência",()=>{
  const geral=q({...prova("hcpa-2024-pr-pediatria",2024,"externa"),nome:"HCPA · Pediatria 2024"},"Pediatria","A");
  const endo=q({...prova("enare-2026-endocrinologia-pediatrica",2026,"externa"),nome:"Enare · Endocrinologia pediátrica 2026"},"Pediatria","B");
  const linhas=indexar([geral,endo,questoes[0],questoes[8],q(prova("sim",2026,"simulado"),"Pediatria","C")],{historico:[],favoritas:[],notas:{}});
  test("todas mistura as quatro origens, preserva o link e respeita a quantidade",()=>{
    const f:Recorte={...padrao,tipo:"todas",estado:"todas",limite:3};
    expect(daConsulta(new URLSearchParams(paraConsulta(f)))).toEqual(f);
    expect(new Set(filtrar(linhas,f).map(l=>l.q.prova.tipo)).size).toBe(4);
    const mista=montarSessao(filtrar(linhas,f),f,42);
    expect(mista).toHaveLength(3);
    expect(new Set(mista.map(id=>linhas.find(l=>l.q.id===id)?.q.prova.tipo)).size).toBe(3);
    expect(contar(linhas,{...f,provas:[endo.prova.id,disc.id]}).total).toBe(2);
  });
  test("o programa filtra o caderno mesmo quando a questão é de outro assunto",()=>{
    const f:Recorte={...padrao,tipo:"externa",estado:"todas",categoria:"r4",programa:"endocrinologia"};
    expect(daConsulta(new URLSearchParams(paraConsulta(f)))).toEqual(f);
    expect(filtrar(linhas,f).map(l=>l.q.id)).toEqual([endo.id]);
    expect(filtrar(linhas,{...f,programa:"neonatologia"}).map(l=>l.q.id)).toEqual([geral.id]);
    expect(recorteValido({...f,categoria:"r1"})).toBe(false);
    expect(recorteValido({...f,programa:"inventado"})).toBe(false);
  });
});
