import {exportarPerfil} from "./backupPerfil";
import {beforeEach,afterEach,describe,expect,test,vi} from "vitest";
import {createClient} from "@supabase/supabase-js";
import {acompanhar,comparar,compararPessoal,consultarCopia,gravarCopia} from "./Nuvem";
import {chaveDados} from "./historico";
import type {Dados,Questao,Tentativa} from "./tipos";

const usuario=crypto.randomUUID();
const versao=crypto.randomUUID();
const id="teste:1";
const questao:Questao={
  id,numero:1,area:"",tema:"",subtema:"",alternativas:["a","b","c","d"],gabarito:"A",
  prova:{id:"teste",nome:"Modelo",ano:2025,tipo:"objetiva",total:1,corrigidas:1,fonte:""}
};
const mapa=new Map([[id,questao]]);
const resposta:Tentativa={id,modo:"treino",data:Date.UTC(2025,0,1),certa:true,resposta:"A",segundos:2};
const dados:Dados={historico:[resposta],favoritas:[id],notas:{[id]:"teste"}};
const copia={aplicativo:"Ped Questões",versao:1,...dados};
const remoto={versao,dados:copia};

// Usa o construtor de consultas real. O transporte responde em memória.
function preparar(responder:(corpo:any)=>unknown,status=200) {
  const chamadas:{metodo:string;url:URL;corpo:any}[]=[];
  const cliente=createClient("https://exemplo.invalid","teste",{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(input,init)=>{
      const corpo=init?.body?JSON.parse(String(init.body)):undefined;
      chamadas.push({url:new URL(String(input)),metodo:init?.method??"GET",corpo});
      return Response.json(responder(corpo),{status});
    }}
  });
  return {props:{cliente,usuario,mapa,dados},chamadas};
}

describe("Comparação de progresso",()=>{
  test("une por questão e instante sem duplicar nem alterar a origem",()=>{
    const local={...dados,historico:[{...resposta,data:resposta.data+1}]};
    const r=comparar(local,dados,"local");
    expect(r.unidos.historico).toEqual([...dados.historico,...local.historico]);
    expect(r.unidos.favoritas).toEqual([id]);
    expect(comparar(r.unidos,dados,"conta").unidos).toEqual(r.unidos);
    expect(local.historico).toHaveLength(1);
  });
  test.each(["conta","local"] as const)("respeita a prioridade %s nos conflitos",prioridade=>{
    const conta={...dados,notas:{[id]:"outra"},historico:[{...resposta,resposta:"C",certa:false}]};
    const r=comparar(dados,conta,prioridade);
    expect(r).toMatchObject({respostas:1,notas:1,divergentes:[{local:resposta,conta:conta.historico[0]}]});
    expect(r.unidos).toEqual(prioridade==="local"?dados:conta);
  });
});

describe("Consulta sem gravar",()=>{
  test("consulta apenas o usuário atual, recalcula a correção e não transmite notas",async()=>{
    const {props,chamadas}=preparar(()=>[{versao,dados:{...copia,historico:[{...resposta,certa:false}]}}]);
    const r=await consultarCopia(props);
    expect(r.remoto?.dados.historico[0].certa).toBe(true);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].metodo).toBe("GET");
    expect(chamadas[0].url.searchParams.get("usuario")).toBe("eq."+usuario);
    expect(chamadas[0].corpo).toBeUndefined();
  });
  test("lista vazia permite criar a primeira cópia",async()=>{
    expect((await consultarCopia(preparar(()=>[]).props)).remoto).toBeNull();
  });
  test.each([
    {versao:"invalida"}, {dados:null}, {dados:{...copia,estudo:{}}},
    {dados:{...copia,favoritas:["ausente"]}}, {dados:{...copia,notas:{[id]:false}}},
    {dados:{...copia,historico:[resposta,{...resposta,resposta:"D"}]}},
    {dados:{...copia,historico:[{...resposta,resposta:"Z"}]}}
  ])("rejeita conteúdo inválido %#",async campos=>{
    const {props,chamadas}=preparar(()=>[{...remoto,...campos}]);
    await expect(consultarCopia(props)).rejects.toThrow("incompatível");
    expect(chamadas).toHaveLength(1);
  });
  test("falha de leitura não vira conta vazia",async()=>{
    await expect(consultarCopia(preparar(()=>({message:"recusado"}),403).props)).rejects.toThrow("consultar");
  });
});

