import { citar, f } from "./livros.js";
import { FONTES_ARTIGOS } from "./escoresArtigos.js";
import type { Livro } from "./livros.js";

type Referencia = { texto:string; url?:string };
type Ficha = { fontes:Referencia[]; pendencia:string };
const artigo=(texto:string,id:string):Referencia=>({texto,url:"https://pubmed.ncbi.nlm.nih.gov/"+id+"/"});
const tratado=(local:string):Referencia=>({texto:"SBP. Tratado de Pediatria, 6ª ed., vol. 1, "+local});
const nelson=(local:string):Referencia=>({texto:"Nelson Textbook of Pediatrics, 22ª ed., "+local});
const livro=(l:Livro,local:string,...paginas:number[]):Referencia[]=>paginas.map(p=>({texto:citar(f(l,local,p))}));
const SRI="cap. 4, Sequência rápida de intubação",SEDACAO="seção 31, cap. 10, Sedação e analgesia",ASMA="seção 31, cap. 5, Asma aguda grave";
const APENDICE="Apêndice, Medicamentos habitualmente usados no pronto-socorro";
const AMPOLAS="seção 31, cap. 13, Trauma cranioencefálico, tabela 1";
const pecarn:Ficha={
  fontes:[
    tratado("seção 3, cap. 11, Traumatismo cranioencefálico, p. 249 da edição digital."),
    artigo("Kuppermann et al. Estudo PECARN sobre trauma craniano. Lancet, 2009.","19758692")
  ],
  pendencia:"Tradução dos critérios e descrição do mecanismo de trauma por idade."
};
const crescimento:Ficha={
  fontes:[
    tratado("seção 2, cap. 2.1, Vigilância do crescimento, p. 134 da edição digital."),
    {texto:"OMS. Padrões de crescimento infantil, 2006.",url:"https://www.who.int/tools/child-growth-standards/standards"},
    {texto:"OMS. Referência de crescimento para escolares e adolescentes, 2007.",url:"https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators"}
  ],
  pendencia:"Faixas de entrada, conversão de idade, arredondamento e classificação do escore Z."
};

