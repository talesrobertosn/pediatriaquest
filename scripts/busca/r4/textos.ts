/** Os textos das 16 áreas. Só o total geral de questões aparece no site: aqui entram quantidade de provas e anos, por conta de numeros.ts; `certo` derruba a geração se uma afirmação deixar de valer. */
import type {Numeros,ids} from "./numeros.ts";
type Id=(typeof ids)[number];
type Texto={abertura:string;quemOferece:string;comoCobram:string;observacao:string};
const mil=(n:number)=>String(n).replace(/\B(?=(\d{3})+$)/g,".");
const P=(n:number)=>mil(n)+(n===1?" prova":" provas");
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
const de=(n:Numeros,nome:string)=>{const i=n.instituicoes.find(x=>x.nome===nome);if(!i)throw new Error("Sem a instituição "+nome);return i};
const dos=(n:Numeros,nome:string)=>anos(de(n,nome).anos);
const minoria=(n:Numeros)=>certo(n.separacao.daArea<n.numeros.questoes/2,"a área é menos da metade");
const ordem=(n:Numeros,...l:string[])=>l.slice(1).forEach((s,i)=>certo(n.vezes(l[i]!)>n.vezes(s),l[i]+" cai mais que "+s));

export const textos:Record<Id,(n:Numeros)=>Texto>={
  alergia:n=>{const N=n.numeros,imuno="Infecções recorrentes e imunodeficiências";
    certo(n.instituicoes.filter(i=>i.exclusivas).map(i=>i.nome).join()==="Enare","só o Enare tem prova exclusiva de alergia");
    certo(n.vezes(imuno,"exclusivas")>5*n.vezes(imuno,"compartilhadas"),"imunodeficiências concentradas nas exclusivas");
    certo(n.vezes("Asma","exclusivas")>0&&n.vezes("Asma","compartilhadas")>0,"asma nos dois tipos de prova");minoria(n);
    return {
    abertura:`Quem vai tentar o R4 de Alergia e Imunologia Pediátrica encontra aqui ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}. Em ${N.exclusivas} delas, todas do Enare, a prova é só desta área. As outras ${N.compartilhadas} também selecionam para outras especialidades.`,
    quemOferece:`Prova só de Alergia e Imunologia: ${so(n)}. Prova dividida com outras áreas: ${comuns(n)}.`,
    comoCobram:`O que muda de uma prova para outra é a imunologia: infecções de repetição e imunodeficiências se concentram nas provas do Enare e quase não aparecem nas provas divididas com outras áreas. A asma está nos dois tipos.`,
    observacao:`A maior parte das questões não é de alergia. É de pediatria geral e de outras áreas, e vale para a mesma prova. Separe um tempo para ela.`}},

  cardiologia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.foraEmExclusivas>10,"UFCSPA com perguntas fora da pediatria");ordem(n,"Cardiopatias congênitas","Hipertensão arterial","Arritmias");certo(n.assuntosDaArea[0]!.assunto==="Cardiopatias congênitas","congênitas em primeiro");minoria(n);
    certo(N.compartilhadas/N.provas>.7,"cardiologia quase sempre em prova comum");
    return {
    abertura:`O R4 de Cardiologia Pediátrica aparece em ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}. Quase sempre é a mesma prova de quem concorre a outras áreas: isso acontece em ${N.compartilhadas} das ${N.provas}.`,
    quemOferece:`Quem tem prova de Cardiologia separada é ${so(n).replace("; e "," e ")}. A seleção para a área também passa pela prova comum destas instituições: ${comuns(n)}.`,
    comoCobram:`Entre as questões do coração, as cardiopatias congênitas vêm na frente. Hipertensão arterial cai mais do que arritmias. As provas próprias da UFCSPA trazem também cardiologia do adulto, como doença coronariana.`,
    observacao:`Pediatria geral e outras áreas ocupam a maior parte dessas provas. A da SES-GO de 2026 não está nesta lista, porque o edital trata Cardiologia Pediátrica como ano adicional.`}},

  emergencia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.questoesEmCompartilhadas>S.questoesEmExclusivas,"emergência vem mais de prova comum");minoria(n);
    certo(n.assuntosDaArea.slice(0,5).map(a=>a.assunto).sort().join()===["Analgesia e sedação","Choque e sepse","Distúrbios hidroeletrolíticos e acidobásicos","Reanimação cardiopulmonar","Trauma e prevenção de acidentes"].join(),"os cinco assuntos de emergência");
    return {
    abertura:`As provas para Emergência Pediátrica são mais recentes: a primeira daqui é de ${N.anoInicial} e a última, de ${N.anoFinal}. São ${P(N.provas)}, e a maior parte das questões vem de provas que selecionam para várias áreas ao mesmo tempo.`,
    quemOferece:`A Fuvest (${dos(n,"Fuvest")}) e o HCPA (${dos(n,"HCPA")}) selecionam para Emergência com a prova comum de pediatria. UFCSPA (${dos(n,"UFCSPA")}) e Enare (${dos(n,"Enare")}) têm prova da própria área.`,
    comoCobram:`Os assuntos de emergência que mais caem são trauma e prevenção de acidentes, choque e sepse, distúrbios hidroeletrolíticos e acidobásicos, analgesia e sedação e reanimação cardiopulmonar. Pneumonia, asma e convulsão também chegam ao pronto-socorro, mas você as encontra em Respiratório e em Neurologia.`,
    observacao:`Estude também a pediatria geral: ela ocupa a maior parte dessas provas, porque a seleção costuma ser a mesma de outras especialidades.`}},

  endocrinologia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.daAreaEmExclusivas/S.questoesEmExclusivas>4*S.daAreaEmCompartilhadas/S.questoesEmCompartilhadas,"endócrino concentrada nas exclusivas");
    certo(de(n,"SES-PE").anosExclusivas[0]===2018,"SES-PE própria desde 2018");certo(S.foraEmExclusivas>0,"perguntas de adulto");
    certo(["Diabetes e cetoacidose","Tireoide","Crescimento e baixa estatura","Adrenais"].every(s=>n.assuntosDaArea.slice(0,6).some(a=>a.assunto===s)),"assuntos de endócrino");
    return {
    abertura:`Endocrinologia Pediátrica é uma das áreas com mais prova própria: ${N.exclusivas} das ${N.provas} daqui selecionam só para ela. Elas vão de ${N.anoInicial} a ${N.anoFinal}. Vale começar pelas próprias e deixar as compartilhadas para revisar pediatria geral.`,
    quemOferece:`Com prova própria: ${so(n)}. Com prova compartilhada: ${comuns(n)}. A SES-PE está nas duas listas porque, entre as provas que temos, a separada de Endocrinologia começa em 2018.`,
    comoCobram:`O tipo de prova faz diferença: nas próprias da área, a proporção de endocrinologia e crescimento é mais de quatro vezes a das compartilhadas. Diabetes e cetoacidose, tireoide, baixa estatura e adrenais estão entre os assuntos mais cobrados.`,
    observacao:`As provas próprias trazem ainda perguntas fora da pediatria, boa parte sobre adultos. A da SES-GO de 2026 não está nesta lista, porque o edital trata a área como ano adicional.`}},

  gastro:n=>{const N=n.numeros,go=prova(n,"ses-go-2025-pediatria-ou-gastroenterologia"),gh=prova(n,"ghc-2026-gastroenterologia-pediatrica");
    certo(go.daArea/go.questoes<.15&&gh.daArea/gh.questoes>.7,"contraste SES-GO e GHC");minoria(n);
    certo(n.assuntosDaArea.slice(0,3).map(a=>a.assunto).sort().join()===["Alergia alimentar","Diarreia e desidratação","Hepatites e colestase"].join(),"os três assuntos de gastro");
    return {
    abertura:`A prova que leva à Gastroenterologia Pediátrica pode ser quase toda de gastro ou quase toda de pediatria geral. Esta página reúne ${P(N.provas)} dos dois tipos, de ${N.anoInicial} a ${N.anoFinal}.`,
    quemOferece:`Têm prova da área: ${so(n)}. A da SES-GO de 2025 tem as mesmas perguntas de outras seleções daquele ano. Nas demais, a prova é dividida com outras áreas: ${comuns(n)}.`,
    comoCobram:`Dois exemplos mostram a diferença. No GHC de ${gh.ano}, a grande maioria das questões é de gastroenterologia. Na SES-GO de ${go.ano}, só uma pequena parte é. Entre os assuntos da área, os que mais caem são hepatites e colestase, diarreia aguda e desidratação e alergia alimentar.`,
    observacao:`No conjunto destas provas, a maior parte das questões não é de gastroenterologia. A pediatria geral precisa entrar no seu estudo.`}},

  hemato:n=>{const N=n.numeros,S=n.separacao;
    certo(S.questoesEmExclusivas-S.daAreaEmExclusivas<=3,"Enare quase só de hematologia");minoria(n);
    certo(n.assuntosDaArea.every(a=>n.vezes(a.assunto,"exclusivas")<=n.vezes("Púrpuras e hemostasia","exclusivas")),"púrpuras na frente no Enare");
    certo(n.assuntosDaArea.every(a=>n.vezes(a.assunto,"compartilhadas")<=n.vezes("Neoplasias pediátricas","compartilhadas")),"neoplasias na frente nas comuns");
    return {
    abertura:`São ${P(N.provas)} que selecionam para Hematologia e Hemoterapia Pediátrica, entre ${N.anoInicial} e ${N.anoFinal}. A pergunta típica de hematologista é minoria: a maior parte é a pediatria que todo candidato ao R4 precisa rever.`,
    quemOferece:`O Enare tem prova da área (${dos(n,"Enare")}). As outras instituições usam uma prova comum a várias especialidades: ${comuns(n)}.`,
    comoCobram:`Na parte específica do Enare, púrpuras e distúrbios da hemostasia vêm na frente. Nas provas comuns, o assunto da área que mais cai é o câncer infantil. Anemia ferropriva, doença falciforme e outras anemias completam o estudo.`,
    observacao:`No site, hematologia e oncologia ficam juntas, por isso as neoplasias aparecem aqui. O Enare também cobra pediatria geral, em perguntas que se repetem nas provas de outras áreas.`}},

  infectologia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.questoesEmExclusivas<.2*N.questoes,"pouca prova própria de infectologia");minoria(n);
    certo(["Doenças exantemáticas","Infecções cutâneas","Meningites","Parasitoses"].every(s=>n.assuntosDaArea.slice(0,8).some(a=>a.assunto===s)),"assuntos de infectologia");
    certo(n.assuntosDaArea[0]!.questoes<.25*S.daArea,"nenhum assunto domina");
    return {
    abertura:`Ainda temos pouca prova feita só para Infectologia Pediátrica. Quase tudo nesta página vem de provas comuns, que também selecionam para a área. São ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}.`,
    quemOferece:`Selecionam com prova comum: ${comuns(n)}. A prova separada de Infectologia aparece em ${so(n).replace("; e "," e ")}.`,
    comoCobram:`As infecções se espalham por muitos assuntos: doenças exantemáticas, infecções de pele, meningites e parasitoses estão entre os mais cobrados, e nenhum domina. Vacinação e pneumonia também caem, mas ficam em outros grupos do site.`,
    observacao:`Como as provas próprias que temos são curtas, o treino aqui é principalmente de pediatria geral.`}},

  adolescente:n=>{const N=n.numeros,S=n.separacao;
    certo(S.daArea<.05*N.questoes,"poucas questões de adolescência");
    certo(n.grandesTemas[0]!.assunto==="Emergências"&&n.grandesTemas[1]!.assunto==="Respiratório","emergências e respiratório na frente");
    return {
    abertura:`Se você procura questões de hebiatria, é bom saber antes: quase nenhuma das que estão aqui é de adolescência. As ${P(N.provas)} selecionam para Medicina do Adolescente, mas o que elas cobram é pediatria geral.`,
    quemOferece:`Enare (${dos(n,"Enare")}), com prova identificada para a área. Fuvest (${dos(n,"Fuvest")}) e SES-DF (${dos(n,"SES-DF")}), com prova comum a outras especialidades.`,
    comoCobram:`Nem a prova do Enare foge disso: ela passa por dermatologia, câncer infantil, cirurgia, oftalmologia e ortopedia. No conjunto da página, emergências lideram, seguidas de respiratório.`,
    observacao:`Para estudar puberdade, saúde sexual, saúde mental e uso de substâncias, use também o treino por assunto, que busca questões em todas as provas do site. Esta página sozinha não cobre esses temas.`}},

  intensiva:n=>{const N=n.numeros,S=n.separacao,u=dela(n,"ufcspa-");
    certo(u.questoes===S.questoesEmExclusivas,"só a UFCSPA é exclusiva");minoria(n);ordem(n,"Vacinação e imunobiológicos","Choque e sepse");
    return {
    abertura:`Na Medicina Intensiva Pediátrica, a prova comum é a regra: ${N.compartilhadas} das ${N.provas} provas daqui selecionam também para outras áreas. O período vai de ${N.anoInicial} a ${N.anoFinal}.`,
    quemOferece:`${comuns(n)}. Todas essas usam prova compartilhada, e a do GHC é de terapia intensiva pediátrica e neonatal. A UFCSPA (${dos(n,"UFCSPA")}) tem prova só para a UTI pediátrica.`,
    comoCobram:`No treino por assunto, procure o que mais se aproxima da UTI: choque e sepse, distúrbios hidroeletrolíticos e acidobásicos, reanimação cardiopulmonar e analgesia e sedação. Nestas provas, vacinação cai mais do que choque e sepse.`,
    observacao:`Quem estuda só paciente grave deixa de ver a maior parte dessas provas. As da UFCSPA que temos são poucas para tirar conclusão sobre o estilo da banca.`}},

  nefrologia:n=>{const N=n.numeros,v=n.provas.filter(p=>["ufg-2020-nefrologia-pediatrica","ufg-2021-pre-requisito-pediatria-nefrologia"].includes(p.id));
    certo(v.length===2&&v.every(p=>p.daArea/p.questoes>.8),"UFG 2020 e 2021 quase só de nefrologia");certo(prova(n,"ufcspa-2026-pr-nefrologia-pediatrica").daArea<=1,"UFCSPA 2026 de adulto");minoria(n);
    certo(n.assuntosDaArea.slice(0,3).map(a=>a.assunto).sort().join()===["Infecção urinária","Lesão renal","Síndromes glomerulares"].join(),"os três assuntos de nefrologia");
    return {
    abertura:`Rim é um assunto que cai em qualquer prova de pediatria, e na seleção para Nefrologia Pediátrica não é diferente. São ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}, sendo ${N.exclusivas} feitas só para a área.`,
    quemOferece:`A UFG (${dos(n,"UFG")}), a UFCSPA (${dos(n,"UFCSPA")}) e o Enare (${dos(n,"Enare")}) têm prova própria de Nefrologia. Em outras instituições, a vaga é disputada na prova comum de pediatria: ${comuns(n)}.`,
    comoCobram:`Quem quer questão específica pode começar pela UFG de 2020 e 2021, em que a parte própria é quase toda de nefrologia. A prova tem também uma parte geral, igual à de outras áreas da UFG. No total da página, síndromes glomerulares, lesão renal e infecção urinária são os assuntos da área que mais caem. Hipertensão arterial fica em Cardiologia no site.`,
    observacao:`A prova de 2026 da UFCSPA traz várias perguntas sobre adultos. A maior parte da página é de pediatria geral e de outras áreas.`}},

  neonatologia:n=>{const N=n.numeros,h=dela(n,"funesa-"),g=dela(n,"ufg-");
    certo(n.assuntos[0]!.assunto==="Vacinação e imunobiológicos","vacinação em primeiro");certo(h.daArea/h.questoes<.2&&g.daArea/g.questoes>.3,"contraste HUSE e UFG");minoria(n);
    certo(["Reanimação neonatal","Distúrbios respiratórios do recém-nascido","Infecções congênitas","Icterícia neonatal"].every(s=>n.assuntosDaArea.slice(0,6).some(a=>a.assunto===s)),"assuntos de neonatologia");
    return {
    abertura:`Neonatologia reúne ${P(N.provas)} de R4, de ${N.anoInicial} a ${N.anoFinal}. É muita prova, mas não é tudo recém-nascido: a maior parte das questões percorre a pediatria inteira.`,
    quemOferece:`Provas que selecionam só para Neonatologia: ${so(n)}. Provas comuns a outras áreas: ${comuns(n)}.`,
    comoCobram:`Mesmo a prova exclusiva pode ser geral: a do HUSE tem uma parte pequena sobre o recém-nascido, e a da UFG tem bem mais. Dentro da área, reanimação neonatal, distúrbios respiratórios, infecções congênitas e icterícia estão entre os assuntos mais cobrados. Já o que mais cai na página inteira é vacinação.`,
    observacao:`A prova do HUSE de 2019 está com gabarito preliminar. As provas do título em Neonatologia ficam em outra página.`}},

  neurologia:n=>{const N=n.numeros,S=n.separacao,pe=de(n,"SES-PE"),x="Convulsões e epilepsias";
    certo(pe.exclusivas===pe.provas&&pe.exclusivas>N.exclusivas/2,"SES-PE é mais da metade das exclusivas");
    certo(S.daAreaEmExclusivas/S.questoesEmExclusivas>2*S.daAreaEmCompartilhadas/S.questoesEmCompartilhadas,"neurologia concentrada nas exclusivas");
    certo(n.assuntosDaArea.every(a=>n.vezes(a.assunto,"exclusivas")<=n.vezes(x,"exclusivas")),"epilepsias na frente");certo(S.foraEmExclusivas>10,"perguntas de adulto");
    return {
    abertura:`A SES-PE sustenta boa parte do treino para Neurologia Pediátrica: são ${P(pe.provas)} próprias da área. Com as de outras instituições, a página chega a ${P(N.provas)}, entre ${N.anoInicial} e ${N.anoFinal}.`,
    quemOferece:`Têm prova separada de Neurologia: ${so(n)}. Usam prova comum: ${comuns(n)}.`,
    comoCobram:`Nas provas próprias, convulsões e epilepsias são o assunto da área que mais cai. Doenças neuromusculares e cefaleia também aparecem. Nas provas comuns, a proporção de neurologia é menos da metade.`,
    observacao:`Genética e erros inatos ficam em outro grupo do site, embora interessem a quem vai para a área. As provas próprias trazem ainda perguntas sobre adultos, como as de acidente vascular cerebral e demência.`}},

  nutrologia:n=>{const N=n.numeros,S=n.separacao;
    certo(S.questoesEmExclusivas<10,"nutrologia com poucas exclusivas");certo(n.assuntosDaArea[0]!.assunto==="Aleitamento materno","aleitamento na frente");minoria(n);
    return {
    abertura:`Para Nutrologia Pediátrica temos poucas provas: ${mil(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}. Quase todas as questões vêm da prova comum de pediatria, e não de uma prova só da área.`,
    quemOferece:`HCPA (${dos(n,"HCPA")}) e Fuvest (${dos(n,"Fuvest")}) selecionam para a área pela prova comum de pediatria. O Enare (${dos(n,"Enare")}) tem prova de Nutrologia.`,
    comoCobram:`Entre os assuntos de nutrição, o aleitamento materno é o que mais aparece. Alimentação, vitaminas, obesidade, desnutrição e terapia nutricional completam a área. Ainda é pouco para dizer o que a banca prefere.`,
    observacao:`Use estas provas para treinar pediatria geral no formato do R4 e complete a nutrologia pelo treino por assunto.`}},

  oncologia:n=>{const N=n.numeros,S=n.separacao,ex=n.vezes("Neoplasias pediátricas","exclusivas");
    certo(S.foraEmExclusivas>ex,"fora da pediatria supera neoplasias nas próprias");certo(ex/S.questoesEmExclusivas>4*n.vezes("Neoplasias pediátricas","compartilhadas")/S.questoesEmCompartilhadas,"neoplasias concentradas nas exclusivas");certo(n.vezes("Cuidados paliativos","exclusivas")>0,"paliativos nas próprias");
    return {
    abertura:`Aqui estão ${P(N.provas)} que selecionam para Oncologia Pediátrica, chamada de Cancerologia Pediátrica em algumas provas mais antigas. Vão de ${N.anoInicial} a ${N.anoFinal}, e ${N.exclusivas} delas são só da área.`,
    quemOferece:`Só para Oncologia: ${so(n)}. Junto com outras áreas: ${comuns(n)}.`,
    comoCobram:`O câncer infantil se concentra nas provas próprias, que trazem também cuidados paliativos. Anemias, doença falciforme e distúrbios da hemostasia ficam no mesmo grupo do site e valem a revisão.`,
    observacao:`Nas provas próprias, as perguntas fora da pediatria são mais numerosas do que as de câncer infantil. Muitas tratam de tumores de adultos, como os de pulmão e de colo do útero. Para ficar só com a criança, treine pelo assunto neoplasias pediátricas.`}},

  pneumo:n=>{const N=n.numeros,g=dela(n,"ufg-");
    certo(g.daArea/g.questoes>.75,"UFG quase só de pneumologia");minoria(n);
    certo(n.assuntosDaArea.slice(0,2).map(a=>a.assunto).sort().join()==="Asma,Pneumonia","asma e pneumonia na frente");
    certo(["Bronquiolite","Fibrose cística","Rinite"].every(s=>n.vezes(s)>0),"assuntos de pneumologia");
    return {
    abertura:`Asma e pneumonia são os assuntos respiratórios que mais caem nas provas de R4 que selecionam para Pneumologia Pediátrica. Aqui estão ${P(N.provas)}, publicadas entre ${N.anoInicial} e ${N.anoFinal}.`,
    quemOferece:`As provas próprias são de ${so(n)}. As compartilhadas com outras especialidades são de ${comuns(n)}.`,
    comoCobram:`Para treinar a parte específica, a UFG ajuda: a parte própria das suas provas de Pneumologia é quase toda do aparelho respiratório. A parte geral se repete em outras áreas da UFG. Além de asma e pneumonia, a página tem bronquiolite, fibrose cística e rinite.`,
    observacao:`Problemas respiratórios do recém-nascido ficam em Neonatologia no site. No conjunto, a maior parte das questões não é do aparelho respiratório, e sim de pediatria geral e de outras áreas.`}},

  reumatologia:n=>{const N=n.numeros,S=n.separacao,hc=prova(n,"hcpa-2025-suplementar-pre-requisito");
    certo(hc.daArea===0&&S.questoesEmExclusivas<30,"reumato com poucas exclusivas");certo(S.daArea<.1*N.questoes,"pouca reumatologia no conjunto");certo(n.vezes("Febre reumática")>0,"febre reumática aparece");
    return {
    abertura:`Para Reumatologia Pediátrica, reunimos ${P(N.provas)}, de ${N.anoInicial} a ${N.anoFinal}. Reumatologia mesmo é uma parte pequena, ainda que se some a febre reumática. O que você treina aqui, na prática, é a base de pediatria cobrada na seleção.`,
    quemOferece:`Em prova dividida com outras áreas: ${comuns(n)}. Em prova voltada só para Reumatologia: ${so(n)}.`,
    comoCobram:`Ser prova própria não garante pergunta da área: na do HCPA de ${hc.ano}, nenhuma das que temos é de reumatologia. Febre reumática aparece pouco, mas entra no estudo.`,
    observacao:`Na UFCSPA de 2026 há perguntas sobre doenças do adulto, como gota e artrite reumatoide.`}},
};
