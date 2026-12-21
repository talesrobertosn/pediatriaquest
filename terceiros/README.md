# Código de terceiros

Motores de cálculo copiados de projetos abertos em 21/12/2026, por decisão do Tales ("pode usar tudo... só dar os
créditos"). Cada pasta guarda o código **como veio**, com o arquivo de licença original. O código próprio do Ped
(tradução, telas, dados brasileiros) não entra aqui: vai usar estas pastas como base.

| Pasta | Origem | Versão copiada (commit) | Licença | Direito autoral | O que foi copiado | Mudanças |
|---|---|---|---|---|---|---|
| `pedscore-core/` | [sferurek/PedsCore](https://github.com/sferurek/PedsCore) | [`fba367fc76`](https://github.com/sferurek/PedsCore/tree/fba367fc76cf2aef7229291f9e82bf245f49fba5) | MIT | Copyright (c) 2026 Sergio Fernández | `packages/core` inteiro (catálogo, 57 calculadoras e escores, crescimento OMS e CDC), mais `LICENSE`, `DISCLAIMER.md` e `docs/CLINICAL_TOOL_RIGHTS.md` | Retirados 3 testes que só conferem documentos do projeto original (`maintainerDecisionPack`, `sprint50Safety`, `whoGrowthDataLicense`) |
| `pediatric-calculators/` | [ssk185-ux/pediatric-calculators](https://github.com/ssk185-ux/pediatric-calculators) | [`cc3affaab3`](https://github.com/ssk185-ux/pediatric-calculators/tree/cc3affaab369225507d3a3b87ca96135b9d66ae0) | MIT | Copyright (c) 2026 APPNA Pediatrics calculator contributors | `src/lib` inteiro (45 contas: hidratação, glicose, infusões, rim, respiratório, neonatal), mais `LICENSE` e `docs/CLINICAL_REVIEW.md` | Nenhuma |
| `pedi-growth/` | [iurileao-hub/pedi-growth](https://github.com/iurileao-hub/pedi-growth) | [`39567d8ba9`](https://github.com/iurileao-hub/pedi-growth/tree/39567d8ba9c6619d10ee94132e4da9f93ccf8ac5) | MIT (código); dados com termos próprios, ver `NOTICE.md` | Copyright (c) 2026 Iuri Leão de Almeida | `src` inteiro (motor LMS, idade corrigida, classificação e 62 tabelas), `LICENSE`, `NOTICE.md` | Nenhuma |
| `pedi-bp/` | [iurileao-hub/pedi-bp](https://github.com/iurileao-hub/pedi-bp) | [`627c84cf10`](https://github.com/iurileao-hub/pedi-bp/tree/627c84cf106ba62a6a264060a82556e53a819d0f) | MIT (código); dados com termos próprios, ver `NOTICE.md` | Copyright (c) 2026 Iuri Leão de Almeida | `src` inteiro (percentil e classificação de pressão arterial, rótulos em português), `LICENSE`, `NOTICE.md` | Nenhuma |
| `tpn-engine/` | [sahinparlak/tpn-calculator](https://github.com/sahinparlak/tpn-calculator) | [`a9f92e980c`](https://github.com/sahinparlak/tpn-calculator/tree/a9f92e980c0c924b8cb2e45a09790e086d9e38d3) | MIT | Copyright (c) 2026 Sahin Parlak | `packages/engine` (motor de nutrição parenteral e testes), `profiles/`, `LICENSE`, `DISCLAIMER.md` | Nenhuma |
| `phoenix/` | [CU-DBMI-Peds/phoenix](https://github.com/CU-DBMI-Peds/phoenix) | [`4f091024dd`](https://github.com/CU-DBMI-Peds/phoenix/tree/4f091024dd1b44a0008381cc8599028dafa51ea0) | MIT | Copyright (c) 2024 Peter E. DeWitt, Seth Russell, Margaret N. Rebull, L. Nelson Sanchez-Pinto, Tellen D. Bennett | `python/phoenix/phoenix.py`, a rubrica (`inst/phoenix_rubric*.md`) e os testes em R, como referência para a versão em TypeScript | Nenhuma. Ainda não foi portado |
| `medilab-growth/` | [FlatNineOrg/medilab-pediatric-growth-calc](https://github.com/FlatNineOrg/medilab-pediatric-growth-calc) | [`d18546a858`](https://github.com/FlatNineOrg/medilab-pediatric-growth-calc/tree/d18546a858a061ae0dfeb6ee727f5b7e6f4a6ef4) | MIT | Copyright (c) 2026 Mike Rubini | `src` e `tests` (estatura-alvo, velocidade de crescimento, LMS inverso) | Nenhuma |

## Conferência

`npm install` e depois `npm test` na raiz do repositório rodam os testes que vieram com cada projeto. Em
21/12/2026: **866 testes** (seis motores) e **100 testes** (pediatric-calculators), todos passando.

## Antes de usar em tela

1. **Nenhum destes projetos tem revisão clínica independente** (o Phoenix é a exceção parcial: é dos autores do
   critério). Toda calculadora passa pela pediatra antes de aparecer para o aluno.
2. **Doses e protocolos são de outros países.** Daqui se aproveitam o motor e os testes; dose e apresentação
   brasileiras são trabalho nosso.
3. **Dados com termos próprios** (os autores avisam que a licença do código não os cobre):
   - tabelas de crescimento da OMS (em `pedscore-core` e `pedi-growth`): uso comercial pede permissão da OMS;
   - pressão arterial do estudo ERICA (em `pedi-bp`): licença que proíbe uso comercial;
   - curvas de síndrome de Down de Zemel (em `pedi-growth`): direito da Academia Americana de Pediatria;
   - curvas de paralisia cerebral de Brooks (em `pedi-growth`): permissão dada ao autor daquele projeto.
   Estão copiadas, como o Tales decidiu. Fica a recomendação de pedir as permissões antes de vender.
4. **Erros conhecidos para corrigir na camada do Ped:** rótulo de obesidade de 5 a 19 anos no `classify.ts` do
   pedi-growth; o Phoenix do pedscore-core diverge do oficial em pressão média fracionada (usar o de `phoenix/`).

Detalhes de cada projeto: `ideias/AUDITORIA-REPOSITORIOS.md`.

## Atlas 3D de anatomia (fora desta pasta)

O Atlas 3D não mora em `terceiros/`: o código (`src/atlas3d/`) foi portado do Orto Questões, do mesmo dono, e os
modelos ficam em `public/atlas3d/v1/` porque o site precisa servi-los. Os modelos **não** são código do Ped: vêm do
BodyParts3D (CC BY-SA 2.1 JP), do Z-Anatomy (CC BY-SA 4.0), do pacote Anatomy Atlas 3D 0.1.3 e do Human Reference
Atlas do HuBMAP (CC BY 4.0), sem alteração de forma. A origem e as licenças estão em
`public/atlas3d/v1/LICENCAS.md` e em `AVISOS-DE-TERCEIROS.md`; quem modificar um modelo precisa manter a CC BY-SA.
