import {calcularStreak, META_STREAK_DIARIA, proximoMarco} from "../../estado/streak";
import {chaveDoDia, somarDias, FUSO_DIA} from "../../util/dia";
import type {Dados, Questao} from "../tipos";
import type {Rodada} from "../historico";
import type {Estado} from "../sessao/motor";

export type SessaoLocal={rodada:Rodada; estado:Estado|null};
/** O que não vem do histórico de respostas: leituras marcadas na biblioteca e o banco do cronograma. */
export type Extras={lidos?:number; cartoes?:number; banco?:{vistos:number;total:number}};
export type Emblema={id:number;nome:string;descricao:string;valor:number;meta:number;ganhou:boolean;emBreve?:boolean};
export function calcular(dados:Dados, questoes:Questao[], sessoes:SessaoLocal[], agora:number,cronograma=false,extras:Extras={}){
  const indice=new Map(questoes.map(q=>[q.id,q]));
  const porDia=new Map<string,number>();
  const eventos=dados.historico.filter(t=>t.data<=agora&&t.data>0&&t.resposta.trim()).sort((a,b)=>a.data-b.data);
  const sequencia=calcularStreak(Object.fromEntries(eventos.map((t,i)=>[i,{q:t.data}])),agora);
  const hora=new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",hourCycle:"h23",timeZone:FUSO_DIA});
  const anteriores=new Map<string,typeof eventos[number]>();
  const areas=new Set<string>(), praticadas=new Set<string>(), dominadas=new Set<string>();
  const temaValido=(nome:string)=>nome&&nome!=="Sem classificação";
  let erros=0,duvidas=0,emergencia=0,acertos=0,matinal=0,noite=0,certas=0,avaliadas=0,segundos=0;
  const porTema=new Map<string,{total:number;feitas:number}>();
  const erradas=new Set<string>(),corrigidas=new Set<string>(),notas=new Map<string,{n:number;certas:number}>();
  let seguidos=0,melhorSerie=0,refeitas=0,volta=0,passado=0;
  const esclarecidas=new Set<string>(),fixadas=new Set<string>(),ultimoAcerto=new Map<string,number>(),areasDoDia=new Map<string,Set<string>>();
  const DIA=86400000;
  for(const q of questoes)if(temaValido(q.tema)){
    areas.add(q.tema);
    const t=porTema.get(q.tema)??{total:0,feitas:0};
    t.total++;porTema.set(q.tema,t);
  }
  for(const t of eventos){
    const dia=chaveDoDia(t.data),h=Number(hora.format(t.data));
    porDia.set(dia,(porDia.get(dia)??0)+1);
    if(passado&&t.data-passado>=14*DIA)volta++;
    passado=t.data;
    if(h>=5&&h<12)matinal++;
    if(h>=18)noite++;
    const tema=indice.get(t.id)?.tema;
    if(t.certa!==null){
      avaliadas++;if(t.certa)certas++;
      seguidos=t.certa?seguidos+1:0;melhorSerie=Math.max(melhorSerie,seguidos);
      if(tema&&temaValido(tema)){const n=notas.get(tema)??{n:0,certas:0};n.n++;if(t.certa)n.certas++;notas.set(tema,n)}
    }
    segundos+=Number.isFinite(t.segundos)?t.segundos:0;
    if(tema&&temaValido(tema)){
      if(!anteriores.has(t.id))porTema.get(tema)!.feitas++;
      praticadas.add(tema);
      areasDoDia.set(dia,(areasDoDia.get(dia)??new Set()).add(tema));
      if(t.certa===true)dominadas.add(tema);
    }
    const anterior=anteriores.get(t.id);
    if(anterior)refeitas++;
    if(t.certa&&anterior?.confianca==="duvida")esclarecidas.add(t.id);
    if(t.certa){const antes=ultimoAcerto.get(t.id);if(antes&&t.data-antes>=30*DIA)fixadas.add(t.id);ultimoAcerto.set(t.id,t.data)}
    else if(t.certa===false)ultimoAcerto.delete(t.id);
    if(anterior?.certa===false)erros++;
    if(t.certa===false)erradas.add(t.id);else if(t.certa&&erradas.has(t.id))corrigidas.add(t.id);
    if(anterior?.confianca==="duvida")duvidas++;
    if(anterior&&tema==="Emergências")emergencia++;
    if(t.certa===true)acertos++;
    anteriores.set(t.id,t);
  }
  const completos=sessoes.filter(({rodada:r,estado:e})=>e?.fim && r.ids.length &&
    e.assinatura===r.modo+":"+r.ids.join("|") && r.ids.every(id=>e.itens[id]?.valor?.trim()));
  const mistas=completos.filter(({rodada:r})=>new Set(r.ids.map(id=>indice.get(id)?.tema??"").filter(temaValido)).size>1);
  // Só conta a questão com uma letra no gabarito: anulada e discursiva ficam fora da nota.
  const nota=({rodada:r,estado:e}:SessaoLocal)=>{
    const comGabarito=r.ids.filter(id=>/^[A-E]$/.test(indice.get(id)?.gabarito??""));
    return comGabarito.length>=20?Math.floor(100*comGabarito.filter(id=>e!.itens[id].valor===indice.get(id)!.gabarito).length/comGabarito.length):0;
  };
  const melhorSimulado=Math.max(0,...completos.filter(s=>s.rodada.modo==="simulado").map(nota));
  const maiorDia=Math.max(0,...porDia.values());
  // A melhor semana corrida: a soma de sete dias seguidos, terminando em cada dia com estudo.
  const melhorSemana=Math.max(0,...[...porDia.keys()].map(d=>Array.from({length:7},(_,i)=>porDia.get(somarDias(d,-i))??0).reduce((a,b)=>a+b,0)));
  const variedade=Math.max(0,...[...areasDoDia.values()].map(a=>a.size));
  const percorridas=[...porTema.values()].filter(n=>n.feitas>=20).length;
  const firmes=[...notas.values()].filter(n=>n.n>=20&&n.certas/n.n>=.7).length;
  const dia=chaveDoDia(agora);
  const semana=Array.from({length:7},(_,i)=>{
    const data=somarDias(dia,i-6);
    return {data,n:porDia.get(data)??0};
  });
  // Em porcentagem, para o tamanho do banco não aparecer na barra do emblema.
  const parte=(n:number,de:number)=>Math.floor(100*n/de);
  const emblema=(id:number,nome:string,descricao:string,valor:number,meta=1):Emblema=>({id,nome,descricao,valor,meta,ganhou:valor>=meta});
  // A área mais adiantada: a que tem a maior parte das questões já respondida.
  const frente=[...porTema.values()].sort((a,b)=>b.feitas/b.total-a.feitas/a.total||a.total-b.total)[0]??{total:1,feitas:0};
  const banco=extras.banco&&extras.banco.total>0?extras.banco:{vistos:0,total:1};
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
    emblema(24,"Todas as áreas praticadas","Acerte em cada grande tema do acervo.",dominadas.size,total),
    emblema(5,"Primeiro resumo lido","Marque um resumo como lido na biblioteca.",extras.lidos??0),
    emblema(7,"10 resumos lidos","Marque dez resumos como lidos na biblioteca.",extras.lidos??0,10),
    emblema(8,"Primeira área concluída","Responda todas as questões de um grande tema.",parte(frente.feitas,frente.total),100),
    emblema(20,"Plano concluído","Responda todas as objetivas do banco do cronograma.",parte(banco.vistos,banco.total),100),
    emblema(18,"Primeiro lote de cartões","Responda dez flashcards diferentes.",extras.cartoes??0,10),
    emblema(27,"Fogueira acesa","Faça cinco questões por dia por três dias seguidos.",sequencia.recorde,3),
    emblema(28,"Um mês sem falhar","Faça cinco questões por dia por 30 dias seguidos.",sequencia.recorde,30),
    emblema(36,"100 dias de estudo","Responda em 100 dias diferentes.",porDia.size,100),
    emblema(33,"Plantão de 50","Responda 50 questões em um só dia.",maiorDia,50),
    emblema(25,"500 questões","Responda 500 questões diferentes.",anteriores.size,500),
    emblema(26,"Mil questões","Responda 1.000 questões diferentes.",anteriores.size,1000),
    emblema(29,"Dez na mosca","Acerte dez questões seguidas.",melhorSerie,10),
    emblema(34,"Simulado acima de 70%","Entregue um simulado de 20 questões ou mais com 70% de acerto.",melhorSimulado,70),
    emblema(30,"25 erros corrigidos","Volte a 25 questões que errou e acerte.",corrigidas.size,25),
    emblema(35,"Cinco temas firmes","Mantenha 70% de acerto, com 20 respostas ou mais, em cinco grandes temas.",firmes,5),
    emblema(31,"Estante cheia","Marque 25 resumos como lidos na biblioteca.",extras.lidos??0,25),
    emblema(32,"Caderno de anotações","Escreva em dez questões.",Object.values(dados.notas).filter(n=>n.trim()).length,10),
    emblema(37,"Rosa dos ventos","Responda questões de cinco grandes temas no mesmo dia.",variedade,5),
    emblema(38,"Farol aceso","Faça cinco questões por dia por 14 dias seguidos.",sequencia.recorde,14),
    emblema(39,"De volta ao caminho","Volte a responder depois de 14 dias parado.",volta),
    emblema(40,"Erro que vira raiz","Volte a dez questões que errou e acerte.",corrigidas.size,10),
    emblema(41,"Semana de vento a favor","Responda 100 questões em sete dias corridos.",melhorSemana,100),
    emblema(42,"Dúvida esclarecida","Acerte dez questões em que havia marcado dúvida.",esclarecidas.size,10),
    emblema(43,"Mapa percorrido","Responda 20 questões ou mais em dez grandes temas.",percorridas,10),
    emblema(44,"Dez horas de estudo","Some dez horas respondendo questões.",Math.floor(segundos/3600),10),
    emblema(45,"Memória ancorada","Acerte de novo dez questões, 30 dias ou mais depois do último acerto.",fixadas.size,10),
    emblema(46,"Hora da revisão","Refaça questões já respondidas 100 vezes.",refeitas,100),
    emblema(47,"Travessia dos cartões","Responda 100 flashcards diferentes.",extras.cartoes??0,100),
    emblema(48,"Estrela-guia","Responda 3.000 questões diferentes.",anteriores.size,3000)
  ];
  const numeros={respondidas:anteriores.size,respostas:eventos.length,acerto:avaliadas?Math.round(100*certas/avaliadas):null,
    dias:porDia.size,segundos,maiorDia,temas:praticadas.size,totalTemas:areas.size};
  return {emblemas,numeros,porDia,sequencia,semana,marco:proximoMarco(sequencia.atual),faltam:Math.max(0,META_STREAK_DIARIA-sequencia.hojeContagem)};
}
