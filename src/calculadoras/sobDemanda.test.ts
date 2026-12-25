import {expect,test} from "vitest";
import {ferramentas} from "../../nucleo/registro";
import {carregarGrupo,grupoDe} from "./sobDemanda";

test("os dois grupos somam a lista única, e cada ferramenta está no grupo em que a página procura",async()=>{
  const curvas=await carregarGrupo("curvas"),demais=await carregarGrupo("demais");
  expect([...curvas,...demais].map(f=>f.id).sort()).toEqual(ferramentas.map(f=>f.id).sort());
  for(const f of ferramentas)expect((grupoDe(f.id)==="curvas"?curvas:demais).find(x=>x.id===f.id)).toBe(f);
});
