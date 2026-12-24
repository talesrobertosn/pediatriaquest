import {expect,test} from "vitest";
import {expressao,pulso} from "../arte/animada/gestos";

test("o pulso parte e termina em repouso",()=>{
  expect([0,1,2,3,4].map(t=>pulso(t,1,3))).toEqual([0,0,1,0,0]);
});

for(const quem of ["gigi","pepe","tata"] as const){
  for(const acao of ["escuta","concorda","surpresa"] as const){
    test(quem+" "+acao+" prepara o gesto e volta ao repouso sem saltos",()=>{
      const inicio=expressao(quem,acao,0);
      expect(inicio.cabeca===0&&inicio.corpo===0&&inicio.altura===0).toBe(true);
      expect(expressao(quem,acao,3)).toStrictEqual(inicio);
      let anterior=inicio,maior=0,salto=0;
      for(let i=1;i<=30*8;i++){
        const gesto=expressao(quem,acao,i/30);
        maior=Math.max(maior,Math.abs(gesto.cabeca));
        salto=Math.max(salto,Math.abs(gesto.cabeca-anterior.cabeca),Math.abs(gesto.corpo-anterior.corpo),Math.abs(gesto.altura-anterior.altura));
        anterior=gesto;
      }
      expect(maior).toBeGreaterThan(2);
      expect(maior).toBeLessThan(6);
      expect(salto).toBeLessThan(1);
    });
  }
}
