import {chaveDoDia,inicioDaChave,somarDias} from "../../util/dia";
import {elegivel} from "../plano/roteiro";
import {chaveRitmo,normalizar} from "../ritmo";
import type {Dados,Questao,Tentativa} from "../tipos";

/**
 * O estudo inventado das páginas modelo: 34 dias de respostas, um plano e um perfil sem nome de ninguém. Tudo sai de
 * contas fixas, então a página de exemplo é sempre a mesma no mesmo dia. Entra a mesma quantidade de questões de cada
 * tema: assim o exemplo não conta quais temas mais caem nem o tamanho do acervo.
 */
const POR_TEMA=20;
const DIAS=34;
const FOLGAS=new Set([4,9,16,17,23,30]);

function sorte(texto:string){
  let h=2166136261;
  for(let i=0;i<texto.length;i++){h^=texto.charCodeAt(i);h=Math.imul(h,16777619)}
  h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;
  return (h>>>0)/4294967296;
}
export function questoesDeExemplo(questoes:Questao[]):Questao[]{
  const temas=new Map<string,Questao[]>();
  for(const q of questoes){
    if(!elegivel(q)||!q.tema||/^(Sem classificação|Outros temas)$/.test(q.tema)) continue;
    (temas.get(q.tema)??temas.set(q.tema,[]).get(q.tema)!).push(q);
  }
  return [...temas].sort(([a],[b])=>a.localeCompare(b,"pt-BR")).filter(([,l])=>l.length>=POR_TEMA)
    .flatMap(([,l])=>[...l].sort((a,b)=>sorte(a.id)-sorte(b.id)).slice(0,POR_TEMA));
}

export function dadosDeExemplo(exemplo:Questao[],agora:number):Dados{
  const fila=[...exemplo].sort((a,b)=>sorte("fila"+a.id)-sorte("fila"+b.id)),historico:Tentativa[]=[],voltam:Questao[]=[];
  const hoje=chaveDoDia(agora);
  let proxima=0;
  for(let atras=DIAS-1;atras>=0;atras--){
    if(FOLGAS.has(atras)) continue;
    const dia=somarDias(hoje,-atras),n=atras===0?7:6+Math.floor(sorte("dia"+atras)*9);
    const comeco=atras===0?Math.max(inicioDaChave(hoje),agora-n*100000):inicioDaChave(dia)+19*3600000;
    for(let i=0;i<n;i++){
      const revisao=i%4===3&&voltam.length>4,q=revisao?voltam.shift()!:fila[proxima++];
      if(!q) break;
      const chance=0.56+0.3*sorte("tema"+q.tema)+(revisao?0.12:0)+0.08*(1-atras/DIAS),certa=sorte(atras+q.id)<chance;
      const outras="ABCDE".slice(0,q.alternativas?.length||q.letras?.length||4).split("").filter(l=>l!==q.gabarito);
      const c=sorte("certeza"+q.id);
      if(!certa) voltam.push(q);
      historico.push({id:q.id,resposta:certa?q.gabarito!:outras[Math.floor(sorte("letra"+q.id)*outras.length)],certa,
        data:Math.min(agora,comeco+i*90000),segundos:45+Math.floor(sorte("tempo"+q.id)*70),
        confianca:c<.62?"seguro":c<.88?"duvida":"chute",modo:"treino"});
    }
  }
  return {historico,favoritas:fila.slice(3,12).map(q=>q.id),notas:{}};
}

/** O que as páginas leem do navegador: o plano, o começo do cronograma, um perfil sem nome e quatro resumos lidos. */
export function gavetaDeExemplo(agora:number):Map<string,unknown>{
  const hoje=chaveDoDia(agora);
  return new Map<string,unknown>([
    [chaveRitmo,normalizar({folgas:[0],novas:10,minutos:45,teto:20,dataProva:somarDias(hoje,40),retaFinal:7})],
    ["ped:cronograma:v1",{inicio:somarDias(hoje,1-DIAS),vista:"semana",tour:true}],
    ["ped:perfil:v1",{nome:"Estudante de exemplo",etapa:"Residente de pediatria, R2",prova:"TEP, Título de Especialista em Pediatria"}],
    ["ped:livros:lidos",["exemplo-1","exemplo-2","exemplo-3","exemplo-4"]],
  ]);
}