describe("Gravação condicional",()=>{
  test("insert da primeira cópia não pede substituição e envia somente os campos de estudo",async()=>{
    const {props,chamadas}=preparar(c=>[{versao:c.versao}]);
    await gravarCopia({...props,dados:{...dados,extra:"ignorar"} as Dados},null);
    const {metodo,url,corpo}=chamadas[0];
    expect(metodo).toBe("POST");
    expect(url.pathname).toBe("/rest/v1/ped_progresso");
    expect(corpo.usuario).toBe(usuario);
    expect(corpo.dados).toMatchObject(copia);
    expect(corpo.dados.extra).toBeUndefined();
    expect(corpo.versao).toMatch(/^[a-f0-9-]{36}$/);
  });
  test("cada update exige o usuário e a versão que acabou de ser conferida",async()=>{
    const {props,chamadas}=preparar(c=>[{versao:c.versao}]);
    await gravarCopia(props,versao);
    await gravarCopia(props,chamadas[0].corpo.versao);
    const revisoes=[versao,...chamadas.map(c=>c.corpo.versao)];
    expect(new Set(revisoes).size).toBe(3);
    chamadas.forEach(({metodo,url},i)=>{
      expect(metodo).toBe("PATCH");
      expect(url.searchParams.get("usuario")).toBe("eq."+usuario);
      expect(url.searchParams.get("versao")).toBe("eq."+revisoes[i]);
    });
  });
  test("não repete nem força uma atualização quando a versão mudou",async()=>{
    const {props,chamadas}=preparar(()=>[]);
    await expect(gravarCopia(props,versao)).rejects.toThrow("mudou");
    expect(chamadas).toHaveLength(1);
  });
  test("recusa uma criação concorrente",async()=>{
    const {props,chamadas}=preparar(()=>({code:"23505",message:"duplicado"}),409);
    await expect(gravarCopia(props,null)).rejects.toThrow("mudou");
    expect(chamadas).toHaveLength(1);
  });
  test("dados locais inválidos não saem do navegador",async()=>{
    const {props,chamadas}=preparar(()=>[]);
    await expect(gravarCopia({...props,dados:{...dados,favoritas:["ausente"]}},null)).rejects.toThrow();
    expect(chamadas).toHaveLength(0);
  });
});

test("envios em sequência usam a última versão e param ao sair",async()=>{
  vi.stubGlobal("window",new EventTarget());
  const {props,chamadas}=preparar(corpo=>[{versao:corpo.versao}]);
  let sair=()=>{};
  const mock=vi.spyOn(props.cliente.auth,"onAuthStateChange").mockImplementation((fn:any)=>{
    sair=()=>fn("SIGNED_OUT",null);
    return {data:{subscription:{unsubscribe(){}}}} as any;
  });
  const mudar=(antes:Dados,dados:Dados)=>window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes,dados}}));
  try{
    acompanhar(props,versao);
    const novo={...dados,favoritas:[]};
    mudar(dados,novo);
    mudar(novo,dados);
    await vi.waitFor(()=>expect(chamadas).toHaveLength(2));
    expect(chamadas[1].url.searchParams.get("versao")).toBe("eq."+chamadas[0].corpo.versao);
    sair();
    mudar(dados,novo);
    await new Promise(resolve=>setTimeout(resolve,10));
    expect(chamadas).toHaveLength(2);
  }finally{sair();mock.mockRestore();vi.unstubAllGlobals()}
});


beforeEach(()=>{
  const itens=new Map<string,string>();
  vi.stubGlobal("localStorage",{
    getItem:(k:string)=>itens.get(k)??null,
    setItem:(k:string,v:string)=>itens.set(k,v),
    removeItem:(k:string)=>itens.delete(k)
  });
});
afterEach(()=>{vi.unstubAllGlobals()});

