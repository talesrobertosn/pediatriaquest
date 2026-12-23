import {expect,it,vi} from "vitest";
import {compartilharModulo,moduloTreino} from "./moduloTreino";

it("antecipa somente a interface usada pela rota",()=>{
  expect(moduloTreino("treinar")).toBe("filtros");
  for(const pagina of ["questao","sessao","treinar"])
    expect(moduloTreino(pagina,"tep-2019")).toBe("sessao");
  for(const pagina of ["provas","temas","desempenho","minha-pagina","cronograma"])
    expect(moduloTreino(pagina)).toBeUndefined();
  for(const id of ["historico","provas"])expect(moduloTreino("treinar",id)).toBeUndefined();
});

it("compartilha a transferência mesmo com duas montagens e preserva falha do CSS",async()=>{
  const importar=vi.fn(async()=>{throw new Error("Unable to preload CSS for Filtros")});
  const abrir=compartilharModulo(importar);
  const antecipado=abrir();
  await antecipado.catch(()=>{});
  expect(abrir()).toBe(antecipado);
  await expect(abrir()).rejects.toThrow("Unable to preload CSS");
  expect(importar).toHaveBeenCalledTimes(1);
});
