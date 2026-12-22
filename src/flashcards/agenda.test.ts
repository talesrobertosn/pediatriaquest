import {expect,test} from "vitest";
import {NOTAS,prazo,responder,situacao,type Nota,type Registro} from "./agenda";

const DIA=86400000;
const t0=Date.UTC(2026,11,22,15); // 12h em São Paulo
const prazos=(r?:Registro,agora=t0)=>NOTAS.map(n=>prazo(r,n.id,agora));
const seguidas=(nota:Nota,n:number)=>{
  let r:Registro|undefined,agora=t0;
  const dias:(number|null)[]=[];
  for(let i=0;i<n;i++){
    r=responder(r,nota,agora);
    dias.push(r.proximaRevisao===null?null:(r.proximaRevisao-agora)/DIA);
    agora=r.proximaRevisao??agora;
  }
  return dias;
};

test("cada botão segue uma escada da revisão das questões e o quinto acerto tira o cartão da fila",()=>{
  expect(seguidas("dificil",5)).toEqual([1,3,7,14,null]);
  expect(seguidas("bom",5)).toEqual([3,7,21,45,null]);
  expect(seguidas("facil",5)).toEqual([10,30,90,180,null]);
});
test("o botão mostra o mesmo prazo que a resposta grava",()=>{
  expect(prazos()).toEqual(["hoje","1 dia","3 dias","10 dias"]);
  const r=responder(undefined,"bom",t0);
  expect(prazos(r,t0+3*DIA)).toEqual(["hoje","3 dias","7 dias","30 dias"]);
  let quase:Registro|undefined;
  for(let i=0;i<4;i++)quase=responder(quase,"bom",t0);
  expect(prazos(quase)).toEqual(["hoje","sai da fila","sai da fila","sai da fila"]);
});
test("errar volta hoje, recomeça a escada e conta o erro",()=>{
  let r=responder(responder(undefined,"facil",t0),"facil",t0+10*DIA);
  r=responder(r,"denovo",t0+40*DIA);
  expect(r).toMatchObject({c:false,sequencia:0,tentativas:3,acertos:2,erros:1});
  expect(situacao(r,t0+40*DIA)).toBe("aprender");
  expect(prazos(r,t0+40*DIA)).toEqual(["hoje","1 dia","3 dias","10 dias"]);
});
test("guarda a primeira resposta e só conta como revisão o cartão que já estava aprendido",()=>{
  const novo=responder(undefined,"denovo",t0);
  expect(novo.primeiraEm).toBe(t0);
  const aprendido=responder(novo,"bom",t0+1000);
  expect(aprendido.revisadoEm).toBeUndefined();
  const revisto=responder(aprendido,"denovo",t0+3*DIA);
  expect(revisto).toMatchObject({primeiraEm:t0,revisadoEm:t0+3*DIA});
  // repetir no mesmo dia não gasta outra revisão
  expect(responder(revisto,"bom",t0+3*DIA+5000).revisadoEm).toBe(t0+3*DIA);
});
test("a revisão abre no começo do dia marcado, no fuso de São Paulo",()=>{
  const noite=Date.UTC(2026,11,23,1); // 22h do dia 22 em São Paulo
  const r=responder(undefined,"dificil",noite);
  expect(situacao(r,noite)).toBe("espera");
  expect(situacao(r,Date.UTC(2026,11,23,2,59))).toBe("espera");
  expect(situacao(r,Date.UTC(2026,11,23,3))).toBe("revisar");
});
