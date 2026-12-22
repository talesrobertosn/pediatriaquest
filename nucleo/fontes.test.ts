import {describe,expect,it} from "vitest";
import {ferramentasComConferencia as ferramentas} from "./registro.js";
import {fichas} from "./fontes.js";

describe("Rastreabilidade das calculadoras",()=>{
  it("cada ferramenta tem ficha e toda ficha corresponde a uma ferramenta",()=>{
    expect(Object.keys(fichas).sort()).toEqual(ferramentas.map(f=>f.id).sort());
  });
  it("cada referência indica página ou endereço público e separa pendências",()=>{
    for(const ficha of Object.values(fichas)){
      expect(ficha.pendencia.trim()).not.toBe("");
      expect(ficha.fontes.length).toBeGreaterThan(0);
      for(const f of ficha.fontes){
        if(f.url) expect(new URL(f.url).protocol).toBe("https:");
        else expect(f.texto).toMatch(/p\. \d/);
      }
    }
  });
});
