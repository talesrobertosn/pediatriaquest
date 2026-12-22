// Apenas a escala gráfica do texto já arredondado pelo motor. Nunca converter vazão em volume.
export function escalaVolume(volume:string) {
  const partes=/^(\d+(?:,\d+)?)(?: a (\d+(?:,\d+)?))? mL$/.exec(volume);
  if(!partes) return;
  const extremos=partes.slice(1).filter(Boolean).map(s=>Number(s.replace(",",".")));
  const max=extremos.at(-1)!;
  if(!Number.isFinite(max)||max<=0||extremos[0]>max) return;
  const base=10**Math.floor(Math.log10(max));
  const teto=[1,2,5,10].map(n=>n*base).find(n=>n>=max)!;
  return {extremos,teto};
}
