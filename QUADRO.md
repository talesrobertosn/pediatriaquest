# Quadro de tarefas

Atualizado pelo Claude (coordenador). Estados: a fazer, fazendo, em revisão, pronto.

| # | Tarefa | Dono | Branch | Estado | Critério de pronto |
|---|---|---|---|---|---|
| 1 | Modelo de ferramenta do Ped (`nucleo/tipos.ts`) e registro (`nucleo/registro.ts`) | Claude | `claude/nucleo-calculadoras` | em revisão | Tipos em português, com fonte, origem, licença e estado de revisão |
| 2 | Escores em português sobre o motor do PedsCore: Apgar, Silverman-Andersen, Westley, PECARN (duas faixas) | Claude | `claude/nucleo-calculadoras` | em revisão | Rótulos em português, testes com casos conhecidos |
| 3 | Contas em português sobre o motor do pediatric-calculators: hidratação de manutenção, taxa de infusão de glicose, superfície corporal, IMC | Claude | `claude/nucleo-calculadoras` | em revisão | Idem |
| 4 | Critérios Phoenix de sepse em TypeScript, portados de `terceiros/phoenix/phoenix.py` | Codex | `codex/phoenix` | em revisão | `nucleo/phoenix/` com funções puras para os 4 sistemas, o total, sepse e choque séptico, e o Phoenix-8; testes cobrindo as vinhetas de `terceiros/phoenix/tests-r/`; `npm test` passando |
| 5 | Página local de teste das calculadoras | Claude | `claude/nucleo-calculadoras` | em revisão | Abre no navegador sem servidor de produção |
| 6 | Ligar o Phoenix ao registro em português (`nucleo/registro.ts`), exigindo a idade | a definir | | a fazer | Depende das tarefas 1 e 4 juntas |
| 7 | Escore Z de crescimento em português (peso, estatura e IMC para idade, OMS) sobre `terceiros/pedi-growth` | Codex | `codex/crescimento` | fazendo | `nucleo/crescimento.ts` no modelo de `nucleo/tipos.ts`, com testes; sem alterar `terceiros/` |
| 8 | Ped Questões Simulados no site: publicador (`scripts/simulados/`) e novo tipo de caderno `simulado` | Codex | `codex/ped-simulados` | a fazer | Especificação em `../.fila/tarefa-8.md`; `npm test` e `tsc` passando; nenhum texto didático escrito pelo Codex |
| 10 | Conferidor automático de estilo dos lotes (`scripts/conteudo/checar.mjs`) | Codex | `codex/checar-estilo` | a fazer | `../.fila/tarefa-9.md` |
| 11 | Mapa da banca por assunto (`scripts/simulados/mapear-banca.mjs`) | Codex | `codex/mapa-da-banca` | a fazer | `../.fila/tarefa-11.md` |
| 12 | Índice e recorte de quadros, tabelas e figuras dos livros | Codex | `codex/figuras-livros` | a fazer | `../.fila/tarefa-10.md`; recortes fora do git |
| 13 | Figuras nos comentários e blocos do Orto (`!tabela`, `!figura`, `!questoes`) no leitor de resumos | Codex | `codex/figuras-e-blocos` | a fazer | `../.fila/tarefa-12.md`; nenhum recorte de livro no git |
| 9 | Conteúdo por assunto, na ordem do que mais cai: comentários, Ped Simulados e resumo (`docs/REGRAS-CONTEUDO.md`) | Claude | `claude/conteudo-*` | fazendo | Vacinação comentada e com resumo; Ética e bioética em andamento |

## Como o Claude chama o Codex

A ordem e as regras de entrega estão em `../.fila/LEIA-ME.md`. O Claude escreve a tarefa em `../.fila/tarefa-N.md` e roda `codex exec -s workspace-write -C ../pediatriaquest-codex`.
O Codex só escreve na pasta dele, sem commit; o Claude confere, roda os testes e grava.

## Regras do quadro

- Comentários, resumos, Ped Simulados e toda a parte didática são exclusivos do Claude (Tales, 22/12/2026). O Codex
  cuida da engenharia do site e pode adiantar o que o Claude pedir.

- Uma tarefa, um dono, uma branch. Quem termina avisa o coordenador; o coordenador revisa e abre o PR.
- Pendência clínica (algo que a pediatra precisa decidir) vai para `nucleo/PENDENCIAS-CLINICAS.md`.