const perfil={nome:"Ana",etapa:"Pediatra",prova:""};
const conquistas={ganhas:{"1":0,"3":2000},pendentes:[3],avisos:true};
const pessoal={perfil,conquistas};
const preencher=()=>{
  localStorage.setItem("ped:perfil:v1",JSON.stringify(perfil));
  localStorage.setItem("ped:conquistas:v1",JSON.stringify(conquistas));
};

describe("Perfil e conquistas da conta",()=>{
  test("mantém o perfil local quando a conta ainda usa o formato anterior",async()=>{
    preencher();
    const {props,chamadas}=preparar(()=>[remoto]);
    const consulta=await consultarCopia(props);
    expect(consulta.remoto?.pessoal).toEqual({});
    expect(compararPessoal(consulta.pessoal,consulta.remoto!.pessoal,"conta").unido).toEqual(pessoal);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toBeUndefined();
  });
  test("transmite e recupera os dois registros sem trocar nomes de campos",async()=>{
    preencher();
    const {props,chamadas}=preparar(c=>[{versao:c.versao}]);
    await gravarCopia(props,null);
    expect(chamadas[0].corpo.dados.pessoal).toEqual(pessoal);
    const outro=preparar(()=>[chamadas[0].corpo]);
    expect((await consultarCopia(outro.props)).remoto?.pessoal).toEqual(pessoal);
  });
  test("prioridade resolve campos conflitantes e une emblemas de ambas as fontes",()=>{
    const conta={perfil:{...perfil,nome:"Bia",prova:"Outra prova"},conquistas:{ganhas:{"3":1000,"4":500},pendentes:[],avisos:false}};
    const r=compararPessoal(pessoal,conta,"local");
    expect(r.diferencas).toBe(2);
    expect(r.unido.perfil).toEqual({...perfil,prova:"Outra prova"});
    expect(r.unido.conquistas).toEqual({...conquistas,ganhas:{"1":0,"3":1000,"4":500}});
    const outro=compararPessoal(pessoal,conta,"conta").unido;
    expect(outro.perfil).toEqual(conta.perfil);
    expect(outro.conquistas?.avisos).toBe(false);
    expect(outro.conquistas?.ganhas).toEqual(r.unido.conquistas?.ganhas);
  });
  test.each([{perfil:{...perfil,etapa:1}},{conquistas:{...conquistas,pendentes:[17]}},{livros:[]},null])("rejeita cópia inválida %#",async valor=>{
    const {props}=preparar(()=>[{versao,dados:{...copia,pessoal:valor}}]);
    await expect(consultarCopia(props)).rejects.toThrow("incompatível");
  });
  test("não usa um perfil vazio para encobrir falha de leitura",async()=>{
    localStorage.setItem("ped:perfil:v1","arquivo corrompido");
    const {props,chamadas}=preparar(()=>[]);
    await expect(gravarCopia(props,versao)).rejects.toThrow();
    expect(chamadas).toHaveLength(0);
  });
  test("só envia após ativação, conserva o álbum nas próximas respostas e pausa se outra aba mudar o perfil",async()=>{
    preencher();
    vi.stubGlobal("window",new EventTarget());
    const {props,chamadas}=preparar(c=>[{versao:c.versao}]);
    let sair=()=>{};
    const mock=vi.spyOn(props.cliente.auth,"onAuthStateChange").mockImplementation((fn:any)=>{
      sair=()=>fn("SIGNED_OUT",null);
      return {data:{subscription:{unsubscribe(){}}}} as any;
    });
    try{
      const evento=()=>window.dispatchEvent(new Event("ped:perfil-alterado"));
      evento();
      expect(chamadas).toHaveLength(0);
      acompanhar(props,versao,exportarPerfil(),undefined,true);
      const novo={...perfil,nome:"Bia"};
      localStorage.setItem("ped:perfil:v1",JSON.stringify(novo));
      evento();
      const album={...conquistas,ganhas:{...conquistas.ganhas,"4":3300}};
      localStorage.setItem("ped:conquistas:v1",JSON.stringify(album));
      evento();evento();
      window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes:dados,dados:{...dados,favoritas:[]}}}));
      await vi.waitFor(()=>expect(chamadas).toHaveLength(3));
      expect(chamadas[0].corpo.dados.pessoal).toEqual({perfil:novo,conquistas});
      expect(chamadas[2].corpo.dados.pessoal).toEqual({perfil:novo,conquistas:album});
      expect(chamadas[2].corpo.dados.favoritas).toEqual([]);
      window.dispatchEvent(Object.assign(new Event("storage"),{key:"ped:perfil:v1"}));
      preencher();evento();
      await new Promise(resolve=>setTimeout(resolve,10));
      expect(chamadas).toHaveLength(3);
    }finally{sair();mock.mockRestore()}
  });
});
test("guarda as duas notas sem repetir o texto em uma nova união",()=>{
  const conta={...dados,notas:{[id]:"outra"}};
  const r=comparar(dados,conta,"conta",true);
  expect(r.diferentes).toEqual([id]);
  expect(r.unidos.notas[id]).toContain("teste");
  expect(r.unidos.notas[id]).toContain("outra");
  expect(comparar(dados,r.unidos,"local",true).unidos.notas).toEqual(r.unidos.notas);
  expect(comparar(r.unidos,conta,"local",true).unidos.notas).toEqual(r.unidos.notas);
  expect(comparar(dados,{...dados,notas:{[id]:""}},"conta",true).unidos.notas).toEqual(dados.notas);
});

