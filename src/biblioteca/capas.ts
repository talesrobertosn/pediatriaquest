import {areaDaCapa,slug} from "./dados";

// A primeira pintura também atende resumos novos. As demais ficam ligadas
// ao id, mesmo quando a ordem muda por busca, leitura ou número de questões.
const pinturas:Record<string,Record<string,string[]>>={
  "Adolescência":{fones:[],mochila:["sigilo-e-autonomia","uso-de-substancias"],livros:["saude-sexual-e-reprodutiva"]},
  "Cardio":{estetoscopio:[],pressao:["hipertensao-arterial"],ausculta:["febre-reumatica","insuficiencia-cardiaca"]},
  "Crescimento e nutrição":{
    frutas:[],regua:["desenvolvimento-neuropsicomotor","puericultura"],legumes:["obesidade-e-sobrepeso"],
    leite:["aleitamento-materno","desnutricao","terapia-nutricional"],
  },
  "Emergência":{maleta:[],pressao:["choque-e-sepse","reanimacao-cardiopulmonar"],jarra:["disturbios-hidroeletroliticos"]},
  "Endócrino":{medidor:[],caneta:["diabetes-e-cetoacidose"]},
  "Gastro":{mingau:[],amostras:["hepatites-e-colestase","hepatite-b","diarreia-persistente-e-cronica","doenca-celiaca"],legumes:["abdome-agudo","constipacao-intestinal"]},
  "Hemato-onco":{tubos:[],amostras:["anemias","anemia-ferropriva"],microscopio:["purpuras-e-hemostasia","leucemias"]},
  "Imunizações":{vacina:[]},
  "Infectologia":{
    microscopio:[],placas:["parasitoses","infeccoes-cutaneas","arboviroses","bacteriologia-e-antimicrobianos","infeccoes-osteoarticulares"],
    termometro:["faringoamigdalite","mononucleose","adenites-e-linfonodomegalias","influenza"],
  },
  "Nefro":{jarra:[],fita:["infeccao-urinaria","hematuria"],amostras:["sindromes-glomerulares","lesao-renal","sindrome-nefrotica"]},
  "Neonatologia":{touca:[],meias:["ictericia-neonatal","avaliacao-e-achados-do-recem-nascido"],gorro:["reanimacao-neonatal","enterocolite-necrosante"]},
  "Neuro":{martelo:[],livros:["transtornos-do-neurodesenvolvimento","disturbios-do-sono"],regua:["tdah-e-dificuldade-escolar"]},
  "Respiratório":{ausculta:[],espacador:["asma","fibrose-cistica"],otoscopio:["laringomalacia-e-estridor-cronico","otite-media","rinossinusite"]},
  "Ética e proteção da criança":{casa:[],livros:["etica-e-bioetica"]},
  "Outros temas":{lupa:[],livros:["reumatologia","saude-publica-e-epidemiologia"],martelo:["ortopedia"],tesoura:["cirurgia-pediatrica"]},
};

export function pinturaDaCapa(area:string,id:string,noite=false){
  const nome=areaDaCapa(area);
  const opcoes=pinturas[nome];
  if(!opcoes)return;
  const nomes=Object.keys(opcoes);
  const objeto=nomes.find(n=>opcoes[n].includes(id))??nomes[0];
  return {tecido:slug(nome)+(noite?"-noite":"-dia"),objeto};
}
