import {expect,it} from "vitest";
import {poseDaFala} from "./poseDaFala";
import {dicas,despertares,roncos,insistencia} from "./falas";

it("distingue a carapaça, o resmungo e o despertar",()=>{
  expect(poseDaFala({quem:"tata",gesto:"soneca",texto:roncos[1],dorme:true})).toBe("bola");
  expect(poseDaFala({quem:"tata",gesto:"esconde",texto:insistencia.tata[0][0]})).toBe("resmungo");
  expect(poseDaFala({quem:"tata",gesto:"surpresa",texto:despertares[0]})).toBe("bocejo");
});
it("associa cada objeto à fala, inclusive a sirene do sexto toque",()=>{
  expect(poseDaFala({quem:"gigi",gesto:"escuta",texto:dicas[0].texto,dica:dicas[0]})).toBe("oculos");
  const pepe={quem:"pepe",gesto:"aceno"} as const;
  expect(poseDaFala({...pepe,texto:"Minha meia!"})).toBe("meia");
  for(const texto of insistencia.pepe[3])expect(poseDaFala({...pepe,texto})).toBe("ambulancia");
  expect(poseDaFala({...pepe,texto:"Bom dia!"})).toBeNull();
});
