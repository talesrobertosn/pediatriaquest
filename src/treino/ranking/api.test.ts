import {beforeEach,describe,expect,it,vi} from "vitest";
const rpc=vi.fn();
vi.mock("../imagens",()=>({contaPed:()=>({url:"https://x.supabase.co",chave:"k"})}));
vi.mock("../PainelConta",()=>({iniciar:()=>({rpc})}));
import {buscarRanking,conferirApelido,lerRanking,paraSubir,participar} from "./api";

const linha=(posicao:number,total:number,voce=false)=>({posicao,apelido:"Pessoa "+posicao,total,voce});
const bom=()=>({minimo:5,gente:3,participantes:3,atualizado:"2026-12-23",lista:[linha(1,40),linha(2,31,true),linha(3,9)],voce:{apelido:"Pessoa 2",posicao:2 as number|null,geral:31,semana:4}});
beforeEach(()=>rpc.mockReset());

describe("ranking entre alunos",()=>{
  it("lê a resposta do servidor e recusa a que veio torta",()=>{
    expect(lerRanking(bom())?.lista).toHaveLength(3);
    for(const ruim of [null,{},{...bom(),lista:null},{...bom(),voce:null},{...bom(),lista:[linha(2,4)]},{...bom(),lista:[{...linha(1,4),apelido:""}]},{...bom(),voce:{...bom().voce,geral:-1}}])
      expect(lerRanking(ruim)).toBeNull();
  });
  it("diz quanto falta para passar quem está acima",()=>{
    expect(paraSubir(lerRanking(bom())!)).toEqual({faltam:10,posicao:1});
    expect(paraSubir({...lerRanking(bom())!,lista:[linha(1,40,true)]})).toBeNull();
    expect(paraSubir({...lerRanking(bom())!,lista:[linha(1,40)]})).toBeNull();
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
});
