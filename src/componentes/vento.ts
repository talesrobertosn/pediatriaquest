// Centro e tamanho em porcentagem da pintura original, antes do corte responsivo.
type Recorte=[tipo:"pipa"|"nuvem"|"folha"|"pendulo"|"lampiao",x:number,y:number,w:number,h:number];
const n=(x:number,y:number,w=11,h=9):Recorte=>["nuvem",x,y,w,h];
const p=(x:number,y:number,w=5,h=10):Recorte=>["pipa",x,y,w,h];
const folha=(x:number,y:number,w:number,h:number):Recorte=>["folha",x,y,w,h];
const luz=(x:number,y:number,w:number,h:number):Recorte=>["lampiao",x,y,w,h];
export function recortes(url:string):Recorte[]{
  const arquivo=url.split("/").pop()?.split(".")[0]??"";
  // O sufixo -cel é a mesma pintura, em tamanho de celular.
  const base=(/-(dia|noite)(-680|-cel)?$|-cel$/.test(arquivo)?arquivo:arquivo.replace(/-[a-zA-Z0-9_-]{8}$/,"")).replace(/-cel$/,"");
  const nome=base==="calculadoras"?"calculadoras-novidade":base.replace(/-(dia|noite)(-680)?$/,"");
  const noite=arquivo.includes("-noite");
  switch(nome){
    case "tep":return [n(89,5,13,6),folha(13,8,19,12)];
    case "ten":return [luz(62,26,23,22)];
    case "r1":return [folha(28,14,19,16),folha(91,37,6,15)];
    case "r4":return [luz(30,9,12,16),folha(5,44,11,18)];
    case "concurso":return [folha(34,24,17,19),n(73,8,14,9),p(64,5,7,8)];
    case "outras":return [n(76,8,18,9),folha(22,11,18,17)];
    case "revalida":return [n(82,16,14,9),folha(14,6,10,10)];
    case "exantemas":case "investiga":case "capa":return [folha(13,10,17,18)];
    case "vacinas":return [folha(85,12,14,14)];
    case "calculadoras-novidade":return [folha(10,10,15,20)];
    case "atlas":return [luz(74,11,18,15)];
    case "flashcards":return [folha(70,8,9,14),n(92,9,10,9)];
    case "temas":return [folha(17,8,9,12)];
    case "armario":return [luz(86,28,11,17),n(20,10,11,8)];
    case "podio":return [p(70.3,5,6,10),p(60.7,15,4,8),p(57.3,8,4,9),
      n(76.3,noite?11:9,11,9),n(51.2,19,12,8),folha(33,22,7,17)];
    case "podio-alto":return [p(88.5,13,12,11),p(71.3,20.6,7,7),
      p(noite?61:68,noite?19.5:15,6,7),n(54,28,17,6),n(94,21,18,7)];
    case "varanda":return [n(51,21,14,12),folha(95,15,10,21),["pendulo",82,31,7,35]];
    case "desempenho":return [n(71,22,17,14),["pendulo",86,27,16,32],folha(4,14,9,26)];
    case "treinar":return noite?[luz(39,47,13,26),n(90,17,8,10)]:[p(82,14,4,10),n(86.6,16,6,9),folha(25,18,10,17)];
    case "calculadoras":return [folha(20,5,9,12),["pendulo",46.3,32,5,32],noite?luz(60,80,14,22):n(19,24,8,8)];
    case "biblioteca":return [folha(38,31,13,42),noite?luz(64,46,11,22):p(54.5,11,3,9),n(60,17,9,9)];
    case "biblioteca-alta":return [folha(38,36,13,29),noite?luz(63,46,12,15):p(54,23,4,7),n(63,25,8,8)];
    case "cronograma-capa":return [folha(93,31,8,32),folha(34,12,11,21),noite?luz(54,67,11,24):n(51,21,6,7)];
    case "revisao":return [folha(86,16,14,25),n(54,18,12,10),noite?luz(13,37,14,32):p(44,6,4,10)];
    case "resumos":return [folha(87,17,14,27),["pendulo",31,26,7,21],n(68,14,10,10)];
    case "plano":return [folha(12,11,15,22),n(64,14,12,10)];
    case "convite":return [folha(22,25,12,15),n(39,20,11,8),...(noite?[]:[p(63.5,14,7,10)])];
    case "estacao":return [folha(97,13,6,19),luz(50.4,41,7,14)];
    case "ranking":return [folha(92,12,12,20),n(49,12,9,9)];
    case "menu":return [folha(99,17,7,24),["pendulo",90,29,4,35]];
    default:return [];
  }
}

export function encaixe(largura:number,altura:number,w:number,h:number,posicao:string,cobrir:boolean){
  const [x,y]=posicao.split(" ").map(v=>parseFloat(v)/100);
  const escala=Math.max(largura/w,altura/h);
  const width=cobrir?w*escala:largura,height=cobrir?h*escala:altura;
  return {width,height,left:(largura-width)*x,top:(altura-height)*y};
}