test("alteração em outra aba interrompe a fila de cópias antes de transmitir dados antigos",async()=>{
  vi.stubGlobal("window",new EventTarget());
  const {props,chamadas}=preparar(corpo=>[{versao:corpo.versao}]);
  const mock=vi.spyOn(props.cliente.auth,"onAuthStateChange").mockReturnValue({
    data:{subscription:{unsubscribe(){}}}
  } as any);
  try{
    acompanhar(props,versao);
    window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes:dados,dados:{...dados,favoritas:[]}}}));
    window.dispatchEvent(Object.assign(new Event("storage"),{key:chaveDados}));
    await new Promise(resolve=>setTimeout(resolve,10));
    expect(chamadas).toHaveLength(0);
  }finally{mock.mockRestore();vi.unstubAllGlobals()}
});

test("transporta o plano aprovado sem mudar o formato do cronograma",async()=>{
  const ritmo={folgas:[0,6],minutos:45,dataProva:"2027-05-01"};
  const {props,chamadas}=preparar(c=>[{versao:c.versao}]);
  await gravarCopia(props,null,{},ritmo);
  expect(chamadas[0].corpo.dados.ritmo).toEqual(ritmo);
  vi.stubGlobal("localStorage",{getItem:()=>null});
  try{
    const outra=preparar(()=>[chamadas[0].corpo]);
    expect((await consultarCopia(outra.props)).plano?.recebido).toEqual(ritmo);
  }finally{vi.unstubAllGlobals()}
});
test("rejeita plano inválido na conta antes de oferecer união",async()=>{
  const {props,chamadas}=preparar(()=>[{versao,dados:{...copia,ritmo:{folgas:[9]}}}]);
  await expect(consultarCopia(props)).rejects.toThrow("incompatível");
  expect(chamadas.map(c=>c.metodo)).toEqual(["GET"]);
});

test("sem adesão ao perfil, mudanças locais não entram nas gravações automáticas",async()=>{
  vi.stubGlobal("window",new EventTarget());
  const {props,chamadas}=preparar(c=>[{versao:c.versao}]);
  const mock=vi.spyOn(props.cliente.auth,"onAuthStateChange").mockReturnValue({
    data:{subscription:{unsubscribe(){}}}
  } as any);
  try{
    acompanhar(props,versao,pessoal);
    localStorage.setItem("ped:perfil:v1",JSON.stringify({...perfil,nome:"Outro"}));
    window.dispatchEvent(new Event("ped:perfil-alterado"));
    window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes:dados,dados:{...dados,favoritas:[]}}}));
    await new Promise(resolve=>setTimeout(resolve,20));
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo.dados.pessoal).toEqual(pessoal);
  }finally{
    window.dispatchEvent(Object.assign(new Event("storage"),{key:chaveDados}));
    mock.mockRestore();vi.unstubAllGlobals();
  }
});
