import {chaveRitmo,limites,normalizar,type Plano} from "./ritmo";
import {gravar} from "./historico";

export type RitmoSalvo=Partial<Plano>;
export function validarRitmo(valor:unknown):RitmoSalvo|undefined{
  if(valor===undefined)return;
  if(!valor||typeof valor!=="object"||Array.isArray(valor)||!Object.keys(valor).length)throw Error();
  // A Minha página pode gravar só a data, sem criar um plano.
  const modelo=normalizar(valor);
  const resultado:RitmoSalvo={};
  for(const [campo,dado] of Object.entries(valor)){
    if(!Object.hasOwn(modelo,campo))throw Error();
    if(campo==="limite"&&!Object.hasOwn(valor,"teto")&&(dado===null||typeof dado==="number"&&limites.includes(dado))){
      resultado.limite=dado;continue;
    }
    const esperado=modelo[campo as keyof Plano];
    if(JSON.stringify(esperado)!==JSON.stringify(dado))throw Error();
    Object.assign(resultado,{[campo]:esperado});
  }
  return resultado;
}

export function exportarRitmo(){
  const bruto=localStorage.getItem(chaveRitmo);
  return bruto===null?undefined:validarRitmo(JSON.parse(bruto));
}

function comTeto(p:RitmoSalvo){
  return p.teto===undefined&&p.limite!==undefined&&(p.limite===null||limites.includes(p.limite))?{...p,teto:p.limite}:p;
}

export function prepararRitmo(valor:unknown){
  const recebido=validarRitmo(valor);
  if(!recebido)return;
  const local=exportarRitmo();
  const atual=comTeto(local??{}),arquivo=comTeto(recebido);
  const conflito=Object.keys(arquivo).some(k=>{
    const campo=k as keyof Plano;
    return campo!=="limite" && Object.hasOwn(atual,campo) &&
      JSON.stringify(atual[campo])!==JSON.stringify(arquivo[campo]);
  });
  return {local,recebido,conflito};
}
export type PreviaRitmo=NonNullable<ReturnType<typeof prepararRitmo>>;

export function combinarRitmo({local,recebido}:Pick<PreviaRitmo,"local"|"recebido">,preferirArquivo=false){
  const moderno=local?.teto!==undefined||recebido.teto!==undefined;
  const atual=moderno?comTeto(local??{}):local;
  const arquivo=moderno?comTeto(recebido):recebido;
  const unido=preferirArquivo?{...atual,...arquivo}:{...arquivo,...atual};
  if(unido.limite!==undefined&&unido.teto!==undefined)unido.limite=normalizar(unido).limite;
  return unido;
}

export function unirRitmo({local,recebido}:PreviaRitmo,preferirArquivo=false){
  try{
    if(JSON.stringify(exportarRitmo())!==JSON.stringify(local))return false;
    const unido=combinarRitmo({local,recebido},preferirArquivo);
    return gravar(chaveRitmo,unido);
  }catch{return false}
}

export function descreverRitmo(p:RitmoSalvo){
  const dias=["dom","seg","ter","qua","qui","sex","sáb"];
  return [
    p.dataProva!==undefined&&(p.dataProva?"prova em "+p.dataProva.split("-").reverse().join("/"):"sem data de prova"),
    p.minutos!==undefined&&p.minutos+" min por dia",
    p.novas!==undefined&&p.novas+" novas por dia",
    p.folgas&&(p.folgas.length?"folgas em "+p.folgas.map(d=>dias[d]).join(", "):"sem folgas"),
    p.teto!==undefined&&(p.teto===null?"sem teto de revisões":"até "+p.teto+" revisões"),
    p.limite!==undefined&&p.teto===undefined&&(p.limite===null?"sem teto de revisões":p.limite+" revisões"),
    p.retaFinal!==undefined&&(p.retaFinal?"reta final de "+p.retaFinal+" dias":"sem reta final")
  ].filter(Boolean).join(" · ");
}
