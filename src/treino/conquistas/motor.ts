import {calcularStreak, META_STREAK_DIARIA, proximoMarco} from "../../estado/streak";
import {chaveDoDia, somarDias, FUSO_DIA} from "../../util/dia";
import type {Dados, Questao} from "../tipos";
import type {Rodada} from "../historico";
import type {Estado} from "../sessao/motor";

export type SessaoLocal={rodada:Rodada; estado:Estado|null};
export function calcular(dados:Dados, questoes:Questao[], sessoes:SessaoLocal[], agora:number,cronograma=false){
  const indice=new Map(questoes.map(q=>[q.id,q]));
  const porDia=new Map<string,number>();
  const eventos=dados.historico.filter(t=>t.data<=agora&&t.data>0&&t.resposta.trim()).sort((a,b)=>a.data-b.data);
  const sequencia=calcularStreak(Object.fromEntries(eventos.map((t,i)=>[i,{q:t.data}])),agora);
  const hora=new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",hourCycle:"h23",timeZone:FUSO_DIA});
  const anteriores=new Map<string,typeof eventos[number]>();
  const areas=new Set<string>(), praticadas=new Set<string>(), dominadas=new Set<string>();
  const temaValido=(nome:string)=>nome&&nome!=="Sem classificação";
  let erros=0,duvidas=0,emergencia=0,acertos=0,matinal=0,noite=0;
  for(const q of questoes)if(temaValido(q.tema))areas.add(q.tema);
  for(const t of eventos){
    const dia=chaveDoDia(t.data),h=Number(hora.format(t.data));
    porDia.set(dia,(porDia.get(dia)??0)+1);
    if(h>=5&&h<12)matinal++;
    if(h>=18)noite++;
    const tema=indice.get(t.id)?.tema;
    if(tema&&temaValido(tema)){
      praticadas.add(tema);
      if(t.certa===true)dominadas.add(tema);
    }
    const anterior=anteriores.get(t.id);
    if(anterior?.certa===false)erros++;
    if(anterior?.confianca==="duvida")duvidas++;
    if(anterior&&tema==="Emergências")emergencia++;
    if(t.certa===true)acertos++;
    anteriores.set(t.id,t);
  }
  const completos=sessoes.filter(({rodada:r,estado:e})=>e?.fim && r.ids.length &&
    e.assinatura===r.modo+":"+r.ids.join("|") && r.ids.every(id=>e.itens[id]?.valor?.trim()));
  const mistas=completos.filter(({rodada:r})=>new Set(r.ids.map(id=>indice.get(id)?.tema??"").filter(temaValido)).size>1);
  const dia=chaveDoDia(agora);
  const semana=Array.from({length:7},(_,i)=>{
    const data=somarDias(dia,i-6);
    return {data,n:porDia.get(data)??0};
  });
  const emblema=(id:number,nome:string,descricao:string,valor:number,meta=1)=>({id,nome,descricao,valor,meta,ganhou:valor>=meta});
  const total=Math.max(1,areas.size);
  const emblemas=[
    emblema(1,"Primeira questão","Responda uma questão.",anteriores.size),
    emblema(3,"Primeiro acerto","Acerte uma questão com gabarito.",acertos),
    emblema(13,"Primeiro dia de estudo","Responda em um dia.",porDia.size),
    emblema(2,"7 dias seguidos","Faça cinco questões por dia por uma semana.",sequencia.recorde,7),
    emblema(4,"100 questões","Responda 100 questões diferentes.",anteriores.size,100),
    emblema(6,"Primeira revisão de erro","Refaça uma questão que errou.",erros),
    emblema(10,"Revisão de emergência","Refaça uma questão de Emergências.",emergencia),
    emblema(17,"Dúvida revisada","Refaça uma questão em que marcou dúvida.",duvidas),
    emblema(23,"Mochila de favoritas","Mantenha cinco questões favoritas.",new Set(dados.favoritas).size,5),
    emblema(11,"10 questões seguidas","Complete uma sessão de dez questões ou mais.",Math.max(0,...completos.map(s=>s.rodada.ids.length)),10),
    emblema(9,"Sessão cronometrada","Complete um simulado com limite de tempo.",completos.filter(s=>s.rodada.modo==="simulado"&&s.estado!.limite>0).length),
    emblema(12,"Simulado completo","Entregue um simulado sem deixar questões em branco.",completos.filter(s=>s.rodada.modo==="simulado").length),
    emblema(14,"30 dias de estudo","Responda em 30 dias diferentes.",porDia.size,30),
    emblema(15,"Sessão matinal","Responda entre 5h e meio-dia.",matinal),
    emblema(16,"Sessão noturna","Responda entre 18h e meia-noite.",noite),
    emblema(21,"Primeiro cronograma","Personalize seu ritmo no cronograma.",Number(cronograma)),
    emblema(22,"Temas mistos","Complete uma sessão com dois temas ou mais.",mistas.length),
    emblema(19,"Todas as áreas visitadas","Responda em cada grande tema do acervo.",praticadas.size,total),
    emblema(24,"Todas as áreas praticadas","Acerte em cada grande tema do acervo.",dominadas.size,total)
  ];
  return {emblemas,sequencia,semana,marco:proximoMarco(sequencia.atual),faltam:Math.max(0,META_STREAK_DIARIA-sequencia.hojeContagem)};
}
