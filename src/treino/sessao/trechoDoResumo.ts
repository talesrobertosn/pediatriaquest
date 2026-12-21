/**
 * Escolhe, dentro do resumo do tema, a parte que mais conversa com a questão. Só depende do formato do resumo
 * (blocos de texto com títulos de nível 2), nunca do texto em si: os resumos podem ser trocados à vontade.
 */
export type BlocoResumo={id:string;texto:string;nivel:number};
export type ParteResumo={id:string;titulo:string;blocos:BlocoResumo[]};
export type Trecho={parte:ParteResumo;texto:string;pontos:number};

const VAZIAS=new Set(("para como mais qual quais quando onde esta este esse essa isso pela pelo pelas pelos entre sobre apos desde "+
  "seus suas dele dela mesmo mesma ainda tambem porque muito pouco cada todo toda todos todas deve devem pode podem sendo "+
  "foram havia apresenta apresentou paciente crianca anos meses dias horas exame fisico historia quadro seguinte alternativa "+
  "correta incorreta conduta diagnostico provavel indicada indicado menino menina lactente escolar adolescente mae idade com sem uma uns "+
  "que dos das nos nas por nao sim aos").split(" "));

const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export const palavras=(s:string)=>[...new Set(normal(s).match(/[a-z0-9]{3,}/g)??[])].filter(p=>!VAZIAS.has(p)&&!/^\d+$/.test(p));
/** Tira a marcação do texto para mostrar uma amostra em linha. */
export const semMarcas=(s:string)=>s.replace(/\*\*|==|^#{1,3}\s+|^>\s+|^[-*]\s+/gm,"").replace(/\s+/g," ").trim();

/** Agrupa os blocos pelos títulos de nível 2. O que vem antes do primeiro título é a apresentação. */
export function partesDoResumo(blocos:BlocoResumo[]):ParteResumo[]{
  const partes:ParteResumo[]=[];
  for(const b of blocos){
    if(b.nivel===2) partes.push({id:b.id,titulo:semMarcas(b.texto),blocos:[]});
    else if(partes.length) partes[partes.length-1].blocos.push(b);
    else partes.push({id:b.id,titulo:"",blocos:[b]});
  }
  return partes.filter(p=>p.blocos.length);
}

const ehTabela=(t:string)=>t.trimStart().startsWith("|");

/**
 * A parte com mais palavras da questão, pesando mais as palavras raras no resumo (as que aparecem em poucas partes).
 * Sem nenhuma palavra em comum, fica a primeira parte com título. Devolve null se o resumo não tem texto.
 */
export function trechoMaisRelevante(partes:ParteResumo[],consulta:string):Trecho|null{
  if(!partes.length) return null;
  const termos=palavras(consulta);
  const textos=partes.map(p=>new Set(palavras(p.titulo+" "+p.blocos.map(b=>b.texto).join(" "))));
  const peso=new Map(termos.map(t=>[t,textos.filter(s=>s.has(t)).length]));
  const pontuar=(conjunto:Set<string>)=>termos.reduce((s,t)=>s+(conjunto.has(t)?1/(peso.get(t)||1):0),0);
  let melhor=partes.findIndex(p=>p.titulo), maior=0;
  if(melhor<0) melhor=0;
  textos.forEach((s,i)=>{
    // A apresentação (sem título) só vence se for a única parte.
    const pontos=partes[i].titulo||partes.length===1?pontuar(s):0;
    if(pontos>maior){maior=pontos;melhor=i}
  });
  const parte=partes[melhor];
  const candidatos=parte.blocos.filter(b=>!b.nivel&&!ehTabela(b.texto));
  let amostra=candidatos[0]?.texto ?? parte.blocos[0].texto, nota=-1;
  for(const b of candidatos){
    const n=pontuar(new Set(palavras(b.texto)));
    if(n>nota){nota=n;amostra=b.texto}
  }
  return {parte,texto:semMarcas(amostra),pontos:maior};
}
