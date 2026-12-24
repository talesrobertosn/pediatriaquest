/**
 * Cores das 14 áreas do Ped (as 13 da especialidade mais "Ética e proteção da criança", criada em 21/12/2026)
 * Cores das 13 áreas originais (as mesmas da especialidade em ped-base-orto/src/especialidade/ped.ts),
 * pelas grafias que o acervo usa no campo "tema". O que não é uma das 13 usa a cor neutra.
 */
const CORES:Record<string,string> = {
  "Neonatologia":"#FFB3C7","Infectologia":"#B5E36B","Respiratório":"#6EC1FF","Crescimento e nutrição":"#FF9F7A",
  "Imunizações":"#FFD24D","Emergências":"#E5484D","Adolescência":"#B79CFF","Cardiologia":"#E0607E",
  "Gastroenterologia":"#FFA552","Neurologia":"#8E6CF0","Hemato-oncologia":"#B0435E","Endocrinologia":"#D99A4E",
  "Nefrologia":"#55C7E0","Ética e proteção da criança":"#7FA6C9"
};
// Ordem dos brinquedos na folha areas.webp. A caixa ocupa a 14ª casa.
const emblemas=Object.keys(CORES);
export const emblemaDaArea=(nome:string)=>emblemas.includes(nome)?emblemas.indexOf(nome):13;
export const COR_DEMAIS="#C9BFB5";
export const corDaArea=(nome:string)=>CORES[nome]??COR_DEMAIS;
export const ehUmaDas13=(nome:string)=>nome in CORES;

export const semAcento=(s:string)=>s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");

/**
 * Ponte só para o botão "Ler o resumo": assuntos do acervo cujo resumo tem outro título.
 * Depois da limpeza de scripts/temas/ajustes-temas.json os assuntos usam o título do resumo;
 * sobram os dois assuntos que se separaram de Anemias e continuam cobertos pelo mesmo resumo.
 */
const APELIDOS:Record<string,string> = {
  "Anemia ferropriva":"Anemias","Doença falciforme":"Anemias",
  "Alimentação complementar":"Alimentação da criança","Escolhas alimentares e nutrientes":"Alimentação da criança"
};
export type ResumoCurto = {id:string; titulo:string};
/** Índice dos resumos pelo título, para achar o resumo de um assunto. */
export function indiceDeResumos(resumos:ResumoCurto[]) {
  const porTitulo=new Map(resumos.map(r=>[semAcento(r.titulo),r]));
  return (assunto:string)=>porTitulo.get(semAcento(assunto))??porTitulo.get(semAcento(APELIDOS[assunto]??""));
}
