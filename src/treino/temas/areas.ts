/**
 * Cores das 13 áreas do Ped (as mesmas da especialidade em ped-base-orto/src/especialidade/ped.ts),
 * pelas grafias que o acervo usa no campo "tema". O que não é uma das 13 usa a cor neutra.
 */
const CORES:Record<string,string> = {
  "Neonatologia":"#FFB3C7","Infectologia":"#B5E36B","Respiratório":"#6EC1FF","Crescimento e nutrição":"#FF9F7A",
  "Imunizações":"#FFD24D","Emergências":"#E5484D","Adolescência":"#B79CFF","Cardiologia":"#E0607E",
  "Gastroenterologia":"#FFA552","Neurologia":"#8E6CF0","Hemato-oncologia":"#B0435E","Endocrinologia":"#D99A4E",
  "Nefrologia":"#55C7E0"
};
export const COR_DEMAIS="#C9BFB5";
export const corDaArea=(nome:string)=>CORES[nome]??COR_DEMAIS;
export const ehUmaDas13=(nome:string)=>nome in CORES;

export const semAcento=(s:string)=>s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");

/**
 * Ponte só para o botão "Ler o resumo": assuntos do acervo que têm grafia diferente do
 * título do resumo. Some quando a classificação for unificada (.fila/pedido-classificacao-temas.md).
 */
const APELIDOS:Record<string,string> = {
  "Meningite":"Meningites","Mononucleose infecciosa":"Mononucleose","Parasitoses intestinais":"Parasitoses",
  "Infecções de pele e partes moles":"Infecções cutâneas","Laringite e obstrução de via aérea alta":"Crupe e obstrução alta",
  "Obesidade":"Obesidade e sobrepeso","Choque":"Choque e sepse","Diabetes melito e cetoacidose":"Diabetes e cetoacidose",
  "Diarreia aguda e desidratação":"Diarreia e desidratação","Vacinas":"Vacinação e imunobiológicos",
  "Infecção do trato urinário":"Infecção urinária","Uropatias e malformações":"Uropatias",
  "Epilepsia e crises convulsivas":"Convulsões e epilepsias","Puberdade normal":"Puberdade",
  "Distúrbios hidroeletrolíticos e ácido-básicos":"Distúrbios hidroeletrolíticos e acidobásicos"
};
export type ResumoCurto = {id:string; titulo:string};
/** Índice dos resumos pelo título, para achar o resumo de um assunto. */
export function indiceDeResumos(resumos:ResumoCurto[]) {
  const porTitulo=new Map(resumos.map(r=>[semAcento(r.titulo),r]));
  return (assunto:string)=>porTitulo.get(semAcento(APELIDOS[assunto]??assunto));
}
