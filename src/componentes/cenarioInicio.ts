// Mesmo marco do Orto. Com dois ambientes, a alternância é o único ciclo sem repetição.
const marco=Date.UTC(2026,0,1,3);
const duracao=2*60*60*1000;

export function faixaInicio(agora:number, busca=""){
  const faixa=Math.floor((agora-marco)/duracao);
  const previa=new URLSearchParams(busca).get("cenario");
  const cenario=previa==="quarto"||previa==="observatorio"?previa:
    faixa%2===0?"observatorio":"quarto";
  return {cenario,proxima:marco+(faixa+1)*duracao};
}
