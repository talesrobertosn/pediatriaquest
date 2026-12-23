/** Os textos das 16 áreas. Todo número entra por conta de numeros.ts; `certo` derruba a geração se uma afirmação deixar de valer. */
import type {Numeros,ids} from "./numeros.ts";
type Id=(typeof ids)[number];
type Texto={abertura:string;quemOferece:string;comoCobram:string;observacao:string};
const mil=(n:number)=>String(n).replace(/\B(?=(\d{3})+$)/g,".");
const Q=(n:number)=>mil(n)+(n===1?" questão":" questões"),P=(n:number)=>mil(n)+(n===1?" prova":" provas"),V=(n:number)=>mil(n)+(n===1?" vez":" vezes");
const juntar=(l:string[])=>l.length<2?l.join(""):l.slice(0,-1).join(", ")+" e "+l.at(-1);
const certo=(vale:boolean,frase:string)=>{if(!vale)throw new Error("A afirmação deixou de valer: "+frase)};
/** 2011 a 2015 e 2017 a 2026. */
export function anos(l:number[]){
  const g:number[][]=[];for(const a of [...l].sort((x,y)=>x-y)){const u=g.at(-1);if(u&&a===u.at(-1)!+1)u.push(a);else g.push([a])}
  return juntar(g.flatMap(x=>x.length>2?[x[0]+" a "+x.at(-1)]:x.map(String)));
}
const NOME:Record<string,string>={"HUSE":"HUSE, de Sergipe"};
const nomes=(l:{nome:string;a:number[]}[])=>{const x=l.filter(i=>i.a.length).map(i=>`${NOME[i.nome]??i.nome} (${anos(i.a)})`);return x.length<2?x.join(""):x.slice(0,-1).join("; ")+"; e "+x.at(-1)};
const so=(n:Numeros)=>nomes(n.instituicoes.map(i=>({nome:i.nome,a:i.anosExclusivas})));
const comuns=(n:Numeros)=>nomes(n.instituicoes.map(i=>({nome:i.nome,a:i.anosCompartilhadas})));
const prova=(n:Numeros,id:string)=>{const p=n.provas.find(x=>x.id===id);if(!p)throw new Error("Sem a prova "+id);return p};
const dela=(n:Numeros,inicio:string)=>{const l=n.provas.filter(p=>p.id.startsWith(inicio));certo(l.length>0,inicio);return {provas:l.length,questoes:l.reduce((s,p)=>s+p.questoes,0),daArea:l.reduce((s,p)=>s+p.daArea,0)}};

