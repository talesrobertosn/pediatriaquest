import {expect,test} from "vitest";
import {lerRetorno,mensagemRetorno} from "./retorno";
const ler=(parte:string)=>lerRetorno(new URL("https://example.invalid/ped/"+parte));
test("só aceita o retorno do Ped com código único",()=>{
  expect(ler("?ped_login=1#error=access_denied&error_code=otp_expired")).toEqual({rota:"#/conta/link-invalido"});
  expect(ler("?code=abc")).toBeNull();
  expect(ler("?ped_login=1&code=abc")).toEqual({rota:"#/conta/confirmando",codigo:"abc"});
  for(const sufixo of ["","&code=","&code=a&code=b","&code=a&error=invalid"]){
    expect(ler("?ped_login=1"+sufixo)).toEqual({rota:"#/conta/link-invalido"});
  }
});
test("cancelamento não repassa descrições externas para a tela",()=>{
  for(const separador of ["&","#"]){
    const r=ler("?ped_login=1"+separador+"error=access_denied&error_description=externo");
    expect(r).toEqual({rota:"#/conta/cancelado"});
    expect(mensagemRetorno(r!.rota)).not.toContain("externo");
  }
});
