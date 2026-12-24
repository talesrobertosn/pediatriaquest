import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {test,expect} from "vitest";
import {SeloPlano,DadosAssinatura} from "./DadosAssinatura";
import type {Compra} from "./usarCompra";
import type {Assinatura} from "./cobranca";

const futura=new Date(Date.now()+86400000).toISOString();
const paga:Assinatura={ativa:true,ate:futura,plano:"mensal",renova:true,desistirAte:futura,meio:"cartao"};
const tela=(assinatura:Assinatura,livre=false)=>renderToStaticMarkup(createElement(DadosAssinatura,{compra:{conta:"teste",assinatura} as Compra,livre}));
test("somente assinatura vigente recebe medalha e a garantia controla reembolso",()=>{
 expect(renderToStaticMarkup(createElement(SeloPlano,{assinatura:null}))).toBe("");
 expect(renderToStaticMarkup(createElement(SeloPlano,{assinatura:{...paga,ate:"2020-01-01"}}))).toBe("");
 const html=tela(paga);
 for(const s of ["Assinante","Mensal","Cancelar a renovação","Pedir reembolso"])expect(html).toContain(s);
 expect(tela({...paga,desistirAte:"2020-01-01"})).not.toContain("Pedir reembolso");
 const gratis=tela({ativa:false,ate:null,plano:null},true);
 expect(gratis).not.toContain("Assinante");
 expect(gratis).toContain("Acesso completo");
 expect(tela({...paga,meio:"pix",renova:false})).not.toContain("Cancelar a renovação");
});
