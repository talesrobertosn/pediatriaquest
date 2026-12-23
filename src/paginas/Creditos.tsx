import fotos from "../exantemas/fotosAbertas.json";
// Lista espelhada de AVISOS-DE-TERCEIROS.md (a fonte da verdade fica lá).
const projetos = [
  { projeto: "sferurek/PedsCore", endereco: "https://github.com/sferurek/PedsCore", licenca: "MIT", direito: "Copyright (c) 2026 Sergio Fernández" },
  { projeto: "ssk185-ux/pediatric-calculators", endereco: "https://github.com/ssk185-ux/pediatric-calculators", licenca: "MIT", direito: "Copyright (c) 2026 APPNA Pediatrics calculator contributors" },
  { projeto: "iurileao-hub/pedi-growth", endereco: "https://github.com/iurileao-hub/pedi-growth", licenca: "MIT (código); dados com termos próprios, ver NOTICE.md", direito: "Copyright (c) 2026 Iuri Leão de Almeida" },
  { projeto: "iurileao-hub/pedi-bp", endereco: "https://github.com/iurileao-hub/pedi-bp", licenca: "MIT (código); dados com termos próprios, ver NOTICE.md", direito: "Copyright (c) 2026 Iuri Leão de Almeida" },
  { projeto: "sahinparlak/tpn-calculator", endereco: "https://github.com/sahinparlak/tpn-calculator", licenca: "MIT", direito: "Copyright (c) 2026 Sahin Parlak" },
  { projeto: "CU-DBMI-Peds/phoenix", endereco: "https://github.com/CU-DBMI-Peds/phoenix", licenca: "MIT", direito: "Copyright (c) 2024 Peter E. DeWitt, Seth Russell, Margaret N. Rebull, L. Nelson Sanchez-Pinto, Tellen D. Bennett" },
  { projeto: "FlatNineOrg/medilab-pediatric-growth-calc", endereco: "https://github.com/FlatNineOrg/medilab-pediatric-growth-calc", licenca: "MIT", direito: "Copyright (c) 2026 Mike Rubini" }
];

// Modelos e bibliotecas do Atlas 3D (texto completo das licenças em public/atlas3d/v1/LICENCAS.md).
const atlas = [
  { projeto: "BodyParts3D", endereco: "https://lifesciencedb.jp/bp3d/", licenca: "CC BY-SA 2.1 Japão", direito: "© The Database Center for Life Science (DBCLS). Mitsuhashi N. et al., Nucleic Acids Research 37 (2009): D782-D785" },
  { projeto: "Z-Anatomy", endereco: "https://www.z-anatomy.com/", licenca: "CC BY-SA 4.0", direito: "Modelos, áreas de origem e inserção, regiões e nomes da Terminologia Anatômica 2" },
  { projeto: "Anatomy Atlas 3D (Grypa-JJ)", endereco: "https://github.com/Grypa-JJ/anatomy-atlas-3d", licenca: "Modelos em CC BY-SA; catálogos em MIT", direito: "© Grypa-JJ. Pacote dos modelos, versão 0.1.3" },
  { projeto: "Human Reference Atlas (HuBMAP)", endereco: "https://github.com/hubmapconsortium/ccf-releases", licenca: "CC BY 4.0", direito: "CCF 3D Reference Object Library v1.2: útero, colo, ovários e tubas" },
  { projeto: "three.js", endereco: "https://github.com/mrdoob/three.js", licenca: "MIT", direito: "Copyright © 2010-2024 three.js authors" },
  { projeto: "Draco", endereco: "https://github.com/google/draco", licenca: "Apache-2.0", direito: "© Google. Decodificador dos modelos" }
];

export const Creditos = () => (
  <div className="pagina estreita">
    <h1>Direitos autorais e fontes</h1>
    <p className="faixa-teste">Texto em revisão</p>
    <section className="bloco">
      <h2>Provas e livros</h2>
      <p>Usamos questões das provas públicas do Título de Especialista em Pediatria (TEP) para estudo. A publicação da prova não transfere os direitos sobre as questões ao Ped Questões.</p>
      <p>Nos comentários e resumos, indicamos a fonte dos livros consultados e identificamos os trechos curtos citados e as figuras usadas. Os direitos continuam com os respectivos titulares.</p>
      <p>Para pedir uma correção de crédito ou a retirada de material, envie o endereço da página e a referência da obra pelo <a href="#/contato">Contato</a>.</p>
    </section>
    <h2 className="bloco">Créditos de código aberto</h2>
    <p className="lide">
      O Ped Questões usa código aberto dos projetos abaixo. Estes autores não são parceiros nem revisores do Ped Questões.
    </p>
    <ul className="creditos">
      {projetos.map((p) => (
        <li key={p.projeto}>
          <a href={p.endereco} rel="noreferrer">{p.projeto}</a>
          <span>{p.licenca}</span>
          <span>{p.direito}</span>
        </li>
      ))}
    </ul>
    <section className="bloco">
      <h2>Fotos de licença aberta</h2>
      <p>Fotos do Manual de exantemas publicadas com licença aberta no Wikimedia Commons, no acervo do CDC e em artigos do PubMed Central. Foram recortadas e reduzidas; o recorte segue a mesma licença do original.</p>
      <ul className="creditos">
        {fotos.map(f => (
          <li key={f.arquivo}>
            <a href={f.pagina} rel="noreferrer">{f.assunto}</a>
            <span>{f.enderecoLicenca ? <a href={f.enderecoLicenca} rel="noreferrer license">{f.licenca}</a> : f.licenca}</span>
            <span>{f.autor}</span>
          </li>
        ))}
      </ul>
    </section>
    <section className="bloco">
      <h2>Atlas 3D de anatomia</h2>
      <p>
        O atlas veio do Orto Questões. Os modelos não são do Ped Questões: seguem as licenças abaixo e continuam sob CC BY-SA, sem alteração de forma. Os textos das fichas são do Orto Questões, com fatos conferidos no Netter Atlas de Anatomia Ortopédica, 2ª ed., e no Netter Atlas of Human Anatomy, 6ª ed. Material educativo, com anatomia de adulto.{" "}
        <a href={import.meta.env.BASE_URL+"atlas3d/v1/LICENCAS.md"} rel="noreferrer">Ler o texto completo das licenças dos modelos</a>.
      </p>
      <ul className="creditos">
        {atlas.map((p) => (
          <li key={p.projeto}>
            <a href={p.endereco} rel="noreferrer">{p.projeto}</a>
            <span>{p.licenca}</span>
            <span>{p.direito}</span>
          </li>
        ))}
      </ul>
    </section>
    <section className="bloco">
      <h2>Dados de referência</h2>
      <p>
        Organização Mundial da Saúde (padrões de crescimento de 2006 e referência de 2007); CDC (curvas de 2000); critérios Phoenix de sepse pediátrica (Sanchez-Pinto, Bennett e colaboradores, 2024); Brooks e colaboradores (2011), Zemel e colaboradores (2015), Flynn e colaboradores (2017), NHLBI, estudo ERICA (Jardim e colaboradores, 2020), Lo e colaboradores (2013), Gemelli e colaboradores (1990), diretrizes ESPGHAN/ESPEN/ESPR/CSPEN (2018) e regra PECARN (Kuppermann e colaboradores, 2009).
      </p>
    </section>
  </div>
);
