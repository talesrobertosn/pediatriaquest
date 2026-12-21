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

export const Creditos = () => (
  <div className="pagina estreita">
    <h1>Créditos</h1>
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
      <h2>Dados de referência</h2>
      <p>
        Organização Mundial da Saúde (padrões de crescimento de 2006 e referência de 2007); CDC (curvas de 2000); critérios Phoenix de sepse pediátrica (Sanchez-Pinto, Bennett e colaboradores, 2024); regra PECARN (Kuppermann e colaboradores, 2009).
      </p>
    </section>
  </div>
);