export const textos:Record<Id,(n:Numeros)=>Texto>={
  alergia:n=>{const N=n.numeros,S=n.separacao,imuno="Infecções recorrentes e imunodeficiências";
    certo(n.instituicoes.filter(i=>i.exclusivas).map(i=>i.nome).join()==="Enare","só o Enare tem prova exclusiva de alergia");
    certo(n.vezes(imuno,"exclusivas")>5*n.vezes(imuno,"compartilhadas"),"imunodeficiências concentradas nas exclusivas");
    return {
    abertura:`Para quem vai tentar o R4 de Alergia e Imunologia Pediátrica, há ${Q(N.questoes)} de ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}. Em ${N.exclusivas} delas, todas do Enare, a prova é só desta área. As outras ${N.compartilhadas} também selecionam para outras especialidades.`,
    quemOferece:`Prova só de Alergia e Imunologia: ${so(n)}. Prova dividida com outras áreas: ${comuns(n)}.`,
    comoCobram:`Asma, rinite, alergia alimentar, anafilaxia, esofagite eosinofílica e imunodeficiências somam ${Q(S.daArea)}. O que muda de uma prova para outra é a imunologia: infecções de repetição e imunodeficiências aparecem ${V(n.vezes(imuno,"exclusivas"))} nas provas do Enare e ${V(n.vezes(imuno,"compartilhadas"))} nas provas divididas com outras áreas. A asma está nas duas, com ${Q(n.vezes("Asma"))} ao todo.`,
    observacao:`As outras ${Q(N.questoes-S.daArea)} não são de alergia. São de pediatria geral e de outras áreas, e valem para a mesma prova. Separe um tempo para elas.`}},

  cardiologia:n=>{const N=n.numeros,S=n.separacao,u=dela(n,"ufcspa-");
    certo(S.foraEmExclusivas>10,"UFCSPA com perguntas fora da pediatria");certo(n.assuntosDaArea[0]!.assunto==="Cardiopatias congênitas","congênitas em primeiro");
    return {
    abertura:`O R4 de Cardiologia Pediátrica aparece em ${P(N.provas)} do acervo, com ${Q(N.questoes)} de ${N.anoInicial} a ${N.anoFinal}. Quase sempre é a mesma prova de quem concorre a outras áreas: isso acontece em ${N.compartilhadas} das ${N.provas}.`,
    quemOferece:`Quem tem prova de Cardiologia separada é ${so(n).replace("; e "," e ")}. A seleção para a área também passa pela prova comum destas instituições: ${comuns(n)}.`,
    comoCobram:`${Q(S.daArea)} tratam do coração. As cardiopatias congênitas vêm na frente, com ${mil(n.vezes("Cardiopatias congênitas"))}, seguidas de hipertensão arterial, com ${mil(n.vezes("Hipertensão arterial"))}, e arritmias, com ${mil(n.vezes("Arritmias"))}. Nas provas próprias da UFCSPA, que somam ${Q(u.questoes)}, o acervo tem também cardiologia do adulto, como doença coronariana.`,
    observacao:`Pediatria geral e outras áreas respondem por ${Q(S.pediatriaGeralEOutrasAreas)} desta página. A prova da SES-GO de 2026 ficou fora da conta, porque o edital trata Cardiologia Pediátrica como ano adicional.`}},

  emergencia:n=>{const N=n.numeros,S=n.separacao;
    return {
    abertura:`Emergência Pediátrica tem provas mais recentes no acervo: a primeira é de ${N.anoInicial} e a última, de ${N.anoFinal}. São ${Q(N.questoes)} em ${P(N.provas)}. A maior parte vem de provas que selecionam para várias áreas ao mesmo tempo.`,
    quemOferece:`A Fuvest (${anos(n.instituicoes.find(i=>i.nome==="Fuvest")!.anos)}) e o HCPA (${anos(n.instituicoes.find(i=>i.nome==="HCPA")!.anos)}) selecionam para Emergência com a prova comum de pediatria. UFCSPA (${anos(n.instituicoes.find(i=>i.nome==="UFCSPA")!.anos)}) e Enare (${anos(n.instituicoes.find(i=>i.nome==="Enare")!.anos)}) têm prova da própria área.`,
    comoCobram:`Das ${mil(N.questoes)} questões, ${mil(S.daArea)} estão classificadas como emergência. Trauma e prevenção de acidentes somam ${mil(n.vezes("Trauma e prevenção de acidentes"))}, choque e sepse ${mil(n.vezes("Choque e sepse"))}, distúrbios hidroeletrolíticos e acidobásicos ${mil(n.vezes("Distúrbios hidroeletrolíticos e acidobásicos"))} e reanimação cardiopulmonar ${mil(n.vezes("Reanimação cardiopulmonar"))}. Pneumonia, asma e convulsão também chegam ao pronto-socorro, mas entram na conta de outros assuntos.`,
    observacao:`As provas próprias da área guardam poucas questões aqui: ${mil(S.questoesEmExclusivas)} ao todo. Quando uma pergunta se repete em mais de uma prova, ela fica registrada uma vez só.`}},

  endocrinologia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.daAreaEmExclusivas/S.questoesEmExclusivas>4*S.daAreaEmCompartilhadas/S.questoesEmCompartilhadas,"endócrino concentrada nas exclusivas");
    certo(n.instituicoes.find(i=>i.nome==="SES-PE")!.anosExclusivas[0]===2018,"SES-PE própria desde 2018");
    return {
    abertura:`Endocrinologia Pediátrica é uma das áreas em que o acervo tem mais prova própria: ${N.exclusivas} das ${N.provas} selecionam só para ela. Ao todo são ${Q(N.questoes)}, de ${N.anoInicial} a ${N.anoFinal}. Vale começar por essas ${N.exclusivas} e deixar as compartilhadas para revisar pediatria geral.`,
    quemOferece:`Com prova própria: ${so(n)}. Com prova compartilhada: ${comuns(n)}. A SES-PE está nas duas listas porque, no acervo, a prova separada de Endocrinologia começa em ${n.instituicoes.find(i=>i.nome==="SES-PE")!.anosExclusivas[0]}.`,
    comoCobram:`O tipo de prova faz diferença. Nas próprias da área, ${mil(S.daAreaEmExclusivas)} de ${Q(S.questoesEmExclusivas)} são de endocrinologia ou crescimento. Nas compartilhadas, são ${mil(S.daAreaEmCompartilhadas)} de ${mil(S.questoesEmCompartilhadas)}. Diabetes e cetoacidose somam ${mil(n.vezes("Diabetes e cetoacidose"))} questões, tireoide ${mil(n.vezes("Tireoide"))}, baixa estatura ${mil(n.vezes("Crescimento e baixa estatura"))} e adrenais ${mil(n.vezes("Adrenais"))}.`,
    observacao:`As provas próprias trazem ainda ${Q(S.foraEmExclusivas)} fora da pediatria, boa parte sobre adultos. Pergunta repetida entre provas é contada uma vez, e isso muda um pouco a proporção. A SES-GO de 2026 não entrou na conta, porque o edital trata a área como ano adicional.`}},

  gastro:n=>{const N=n.numeros,S=n.separacao,go=prova(n,"ses-go-2025-pediatria-ou-gastroenterologia"),gh=prova(n,"ghc-2026-gastroenterologia-pediatrica");
    certo(go.daArea/go.questoes<.15&&gh.daArea/gh.questoes>.7,"contraste SES-GO e GHC");
    return {
    abertura:`A prova que leva à Gastroenterologia Pediátrica pode ser quase toda de gastro ou quase toda de pediatria geral. Esta página reúne ${P(N.provas)} dos dois tipos, com ${Q(N.questoes)} de ${N.anoInicial} a ${N.anoFinal}.`,
    quemOferece:`Aparecem no acervo com prova da área: ${so(n)}. A da SES-GO de 2025 tem as mesmas perguntas de outras seleções daquele ano. Nas demais, a prova é dividida com outras áreas: ${comuns(n)}.`,
    comoCobram:`Dois exemplos mostram a diferença. No GHC de ${gh.ano}, ${mil(gh.daArea)} das ${mil(gh.questoes)} questões do acervo são de gastroenterologia. Na SES-GO de ${go.ano}, são ${mil(go.daArea)} de ${mil(go.questoes)}. Somando tudo, a área tem ${Q(S.daArea)}, com hepatites e colestase (${mil(n.vezes("Hepatites e colestase"))}), diarreia aguda e desidratação (${mil(n.vezes("Diarreia e desidratação"))}) e alergia alimentar (${mil(n.vezes("Alergia alimentar"))}) à frente.`,
    observacao:`${Q(N.questoes-S.daArea)} desta página não são de gastroenterologia.`}},

  hemato:n=>{const N=n.numeros,S=n.separacao;
    certo(S.questoesEmExclusivas-S.daAreaEmExclusivas<=3,"Enare quase só de hematologia");
    return {
    abertura:`São ${Q(N.questoes)} de provas que selecionam para Hematologia e Hemoterapia Pediátrica, entre ${N.anoInicial} e ${N.anoFinal}. A pergunta típica de hematologista é minoria: ${mil(S.daArea)} estão em sangue e câncer infantil. O resto é a pediatria que todo candidato ao R4 precisa rever.`,
    quemOferece:`O Enare tem prova da área (${anos(n.instituicoes.find(i=>i.nome==="Enare")!.anos)}). As outras instituições usam uma prova comum a várias especialidades: ${comuns(n)}.`,
    comoCobram:`Das ${Q(S.questoesEmExclusivas)} guardadas do Enare, ${mil(S.daAreaEmExclusivas)} são da área, com destaque para púrpuras e distúrbios da hemostasia (${mil(n.vezes("Púrpuras e hemostasia","exclusivas"))}). Nas provas comuns o peso muda para o câncer infantil, com ${mil(n.vezes("Neoplasias pediátricas","compartilhadas"))} questões. Anemia ferropriva, falciforme e outras anemias somam ${mil(n.vezes("Anemia ferropriva")+n.vezes("Doença falciforme")+n.vezes("Anemias"))} no conjunto.`,
    observacao:`O site classifica hematologia e oncologia em um mesmo grupo, por isso as neoplasias entram na conta da área. O Enare também cobra pediatria geral: essa parte se repete nas provas de outras áreas e não foi contada de novo aqui.`}},

  infectologia:n=>{const N=n.numeros,S=n.separacao;
    return {
    abertura:`O acervo ainda tem pouca prova feita só para Infectologia Pediátrica. Das ${Q(N.questoes)} desta página, ${mil(S.questoesEmExclusivas)} vêm de prova própria. As demais estão em provas comuns, de ${N.anoInicial} a ${N.anoFinal}, que também selecionam para a área.`,
    quemOferece:`Selecionam com prova comum: ${comuns(n)}. A prova separada de Infectologia aparece em ${so(n).replace("; e "," e ")}.`,
    comoCobram:`Infecções somam ${Q(S.daArea)}, espalhadas por muitos assuntos: doenças exantemáticas têm ${mil(n.vezes("Doenças exantemáticas"))}, infecções de pele ${mil(n.vezes("Infecções cutâneas"))}, meningites ${mil(n.vezes("Meningites"))} e parasitoses ${mil(n.vezes("Parasitoses"))}. Nenhum deles domina. Vacinação é contada à parte e tem ${Q(n.vezes("Vacinação e imunobiológicos"))}, assim como pneumonia, com ${mil(n.vezes("Pneumonia"))}.`,
    observacao:`Como as provas próprias são curtas no acervo, o treino aqui é principalmente de pediatria geral. Perguntas iguais em duas provas são guardadas uma vez, e isso reduz o número do Enare e da UFCSPA.`}},

  adolescente:n=>{const N=n.numeros,S=n.separacao,en=n.instituicoes.find(i=>i.nome==="Enare")!;
    certo(S.daArea<10,"poucas questões de adolescência");
    return {
    abertura:`Se você procura questões de hebiatria, é bom saber antes: das ${Q(N.questoes)} reunidas aqui, só ${mil(S.daArea)} estão classificadas em adolescência. As ${P(N.provas)} selecionam para Medicina do Adolescente, mas o que elas cobram é pediatria geral.`,
    quemOferece:`${en.nome} (${anos(en.anos)}), com prova identificada para a área. Fuvest (${anos(n.instituicoes.find(i=>i.nome==="Fuvest")!.anos)}) e SES-DF (${anos(n.instituicoes.find(i=>i.nome==="SES-DF")!.anos)}), com prova comum a outras especialidades.`,
    comoCobram:`Nas duas provas do Enare, que têm ${Q(S.questoesEmExclusivas)} no acervo, ${mil(S.daAreaEmExclusivas)} são de adolescência. O restante passa por dermatologia, câncer infantil, cirurgia, oftalmologia e ortopedia. No conjunto da página, emergências lideram, com ${Q(n.vezesTema("Emergências"))}, seguidas de respiratório, com ${mil(n.vezesTema("Respiratório"))}.`,
    observacao:`Para estudar puberdade, saúde sexual, saúde mental e uso de substâncias, use também o treino por assunto, que busca questões em todas as provas do site. Esta página sozinha não cobre esses temas. No Enare, as mesmas perguntas aparecem também na prova de outras áreas.`}},

  intensiva:n=>{const N=n.numeros,S=n.separacao,u=dela(n,"ufcspa-");
    certo(u.questoes===S.questoesEmExclusivas,"só a UFCSPA é exclusiva");
    return {
    abertura:`Na Medicina Intensiva Pediátrica, a prova comum é a regra. ${N.compartilhadas} das ${N.provas} provas do acervo selecionam também para outras áreas, e delas saem ${mil(S.questoesEmCompartilhadas)} das ${Q(N.questoes)}. O período vai de ${N.anoInicial} a ${N.anoFinal}.`,
    quemOferece:`${comuns(n)}. Todas essas usam prova compartilhada, e a do GHC é de terapia intensiva pediátrica e neonatal. A UFCSPA (${anos(n.instituicoes.find(i=>i.nome==="UFCSPA")!.anos)}) tem prova só para a UTI pediátrica.`,
    comoCobram:`O site não tem uma categoria chamada terapia intensiva. Os assuntos mais próximos são choque e sepse, com ${Q(n.vezes("Choque e sepse"))}, distúrbios hidroeletrolíticos e acidobásicos, com ${mil(n.vezes("Distúrbios hidroeletrolíticos e acidobásicos"))}, reanimação cardiopulmonar, com ${mil(n.vezes("Reanimação cardiopulmonar"))}, e analgesia e sedação, com ${mil(n.vezes("Analgesia e sedação"))}. Juntos dão ${mil(S.daArea)}. Vacinação, sozinha, tem ${mil(n.vezes("Vacinação e imunobiológicos"))}.`,
    observacao:`Quem estuda só paciente grave deixa de ver a maior parte dessas provas. As questões de prova exclusiva são ${mil(S.questoesEmExclusivas)}, número pequeno para tirar conclusão sobre o estilo da banca.`}},

  nefrologia:n=>{const N=n.numeros,S=n.separacao,g=dela(n,"ufg-"),v=n.provas.filter(p=>["ufg-2020-nefrologia-pediatrica","ufg-2021-pre-requisito-pediatria-nefrologia"].includes(p.id));
    certo(v.length===2&&v.every(p=>p.daArea/p.questoes>.8),"UFG 2020 e 2021 quase só de nefrologia");certo(prova(n,"ufcspa-2026-pr-nefrologia-pediatrica").daArea<=1,"UFCSPA 2026 de adulto");
    return {
    abertura:`Rim é um assunto que cai em qualquer prova de pediatria, e na seleção para Nefrologia Pediátrica não é diferente. O acervo tem ${Q(N.questoes)} em ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}, sendo ${N.exclusivas} feitas só para a área.`,
    quemOferece:`A UFG (${anos(n.instituicoes.find(i=>i.nome==="UFG")!.anos)}), a UFCSPA (${anos(n.instituicoes.find(i=>i.nome==="UFCSPA")!.anos)}) e o Enare (${anos(n.instituicoes.find(i=>i.nome==="Enare")!.anos)}) têm prova própria de Nefrologia. Em outras instituições, a vaga é disputada na prova comum de pediatria: ${comuns(n)}.`,
    comoCobram:`Quem quer questão específica pode começar pela UFG: das ${mil(v[0]!.questoes+v[1]!.questoes)} questões guardadas de ${v[0]!.ano} e ${v[1]!.ano}, ${mil(v[0]!.daArea+v[1]!.daArea)} são de nefrologia. A prova tem também uma parte geral, igual à de outras áreas da UFG, que não foi contada de novo. No total da página são ${mil(S.daArea)}, com síndromes glomerulares (${mil(n.vezes("Síndromes glomerulares"))}), lesão renal (${mil(n.vezes("Lesão renal"))}) e infecção urinária (${mil(n.vezes("Infecção urinária"))}) à frente. Hipertensão arterial é contada em cardiologia e aparece ${V(n.vezes("Hipertensão arterial"))}.`,
    observacao:`A prova de 2026 da UFCSPA traz, no acervo, várias perguntas sobre adultos, que contamos como fora da pediatria. As outras ${Q(S.pediatriaGeralEOutrasAreas)} da página são de pediatria geral e de outras áreas.`}},

  neonatologia:n=>{const N=n.numeros,S=n.separacao,h=dela(n,"funesa-"),g=dela(n,"ufg-");
    certo(n.assuntos[0]!.assunto==="Vacinação e imunobiológicos","vacinação em primeiro");certo(h.daArea/h.questoes<.2&&g.daArea/g.questoes>.3,"contraste HUSE e UFG");
    return {
    abertura:`Neonatologia reúne ${Q(N.questoes)} de R4 em ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}. É muita prova, mas não é tudo recém-nascido: ${mil(S.daArea)} questões são de neonatologia, e as outras percorrem a pediatria inteira.`,
    quemOferece:`Provas que selecionam só para Neonatologia: ${so(n)}. Provas comuns a outras áreas: ${comuns(n)}.`,
    comoCobram:`Mesmo a prova exclusiva pode ser geral. No HUSE, ${mil(h.daArea)} de ${Q(h.questoes)} são sobre o recém-nascido. Na UFG, ${mil(g.daArea)} de ${mil(g.questoes)}. Dentro da área, reanimação neonatal soma ${mil(n.vezes("Reanimação neonatal"))}, distúrbios respiratórios ${mil(n.vezes("Distúrbios respiratórios do recém-nascido"))}, infecções congênitas ${mil(n.vezes("Infecções congênitas"))} e icterícia ${mil(n.vezes("Icterícia neonatal"))}. Já o assunto mais frequente da página inteira é vacinação, com ${mil(n.vezes("Vacinação e imunobiológicos"))}.`,
    observacao:`A prova do HUSE de 2019 está com gabarito preliminar. As provas do título em Neonatologia ficam em outra página e não entram nestes números.`}},

  neurologia:n=>{const N=n.numeros,S=n.separacao,pe=n.instituicoes.find(i=>i.nome==="SES-PE")!,gh=prova(n,"ghc-2026-neurologia-pediatrica");
    certo(pe.exclusivas===pe.provas&&pe.exclusivas>N.exclusivas/2,"SES-PE é mais da metade das exclusivas");
    return {
    abertura:`A SES-PE sustenta boa parte do treino para Neurologia Pediátrica: são ${P(pe.provas)} próprias da área, com ${Q(pe.questoes)}. Somadas às de outras instituições, a página chega a ${Q(N.questoes)} de ${P(N.provas)}, entre ${N.anoInicial} e ${N.anoFinal}.`,
    quemOferece:`Têm prova separada de Neurologia: ${so(n)}. Usam prova comum: ${comuns(n)}.`,
    comoCobram:`Nas provas próprias, ${mil(S.daAreaEmExclusivas)} de ${Q(S.questoesEmExclusivas)} guardadas no acervo são de neurologia infantil. Convulsões e epilepsias aparecem ${V(n.vezes("Convulsões e epilepsias","exclusivas"))} nesse grupo, doenças neuromusculares ${mil(n.vezes("Doenças neuromusculares","exclusivas"))} e cefaleia ${mil(n.vezes("Cefaleia","exclusivas"))}. Nas provas comuns, a neurologia cai para ${mil(S.daAreaEmCompartilhadas)} de ${mil(S.questoesEmCompartilhadas)}.`,
    observacao:`Genética e erros inatos, com ${mil(n.vezes("Genética e erros inatos"))} questões na página, são contados em outro grupo, embora interessem a quem vai para a área. Nas provas próprias, ${mil(S.foraEmExclusivas)} questões são de fora da pediatria, boa parte sobre adultos, como as de acidente vascular cerebral e demência.`}},

  nutrologia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.questoesEmExclusivas<10,"nutrologia com poucas exclusivas");
    return {
    abertura:`Nutrologia Pediátrica tem acervo pequeno: ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}, com ${Q(N.questoes)}. Apenas ${mil(S.questoesEmExclusivas)} vêm de prova própria da área.`,
    quemOferece:`HCPA (${anos(n.instituicoes.find(i=>i.nome==="HCPA")!.anos)}) e Fuvest (${anos(n.instituicoes.find(i=>i.nome==="Fuvest")!.anos)}) selecionam para a área pela prova comum de pediatria. O Enare (${anos(n.instituicoes.find(i=>i.nome==="Enare")!.anos)}) tem prova de Nutrologia.`,
    comoCobram:`Alimentação, aleitamento, vitaminas, obesidade, desnutrição e terapia nutricional somam ${Q(S.daArea)} na página, e ${mil(n.vezes("Aleitamento materno"))} delas são de aleitamento materno. É pouco para dizer o que a banca prefere. Nas ${mil(S.questoesEmExclusivas)} questões do Enare, a obesidade aparece em ${mil(n.vezes("Obesidade e sobrepeso","exclusivas"))}.`,
    observacao:`Use estas provas para treinar pediatria geral no formato do R4 e complete a nutrologia pelo treino por assunto. O número do Enare é baixo também porque a pergunta igual em outra prova não é contada de novo.`}},

  oncologia:n=>{const N=n.numeros,S=n.separacao,pe=n.instituicoes.find(i=>i.nome==="SES-PE")!,ex=n.vezes("Neoplasias pediátricas","exclusivas");
    certo(S.foraEmExclusivas>ex,"fora da pediatria supera neoplasias nas próprias");certo(ex>2*n.vezes("Neoplasias pediátricas","compartilhadas"),"neoplasias concentradas nas exclusivas");
    return {
    abertura:`Aqui estão ${P(N.provas)} que selecionam para Oncologia Pediátrica, chamada de Cancerologia Pediátrica em algumas provas mais antigas. São ${Q(N.questoes)}, de ${N.anoInicial} a ${N.anoFinal}, e ${N.exclusivas} dessas provas são só da área.`,
    quemOferece:`Só para Oncologia: ${so(n)}. Junto com outras áreas: ${comuns(n)}.`,
    comoCobram:`O câncer infantil aparece em ${Q(n.vezes("Neoplasias pediátricas"))}, e ${mil(ex)} delas estão nas provas próprias. Nesse grupo entram também cuidados paliativos, com ${mil(n.vezes("Cuidados paliativos","exclusivas"))}. Anemias, falciforme e distúrbios da hemostasia, que o site classifica junto com oncologia, somam ${mil(S.daArea-n.vezes("Neoplasias pediátricas"))} na página toda.`,
    observacao:`Nas provas próprias, ${mil(S.foraEmExclusivas)} de ${Q(S.questoesEmExclusivas)} são de fora da pediatria, mais do que as de câncer infantil. Muitas tratam de tumores de adultos, como os de pulmão e de colo do útero. Para ficar só com a criança, treine pelo assunto neoplasias pediátricas.`}},

  pneumo:n=>{const N=n.numeros,S=n.separacao,g=dela(n,"ufg-"),un=prova(n,"unirio-2017-pneumologia-pediatrica");
    certo(g.daArea/g.questoes>.75,"UFG quase só de pneumologia");
    return {
    abertura:`Asma e pneumonia respondem por ${Q(n.vezes("Asma")+n.vezes("Pneumonia"))} nas provas de R4 que selecionam para Pneumologia Pediátrica. O acervo da área tem ${Q(N.questoes)} de ${P(N.provas)}, publicadas entre ${N.anoInicial} e ${N.anoFinal}.`,
    quemOferece:`As provas próprias são de ${so(n)}. As compartilhadas com outras especialidades são de ${comuns(n)}.`,
    comoCobram:`Para treinar a parte específica, a UFG ajuda: das ${Q(g.questoes)} guardadas de suas provas de Pneumologia, ${mil(g.daArea)} são do aparelho respiratório. A parte geral dessas provas se repete em outras áreas da UFG e ficou fora desta conta. Na Unirio de ${un.ano}, são ${mil(un.daArea)} de ${mil(un.questoes)}. Além de asma (${mil(n.vezes("Asma"))}) e pneumonia (${mil(n.vezes("Pneumonia"))}), a página tem bronquiolite (${mil(n.vezes("Bronquiolite"))}), fibrose cística (${mil(n.vezes("Fibrose cística"))}) e rinite (${mil(n.vezes("Rinite"))}).`,
    observacao:`Problemas respiratórios do recém-nascido são contados em neonatologia e somam ${Q(n.vezes("Distúrbios respiratórios do recém-nascido"))}. Fora do respiratório, ficam ${Q(N.questoes-S.daArea)}, quase todas de pediatria geral e de outras áreas.`}},

  reumatologia:n=>{const N=n.numeros,S=n.separacao,hc=prova(n,"hcpa-2025-suplementar-pre-requisito");
    certo(hc.daArea===0&&S.questoesEmExclusivas<30,"reumato com poucas exclusivas");
    return {
    abertura:`Para Reumatologia Pediátrica, o acervo reúne ${P(N.provas)} e ${Q(N.questoes)}, de ${N.anoInicial} a ${N.anoFinal}. Reumatologia mesmo aparece em ${mil(S.daArea)}, já somada a febre reumática. O que você treina aqui, na prática, é a base de pediatria cobrada na seleção.`,
    quemOferece:`Em prova dividida com outras áreas: ${comuns(n)}. Em prova voltada só para Reumatologia: ${so(n)}.`,
    comoCobram:`As ${N.exclusivas} provas próprias têm ${Q(S.questoesEmExclusivas)} no acervo, ${mil(S.daAreaEmExclusivas)} delas de reumatologia pediátrica. Ser prova própria não garante pergunta da área: nas ${mil(hc.questoes)} questões do HCPA de ${hc.ano}, nenhuma é de reumatologia. Nas provas comuns, há ${mil(S.daAreaEmCompartilhadas)} em ${mil(S.questoesEmCompartilhadas)}.`,
    observacao:`Na UFCSPA de 2026 há perguntas sobre doenças do adulto, como gota e artrite reumatoide, contadas como fora da pediatria.`}},
};
