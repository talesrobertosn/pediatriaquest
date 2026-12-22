type Referencia = { texto:string; url?:string };
type Ficha = { fontes:Referencia[]; pendencia:string };
const artigo=(texto:string,id:string):Referencia=>({texto,url:"https://pubmed.ncbi.nlm.nih.gov/"+id+"/"});
const tratado=(local:string):Referencia=>({texto:"SBP. Tratado de Pediatria, 6ª ed., vol. 1, "+local});
const nelson=(local:string):Referencia=>({texto:"Nelson Textbook of Pediatrics, 22ª ed., "+local});
const pecarn:Ficha={
  fontes:[
    tratado("seção 3, cap. 11, Traumatismo cranioencefálico, p. 249 do PDF."),
    artigo("Kuppermann et al. Estudo PECARN sobre trauma craniano. Lancet, 2009.","19758692")
  ],
  pendencia:"Tradução dos critérios e descrição do mecanismo de trauma por idade."
};
const crescimento:Ficha={
  fontes:[
    tratado("seção 2, cap. 2.1, Vigilância do crescimento, p. 134 do PDF."),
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
    fontes:[tratado("seção 10, cap. 9, Distúrbios respiratórios do recém-nascido, figura 3, p. 902 do PDF.")],
    pendencia:"Descritores dos itens e faixas de interpretação."
  },
  westley:{
    fontes:[artigo("Westley, Cotton e Brooks. Estudo original do escore de crupe. Am J Dis Child, 1978.","347921")],
    pendencia:"Faixas de gravidade usadas na calculadora."
  },
  "pecarn-menor-2":pecarn,
  "pecarn-2-ou-mais":pecarn,
  "hidratacao-manutencao":{
    fontes:[{texto:"Pronto-Socorro do Instituto da Criança e do Adolescente do HCFMUSP, 4ª ed., cap. 77, Fluidoterapia de manutenção, p. 1470 do PDF."}],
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
    fontes:[tratado("seção 2, cap. 2.1, Vigilância do crescimento, p. 133 do PDF.")],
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
  }
};
