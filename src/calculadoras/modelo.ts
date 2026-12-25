import { crescimento, referenciaOms } from "../../nucleo/crescimento";
import { pressao } from "../../nucleo/pressao";
import { numero } from "../../nucleo/tipos";
import { classify } from "../../terceiros/pedi-growth/src/classify";
import { lookupLms } from "../../terceiros/pedi-growth/src/lms";
import { computeZScore, normalCdf } from "../../terceiros/pedi-growth/src/calculator";
import pcM from "../../terceiros/pedi-growth/src/data/hcfa-boys-0-5.json";
import pcF from "../../terceiros/pedi-growth/src/data/hcfa-girls-0-5.json";
import compM from "../../terceiros/pedi-growth/src/data/wfl-boys.json";
import compF from "../../terceiros/pedi-growth/src/data/wfl-girls.json";
import altM from "../../terceiros/pedi-growth/src/data/wfh-boys.json";
import altF from "../../terceiros/pedi-growth/src/data/wfh-girls.json";

export const nomes = {peso:"Peso", estatura:"Estatura", imc:"IMC", pc:"Perímetro cefálico", proporcional:"Peso por estatura"};
export type Tipo = keyof typeof nomes;
export type Sexo = "masculino" | "feminino";
export const vazio = {anos:"", meses:"", peso:"", estatura:"", imc:"", pc:""};
export type Medida = typeof vazio;
export const par = {sistolica:"", diastolica:""};
export const ler = (s:string) => /^\d*[.,]?\d+$|^\d+[.,]$/.test(s) ? Number(s.replace(",",".")) : NaN;
export const idade = (m:Medida) => m.anos || m.meses ? ler(m.anos || "0")*12 + ler(m.meses || "0") : NaN;
export const entreDatas = (inicio:string, fim:string) => (Date.parse(fim)-Date.parse(inicio))/86400000/30.4375;
export const rotuloIdade = (x:number) => x>=12 ? Math.floor(x/12)+" a "+numero(x%12,2)+" m" : numero(x,2)+" m";
export const dias = (x:number) => Math.round(x*30.4375);
export const unidade = (t:Tipo) => t==="imc"?"kg/m²":t==="estatura"||t==="pc"?"cm":"kg";
export const maximo = (t:Tipo) => t==="peso"?120:t==="pc"||t==="proporcional"?1856/30.4375:228;

export function referencia(t:Tipo, sexo:Sexo, x:number, deitado:boolean) {
  const menino = sexo==="masculino";
  if (t==="pc") return lookupLms(menino?pcM:pcF, dias(x));
  if (t==="proporcional") return lookupLms(deitado?(menino?compM:compF):(menino?altM:altF),x);
  return referenciaOms(t,sexo,x);
}

export function linhasOms(t:Tipo, sexo:Sexo, x:number, deitado:boolean, escores:number[]) {
  const lms = referencia(t,sexo,x,deitado);
  if (!lms) return [];
  const {L,M,S} = lms;
  return escores.map(z=>Math.abs(L)<1e-10?M*Math.exp(S*z):M*(1+L*S*z)**(1/L));
}

const traducao:Record<string,string> = {
  "Below expected":"Abaixo do esperado", "Adequate":"Adequado", "Above expected":"Acima do esperado",
  "Severe wasting":"Magreza acentuada", Wasting:"Magreza", "Normal weight":"Peso adequado",
  "Risk of overweight":"Risco de sobrepeso", Overweight:"Sobrepeso", Obesity:"Obesidade"
};
export function avaliar(m:Medida, t:Tipo, sexo:Sexo) {
  const meses=idade(m), deitado=dias(meses)<731, altura=ler(m.estatura), peso=ler(m.peso);
  const x=t==="proporcional"?altura:t==="pc"?Math.min(meses,maximo(t)):meses;
  const y=t==="proporcional"?peso:t==="imc"&&!m.imc?peso/(altura/100)**2:ler(m[t]);
  if (!Number.isFinite(meses)) return {erro:"Informe a idade em anos ou meses."};
  if ((t==="pc"||t==="proporcional") ? dias(meses)>1856 : meses>maximo(t)) return {erro:"Referência disponível até "+numero(maximo(t),2)+" meses."};
  if (!(y>0 && Number.isFinite(y) && Number.isFinite(x))) return {erro:
    t==="imc"?"Informe peso e estatura ou o IMC.":t==="proporcional"?"Informe peso e estatura.":"Informe "+nomes[t].toLowerCase()+" em "+unidade(t)+"."};
  // Quando a conta junta peso e estatura, cada um passa pela mesma faixa da sua aba: 1,10 m digitado como cm não vira IMC.
  if (t==="proporcional" || (t==="imc" && !m.imc)) for (const [valor,min,max,u] of [[peso,.3,150,"kg"],[altura,25,210,"cm"]] as const)
    if (valor<min || valor>max) return {erro:`Confira a medida. A faixa aceita é de ${numero(min)} a ${max} ${u}.`};
  const lms=referencia(t,sexo,x,deitado);
  if (!lms) return {erro:t==="proporcional"?(deitado?"Comprimento de 45 a 110 cm.":"Estatura de 65 a 120 cm."):"Sem referência para a idade."};
  const z=computeZScore(y,lms), p=normalCdf(z)*100;
  if (!Number.isFinite(z)) return {erro:"Confira a medida e a unidade."};
  if (t==="pc"||t==="proporcional") {
    const indicator=t==="pc"?"head-circumference-for-age":deitado?"weight-for-length":"weight-for-height";
    const classe=classify({indicator,zScore:z,percentile:p},dias(meses));
    return {x,y,z,p,classe:traducao[classe.label],avisos:[]};
  }
  const r=crescimento.find(f=>f.id===t+"-para-idade")!.calcular({sexo,idade:meses,[t]:y});
  if (!r.ok) return {erro:Object.values(r.erros)[0]};
  return {x,y,z,p,classe:r.interpretacao,avisos:r.avisos};
}

export function mediaPa(sexo:Sexo, m:Medida, pares:typeof par[]) {
  const base={sexo,idade:idade(m),estatura:ler(m.estatura)};
  let s=0,d=0;
  for (const [i,p] of pares.entries()) {
    const sistolica=ler(p.sistolica), diastolica=ler(p.diastolica);
    const r=pressao.calcular({...base,sistolica,diastolica});
    if (!r.ok) return {erro:(r.erros.idade||r.erros.estatura||("Medida "+(i+1)+". "+Object.values(r.erros)[0]))};
    s+=sistolica; d+=diastolica;
  }
  const sistolica=s/pares.length, diastolica=d/pares.length;
  return {valores:[sistolica,diastolica],resultado:pressao.calcular({...base,sistolica,diastolica})};
}