export const fichas:Record<string,Ficha>={
  apgar:{
    fontes:[nelson("cap. 115, p. 1004, quadro 115.2."),artigo("ACOG. The Apgar Score. Parecer 644, 2015.","26393460")],
    pendencia:"Tradução dos itens e interpretação da pontuação."
  },
  "silverman-andersen":{
    fontes:[tratado("seção 10, cap. 9, Distúrbios respiratórios do recém-nascido, figura 3, p. 902 da edição digital.")],
    pendencia:"Descritores dos itens e faixas de interpretação."
  },
  westley:{
    fontes:[artigo("Westley, Cotton e Brooks. Estudo original do escore de crupe. Am J Dis Child, 1978.","347921")],
    pendencia:"Faixas de gravidade usadas na calculadora."
  },
  "pecarn-menor-2":pecarn,
  "pecarn-2-ou-mais":pecarn,
  "hidratacao-manutencao":{
    fontes:[{texto:"Pronto-Socorro do Instituto da Criança e do Adolescente do HCFMUSP, 4ª ed., cap. 77, Fluidoterapia de manutenção, p. 1470 da edição digital."}],
    pendencia:"Limites de idade e peso e teto diário aplicado pelo motor."
  },
  "taxa-infusao-glicose":{
    fontes:[{texto:"The Harriet Lane Handbook, 24ª ed., cap. 18, Neonatology, seção IV.B.1, p. 536. A fórmula impressa usa o fator arredondado 0,167."}],
    pendencia:"Limites de concentração e vazão aceitos pela calculadora."
  },
  "superficie-corporal":{
    fontes:[nelson("cap. 770, p. 4472.e19, fórmula de Mosteller."),artigo("Mosteller. Cálculo simplificado da superfície corporal. N Engl J Med, 1987.","3657876")],
    pendencia:"Limites de entrada e arredondamento do resultado."
  },
  imc:{
    fontes:[tratado("seção 2, cap. 2.1, Vigilância do crescimento, p. 133 da edição digital.")],
    pendencia:"Limites de entrada e orientações exibidas junto ao resultado."
  },
  "peso-para-idade":crescimento,
  "estatura-para-idade":crescimento,
  "imc-para-idade":crescimento,
  pressao:{
    fontes:[
      nelson("cap. 494, Systemic Hypertension, p. 2911, tabela 494.1 de triagem. Para a classificação, consulte a diretriz da AAP."),
      {texto:"Flynn et al. Diretriz da AAP sobre pressão arterial, tabela 3. Pediatrics, 2017.",url:"https://doi.org/10.1542/peds.2017-1904"},
      {texto:"CDC. Curvas de crescimento de 2000, dados LMS de estatura.",url:"https://www.cdc.gov/growthcharts/cdc-data-files.htm"}
    ],
    pendencia:"Aproximação dos percentis, interpolação da estatura e interpretação de uma medida isolada."
  },
  phoenix:{
    fontes:[nelson("cap. 85, Shock, p. 600."),artigo("Schlapbach et al. Consenso internacional sobre sepse e choque séptico em pediatria. JAMA, 2024.","38245889")],
    pendencia:"Unidades, faixas de idade e tratamento de dados ausentes."
  },
  "tubo-traqueal":{
    fontes:[
      ...livro("sbp1","seção 3, cap. 2, Parada cardiorrespiratória na criança, tabela 3",169),
      ...livro("sbp1","seção 10, cap. 3, Assistência ao nascimento na sala de parto",829,830),
      ...livro("usp",SRI,116,118),
      ...livro("usp","cap. 13, Atendimento inicial da criança politraumatizada, tabela 2",245,246),
      ...livro("sbp2","seção 31, cap. 2, Suporte básico e avançado de vida",1089),
      ...livro("sbp2","seção 35, cap. 25, Peculiaridades da criança traumatizada",1730)
    ],
    pendencia:"Tubo com balonete como primeira opção, arredondamento para meio milímetro, limites de idade entre as linhas das tabelas e calibre acima de 10 anos."
  },
  "sequencia-rapida":{
    fontes:[
      ...livro("usp",SRI,106,107,108,109,110,111,112,113,114,118),
      ...livro("soperj",SRI,49,50,51,52,53,54),
      ...livro("sbp2",SEDACAO,1173,1176),
      ...livro("sbp2",AMPOLAS,1198),
      ...livro("sbp2","seção 31, cap. 4, Politraumatizado",1115),
      ...livro("usp",APENDICE+", tabela 1",1563)
    ],
    pendencia:"Dose mínima de atropina abaixo de 5 kg, máximo de etomidato, cetamina na hipertensão intracraniana, bloqueio da succinilcolina em qualquer prazo e no trauma craniano, e faixa de 10 kg."
  },
  "sedacao-analgesia":{
    fontes:[
      ...livro("sbp2",SEDACAO,1170,1171,1172,1173),
      ...livro("sbp2",AMPOLAS,1198),
      ...livro("sbp2","seção 40, cap. 3",1917),
      ...livro("soperj","cap. 6, Sedação e analgesia",72,73,74),
      ...livro("usp","cap. 78, Sedação e analgesia em procedimentos de emergência",1484,1485,1487,1488),
      ...livro("usp","cap. 18, Intoxicações exógenas",346),
      ...livro("usp",APENDICE+", tabela 1",1563,1565),
      ...livro("usp",APENDICE+", tabela 2",1580,1587)
    ],
    pendencia:"Troca para dose fixa de morfina e fentanil em torno de 50 kg, naloxona decidida só pelo peso, máximo oral de tramadol e idades mínimas."
  },
  "anestesico-local":{
    fontes:[
      ...livro("sbp2",SEDACAO,1171,1172),
      ...livro("sbp2",AMPOLAS,1198),
      ...livro("usp","cap. 19, Escorpionismo e araneísmo",355)
    ],
    pendencia:"Ausência de máximo absoluto em mg e redução da dose no recém-nascido."
  },
  pas:{
    fontes:[
      ...livro("sbp1","seção 3, cap. 9, Abdome agudo",228,229,230),
      ...livro("soperj","cap. 24, Dor abdominal aguda",257)
    ],
    pendencia:"Leitura de 3 e de 7 pontos, em que os dois livros discordam."
  },
  "asma-nih":{
    fontes:livro("sbp2",ASMA,1123),
    pendencia:"Leitura de 11 pontos, que o livro põe em duas faixas, e limites de idade e de frequência respiratória."
  },
  "asma-wood":{
    fontes:livro("sbp2",ASMA,1123,1124),
    pendencia:"Faixa de 0 a 5 pontos, que o livro não nomeia, e PaO₂ exatamente igual a 70."
  },
  "capurro-somatico":{
    fontes:[
      FONTES_ARTIGOS.capurro,
      {texto:"Ministério da Saúde e OPAS. Quadro de Procedimentos AIDPI Neonatal, 5ª ed., 2014, anexo IV, p. 29.",url:"https://bvsms.saude.gov.br/bvs/publicacoes/maual_aidpi_neonatal_quadro_procedimentos.pdf"},
      {texto:"Ministério da Saúde e OPAS. Manual AIDPI Neonatal, 3ª ed., 2012, cap. 5, p. 106 a 108.",url:"https://bvsms.saude.gov.br/bvs/publicacoes/manual_aidpi_neonatal_3ed_2012.pdf"},
      {texto:"Secretaria da Saúde de São Paulo. Manual de Neonatologia, 2ª ed., 2018, p. 22, 32 e 33.",url:"https://www.saude.sp.gov.br/resources/ses/perfil/gestor/atencao-basica/linha-de-cuidado-ses-sp/crianca/manual_de_neonatologia_linha_cuidado.pdf"},
      {texto:"Colômbia, Ministério da Saúde. Guía de práctica clínica del recién nacido prematuro, 2013, p. 26 e 27.",url:"https://www.minsalud.gov.co/sites/rid/Lists/BibliotecaDigital/RIDE/INEC/IETS/GPC_Prof_Sal_Premat.pdf"}
    ],
    pendencia:"Uso do Capurro diante do New Ballard. O artigo original (Capurro, J Pediatr, 1978) é pago e não foi lido."
  },
  alvarado:{
    fontes:[
      FONTES_ARTIGOS.alvarado,
      {texto:"Borges e cols. Rev Bras Saude Mater Infant, 2003 (IMIP), quadro 1.",url:"https://www.scielo.br/j/rbsmi/a/w8BmJPKmsZ58vX8r9crWkgF/?lang=pt"},
      {texto:"Sousa-Rodrigues e cols. Rev Col Bras Cir, 2014;41:336.",url:"https://www.scielo.br/j/rcbc/a/j73YkJ5ZWhsX3bqy4XMKPTs/?lang=pt"},
      {texto:"Ohle e cols. Revisão sistemática do escore de Alvarado. BMC Med, 2011;9:139.",url:"https://pmc.ncbi.nlm.nih.gov/articles/PMC3299622/"}
    ],
    pendencia:"Uso em criança ao lado do PAS. O artigo original, de 1986, é pago e não foi lido inteiro."
  },
  pram:{
    fontes:[
      FONTES_ARTIGOS.pram,
      {texto:"Cronin e cols. Trials, 2012;13:141, tabela 2.",url:"https://pmc.ncbi.nlm.nih.gov/articles/PMC3492215/"},
      {texto:"Al-Moamary e cols. Saudi Initiative for Asthma (SINA), 2021, quadro 10.2.",url:"https://pmc.ncbi.nlm.nih.gov/articles/PMC7908897/"},
      {texto:"CHU Sainte-Justine, Montreal. Página do PRAM para profissionais.",url:"https://www.chusj.org/en/Care-Services/A/Asthma/Healthcare-professionals/Acute-care-setting/Paediatric-Respiratory-Assessment-Measure-(PRAM)"},
      {texto:"Pergo e cols. Jornal de Pediatria, 2026;102:101583.",url:"https://www.scielo.br/j/jped/a/QS5npcsGqmPGcPgbcxX35Fx/?lang=en"},
      artigo("Chalut e cols. Artigo de origem do PRAM. J Pediatr, 2000;137:762.","11113831"),
      artigo("Ducharme e cols. Validação de 2 a 17 anos. J Pediatr, 2008;152:476.","18346499")
    ],
    pendencia:"Escolha da faixa de gravidade, tradução não validada dos itens e permissão de uso da tabela. Dos artigos de origem, pagos, só os resumos foram lidos."
  }
};
