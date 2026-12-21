import {describe,expect,test,vi} from "vitest";
import {createClient} from "@supabase/supabase-js";
import {acompanhar,comparar,consultarCopia,gravarCopia} from "./Nuvem";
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
    expect(r).toMatchObject({respostas:1,notas:1});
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
