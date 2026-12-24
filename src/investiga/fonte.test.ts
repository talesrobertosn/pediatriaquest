import {expect,test} from "vitest";
import doencas from "../../public/investiga/doencas.json";
import {textoDaFonte} from "./Dossie";

const obra="Tratado";
test("seção e capítulo saem com o mesmo formato, sem perder nada",()=>{
  const ver=(secao:string,capitulo:string)=>textoDaFonte({obra,secao,capitulo,pagina:9} as never);
  expect(ver("26","6")).toBe("Tratado · seção 26, cap. 6 · p. 9");
  expect(ver("10 Neonatologia","11.2 Sepse tardia")).toBe("Tratado · seção 10 (Neonatologia), cap. 11.2 (Sepse tardia) · p. 9");
  expect(ver("Seção 20 (Infectologia)","cap. 13 (Viroses exantemáticas)")).toBe("Tratado · seção 20 (Infectologia), cap. 13 (Viroses exantemáticas) · p. 9");
  expect(ver("Seção VII (Emergências reumatológicas)","cap. 33 (Artrites agudas)")).toContain("seção VII (Emergências reumatológicas), cap. 33");
});
test("nenhuma fonte publicada fica com número solto",()=>{
  const ruins=new Set<string>();
  JSON.stringify(doencas,(k,v)=>{if(k==="fonte"&&v?.obra){const t=textoDaFonte(v);if(/· \d+( ·|,|$)|se[çc][ãa]o (se|cap)|cap\. cap/i.test(t))ruins.add(t)}return v});
  expect([...ruins]).toEqual([]);
});
