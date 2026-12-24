import {beforeEach,describe,expect,it,vi} from "vitest";
const rpc=vi.fn();
vi.mock("../imagens",()=>({contaPed:()=>({url:"https://x.supabase.co",chave:"k"})}));
vi.mock("../PainelConta",()=>({iniciar:()=>({rpc})}));
import {limparRanking,buscarRanking,conferirApelido,enfeitar,lerRanking,participar} from "./api";

const linha=(posicao:number,total:number,voce=false)=>({posicao,apelido:"Pessoa "+posicao,total,voce});
const bom=()=>({minimo:5,gente:3,participantes:3,atualizado:"2026-12-23",lista:[linha(1,40),linha(2,31,true),linha(3,9)],voce:{apelido:"Pessoa 2",posicao:2 as number|null,geral:31,semana:4}});
beforeEach(()=>{rpc.mockReset();limparRanking()});

describe("ranking entre alunos",()=>{
  it("lê a resposta do servidor e recusa a que veio torta",()=>{
    expect(lerRanking(bom())?.lista).toHaveLength(3);
    for(const ruim of [null,{},{...bom(),lista:null},{...bom(),voce:null},{...bom(),lista:[linha(2,4)]},{...bom(),lista:[{...linha(1,4),apelido:""}]},{...bom(),voce:{...bom().voce,geral:-1}}])
      expect(lerRanking(ruim)).toBeNull();
  });
  it("com o servidor anterior, a lista sai sem setas; com o novo, lê o movimento e ignora só o que veio torto",()=>{
    const antigo=lerRanking(bom())!;
    expect(antigo.movimento).toBe(false);
    expect(antigo.lista[0]).toMatchObject({dia:null,novo:false,emblemas:[],dias:0});
    const v=bom(),novo=lerRanking({...v,movimento:true,lista:[{...v.lista[0],dia:2,semana:-1,desde:"2026-12-22",emblemas:[4,99,"x",1],dias:7},{...v.lista[1],dia:"3",desde:"ontem",dias:-2},v.lista[2]],
      voce:{...v.voce,posicao:101,linha:linha(101,3,true),emblemas:[2],mostra_dias:true,dias:3}})!;
    expect(novo.lista[0]).toMatchObject({dia:2,semana:-1,desde:"2026-12-22",emblemas:[4,1],dias:7});
    expect(novo.lista[1]).toMatchObject({dia:null,desde:null,dias:0});
    expect(novo.voce).toMatchObject({linha:{posicao:101},emblemas:[2],mostraDias:true,dias:3});
  });
  it("aceita apelido comum e recusa e-mail, marcação e tamanho errado",()=>{
    expect(conferirApelido("  Ana   P. ")).toEqual({apelido:"Ana P."});
    expect(conferirApelido("João d'Ávila")).toEqual({apelido:"João d'Ávila"});
    for(const ruim of ["","A","ana@exemplo.test","<b>oi</b>"," - ","x".repeat(25)]) expect(conferirApelido(ruim)).toHaveProperty("erro");
  });
  it("sem a função no servidor o ranking fica fechado; outra falha é falha",async()=>{
    rpc.mockResolvedValueOnce({data:null,error:{code:"PGRST202"}});
    expect(await buscarRanking("geral")).toEqual({estado:"fechado"});
    rpc.mockResolvedValueOnce({data:null,error:{code:"500"}});
    expect(await buscarRanking("geral")).toEqual({estado:"falhou"});
    rpc.mockRejectedValueOnce(new Error("rede"));
    expect(await buscarRanking("semana")).toEqual({estado:"falhou"});
    rpc.mockResolvedValueOnce({data:bom(),error:null});
    expect((await buscarRanking("semana")).estado).toBe("pronto");
    expect(rpc).toHaveBeenLastCalledWith("ped_ranking",{periodo:"semana"});
  });
  it("entrar e sair vão com o que o servidor espera, e o erro vira frase",async()=>{
    rpc.mockResolvedValue({error:null});
    expect(await participar("Ana")).toBe("");
    expect(rpc).toHaveBeenLastCalledWith("ped_ranking_participar",{participa:true,apelido:"Ana"});
    await participar(null);
    expect(rpc).toHaveBeenLastCalledWith("ped_ranking_participar",{participa:false,apelido:null});
    rpc.mockResolvedValue({error:{code:"23505"}});
    expect(await participar("Ana")).toContain("já está em uso");
  });
  it("visitante usa a lista aberta, sem dado de ninguém como seu",async()=>{
    const {voce:_,...aberta}=bom();
    rpc.mockResolvedValueOnce({data:{...aberta,lista:[{...linha(1,9),apelido:"A. P."}]},error:null});
    const l=await buscarRanking("geral",true);
    expect(rpc).toHaveBeenLastCalledWith("ped_ranking_visitante",{periodo:"geral"});
    expect(l.estado==="pronto"&&l.ranking.voce.apelido).toBeNull();
    expect(await buscarRanking("geral",true)).toEqual(l);
    expect(rpc).toHaveBeenCalledTimes(1);
    limparRanking();
    rpc.mockResolvedValueOnce({data:null,error:{code:"PGRST202"}});
    expect(await buscarRanking("geral",true)).toEqual({estado:"fechado"});
  });
  it("emblemas e sequência só contam como salvos quando o servidor confirma",async()=>{
    rpc.mockResolvedValueOnce({data:true,error:null});
    expect(await enfeitar([1,2],true)).toBe("");
    expect(rpc).toHaveBeenLastCalledWith("ped_ranking_vitrine",{emblemas:[1,2],mostra_dias:true});
    rpc.mockResolvedValueOnce({data:false,error:null});
    expect(await enfeitar([],false)).toContain("Tente de novo");
  });
});
