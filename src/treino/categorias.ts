import type {Prova} from "./tipos";

/** As provas que não são do TEP, separadas por quem faz cada uma. A ordem é a que aparece no site. */
export const categorias={
  r4:{nome:"Residência R4",curto:"Residência R4",descricao:"Pré-requisito em Pediatria e especialidades pediátricas",
    publico:"Para quem já é pediatra e vai fazer uma especialidade: neonatologia, UTI, cardiologia, neurologia e outras."},
  outras:{nome:"Outras vias de residência",curto:"Outras vias",descricao:"Cirurgia pediátrica, psiquiatria e anos adicionais",publico:"Programas com outras vias de ingresso ou ano adicional. Confira o pré-requisito no edital."},
  r1:{nome:"Residência R1",curto:"Residência R1",descricao:"Acesso direto, só a parte de pediatria",
    publico:"Para quem vai entrar na residência. Só as questões de pediatria das provas de acesso direto."},
  revalida:{nome:"Revalida e Enamed",curto:"Revalida e Enamed",descricao:"Só as questões de pediatria",
    publico:"Para revalidar o diploma ou fechar a graduação. Só as questões de pediatria."},
  concurso:{nome:"Concursos para pediatra",curto:"Concursos",descricao:"Prefeituras, estados, hospitais e forças de segurança",
    publico:"Para quem quer a vaga de pediatra ou de especialista em prefeituras, estados e hospitais públicos."},
  ten:{nome:"Título em Neonatologia",curto:"Título em Neonatologia",descricao:"Prova da Sociedade Brasileira de Pediatria",
    publico:"Para quem busca o título de especialista em neonatologia."},
} as const;
export type Categoria=keyof typeof categorias;
export const listaCategorias=Object.keys(categorias) as Categoria[];

// Instituições cujo nome de caderno não diz "residência" nem "pré-requisito".
const RESIDENCIAS=/^(SES-PE|UFCSPA|Unicamp|UFG|Fuvest|UFSM|Enare|GHC|HCPA|Unirio) · /;

/** A categoria sai do nome do caderno. Caderno do TEP e simulado não têm categoria. */
export function categoria(p:Pick<Prova,"id"|"nome"|"tipo">):Categoria|undefined{
  if(p.tipo!=="externa") return undefined;
  if(/^enare-\d{4}-(cirurgia-pediatrica|psiquiatria-da-infancia-e-adolescencia|transplante-pediatria-r3)$/.test(p.id)||p.id==="ses-pe-2026-grupo-12-r3-oncologia-pediatrica")return "outras";
  if(p.id.startsWith("sbp-ten-")) return "ten";
  if(/Revalida|Enamed/i.test(p.nome)) return "revalida";
  if(/Concurso/i.test(p.nome)) return "concurso";
  if(/Acesso direto/i.test(p.nome)||p.id.includes("acesso-direto")) return "r1";
  return /Residência|Pré-requisito/i.test(p.nome)||RESIDENCIAS.test(p.nome)?"r4":"concurso";
}

const ESPECIALIDADES:[string,RegExp][]=[
  ["Alergia e imunologia",/alerg|imunolog/],["Cardiologia",/cardio/],["Cirurgia pediátrica",/cirurgi/],["Emergência",/emerg/],
  ["Endocrinologia",/endocrin/],["Gastroenterologia",/gastro|hepato/],["Hematologia",/hemato/],["Infectologia",/infecto/],
  ["Medicina do adolescente",/adolescente|hebiatr/],["Medicina intensiva",/intensiv/],["Nefrologia",/nefro/],["Neonatologia",/neonat/],
  ["Neurologia",/neuro/],["Nutrologia",/nutro/],["Oncologia",/oncol|cancerol/],["Pneumologia",/pneumo/],["Psiquiatria",/psiqui/],
  ["Reumatologia",/reumato/],["Transplante",/transplante/],
];
/** As especialidades citadas no nome do caderno, ou "Pediatria geral". */
export function especialidades(p:Pick<Prova,"nome">):string[]{
  const nome=p.nome.toLowerCase();
  const achadas=ESPECIALIDADES.filter(([,r])=>r.test(nome)).map(([n])=>n);
  return achadas.length?achadas:["Pediatria geral"];
}
