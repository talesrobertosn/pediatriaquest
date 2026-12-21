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

## Como o Claude chama o Codex

O Claude escreve a tarefa em `../.fila/tarefa-N.md` e roda `codex exec -s workspace-write -C ../pediatriaquest-codex`.
O Codex só escreve na pasta dele, sem commit; o Claude confere, roda os testes e grava.

## Regras do quadro

- Uma tarefa, um dono, uma branch. Quem termina avisa o coordenador; o coordenador revisa e abre o PR.
- Pendência clínica (algo que a pediatra precisa decidir) vai para `nucleo/PENDENCIAS-CLINICAS.md`.
