export type Agenda={abre:string;fecha:string;minutos:number};

// Os campos datetime-local representam Brasília, mesmo quando o navegador está em outro fuso.
const brasilia=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const local=(ms:number)=>brasilia.format(ms).replace(" ","T");
function instante(valor:string){
  if(typeof valor!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor))return NaN;
  const base=Date.parse(valor+":00Z");
  if(!Number.isFinite(base))return NaN;
  const ms=base+(base-Date.parse(local(base)+":00Z"));
  return local(ms)===valor?ms:NaN;
}
export function conferirAgenda(a:Agenda,mes:string){
  if(!a||typeof a!=="object")throw Error("Confira o calendário.");
  const abre=instante(a.abre),fecha=instante(a.fecha);
  if(!Number.isFinite(abre)||!Number.isFinite(fecha))throw Error("Preencha datas e horários válidos.");
  if(a.abre.slice(0,7)!==mes)throw Error("A abertura deve ocorrer no mês da edição.");
  if(!Number.isSafeInteger(a.minutos)||a.minutos<1||a.minutos>1440)throw Error("Informe uma duração entre 1 e 1.440 minutos.");
  const ultimo=fecha-a.minutos*60000;
  if(ultimo<abre)throw Error("O período precisa comportar a duração da prova.");
  return {abre,fecha,ultimo:local(ultimo),agenda:{abre:a.abre,fecha:a.fecha,minutos:a.minutos}};
}
export function sugerir(mes:string,total:number):Agenda{
  return {abre:mes+"-01T08:00",fecha:mes+"-07T20:00",minutos:total*2};
}
const utc=(ms:number)=>new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,"")+"Z";
export function calendario(a:Agenda,mes:string,rodada:number,total:number){
  const {abre,fecha}=conferirAgenda(a,mes);
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Ped Questoes//Simulado TEP//PT-BR",
    "BEGIN:VEVENT","UID:tep-"+mes+"-"+rodada+"-"+total+"@pedquestoes.com.br","DTSTAMP:"+utc(Date.now()),
    "DTSTART:"+utc(abre),"DTEND:"+utc(fecha),"SUMMARY:Rascunho | Simulado TEP "+mes,
    "DESCRIPTION:"+total+" questões. Duração de "+a.minutos+" minutos.",
    "CLASS:PRIVATE","STATUS:TENTATIVE","TRANSP:TRANSPARENT","END:VEVENT","END:VCALENDAR",""].join("\r\n");
}
