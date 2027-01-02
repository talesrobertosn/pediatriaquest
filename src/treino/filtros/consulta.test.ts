import {describe,expect,it} from "vitest";
import {daConsulta,linkTreinar,paraConsulta} from "./consulta";
import {padrao,type Recorte} from "./motor";

const PADRAO:Recorte={...padrao,chave:true};
const arvore=[{nome:"Neonatologia",filhos:["Neonatologia/Icterícia","Neonatologia/Sepse"]},{nome:"Pneumologia",filhos:["Pneumologia/Asma"]}];
const volta=(f:Recorte)=>daConsulta(new URLSearchParams(paraConsulta(f,arvore)),()=>arvore);

describe("filtro no endereço",()=>{
  it("o padrão não ocupa o endereço, e endereço vazio não é filtro",()=>{
    expect(paraConsulta(PADRAO,arvore)).toBe("");
    expect(daConsulta(new URLSearchParams(""))).toBeNull();
  });
  it("vai e volta sem perder nada",()=>{
    const f:Recorte={...PADRAO,estado:"erradas",temas:["Neonatologia/Icterícia","Neonatologia/Sepse","Pneumologia/Asma"],provas:["tep-2024"],busca:"febre & tosse",
      imagem:true,chave:false,limite:0,modo:"simulado",ordem:"antiga",dificuldade:"alta",comentario:true,simulados:true,minutos:120};
    expect(volta(f)).toEqual(f);
    for(const tipo of ["discursiva","externa","simulado"] as const) expect(volta({...padrao,tipo})).toEqual({...padrao,tipo});
  });
  it("a área inteira vai pelo nome",()=>{
    expect(paraConsulta({...PADRAO,temas:arvore[0].filhos},arvore)).toBe("tema=Neonatologia");
  });
  it("valor desconhecido cai no padrão",()=>{
    expect(daConsulta(new URLSearchParams("situacao=toString&n=abc&modo=x&minutos=-3&dificuldade=y"))).toEqual(PADRAO);
  });
  it("monta link pronto para as outras páginas",()=>{
    expect(linkTreinar({estado:"erradas",limite:0})).toBe("#/treinar?situacao=erradas&n=todas");
    expect(linkTreinar({})).toBe("#/treinar");
  });
});

it("preserva o termo inteiro ao recarregar ou abrir o destino do Menu",()=>{
  for(const tamanho of [119,120,121,240]){
    const busca="Z".repeat(tamanho-3)+"&+#";
    const link=linkTreinar({busca});
    expect(daConsulta(new URLSearchParams(link.split("?")[1]))?.busca).toBe(busca);
  }
});
