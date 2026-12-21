# Parte 3 · Arquitetura: como o Ped nasce do código do Orto

## 3.1 Três caminhos possíveis

| Caminho | Como seria | Vantagem | Problema |
|---|---|---|---|
| A. Cópia (fork) num repositório novo | Copiar o repositório, trocar tudo | Isolamento total | Toda melhoria do Orto tem de ser feita duas vezes; em 6 meses os dois divergem e o custo dobra |
| B. **Mesmo repositório, duas especialidades** | Um código, uma configuração por especialidade (`ESPECIALIDADE=orto` ou `ped` no build), conteúdo em pastas separadas, dois deploys | Uma correção vale para os dois; testes comuns; os agentes já conhecem o código | Exige trabalho inicial de "desortopedizar" o código (textos, áreas e provas viram configuração) |
| C. Monorepo com pacotes | Núcleo comum como pacote, dois apps | O mais limpo a longo prazo | Reorganização grande demais agora |

**Recomendação: B agora, caminhando para C sem pressa.**

## 3.2 Como fica o caminho B na prática

1. **Arquivo de especialidade.** `src/especialidade/orto.ts` e `src/especialidade/ped.ts` exportam o mesmo
   formato: nome, domínio, cores, fontes, provas, áreas, taxonomia, textos de venda, frases, emblemas, datas de
   prova, planos e preços, personagens, flags de recursos (atlas, ultrassom, calculadoras). O build escolhe um
   pela variável `VITE_ESPECIALIDADE`.
2. **Conteúdo em pastas separadas.** `public/acervo/` vira `public/acervo-orto/` e `public/acervo-ped/`;
   `conteudo/biblioteca/` idem; `conteudo/calculadoras/` só no Ped. O gerador lê a pasta da especialidade.
3. **Tema visual por especialidade.** `estilos/tokens-orto.css` e `estilos/tokens-ped.css` (Parte 4). Os
   componentes usam só variáveis, nunca cor fixa.
4. **Arte por especialidade.** `public/pixel/` (Orto) e `public/desenho/` (Ped). Componentes de mascote ganham
   uma interface comum (`<Personagem quem="guia" pose="comemorando" />`) que resolve para a coruja no Orto e para
   a Gigi no Ped.
5. **Supabase por especialidade.** Variáveis `VITE_SUPABASE_URL` e chave diferentes em cada deploy; as
   migrações são as mesmas (com pequenas diferenças em textos e preços, parametrizadas por tabela de
   configuração, não por código SQL diferente).
6. **Dois workflows de publicação.** `publicar-orto.yml` (como hoje) e `publicar-ped.yml` (mesmo esqueleto, outro
   repositório de Pages ou outro destino). Opção simples: o repositório do Ped é um segundo repositório **só de
   publicação** que recebe o build (GitHub Pages só serve um site com domínio por repositório).
7. **Testes.** `npm test` roda os testes comuns uma vez e os de conteúdo por especialidade.

## 3.3 Trabalho de "desortopedização" (pré-requisito, tarefa do Codex ou do Claude)

A varredura achou texto e regra de ortopedia espalhados em: `src/config.ts` (`SITE`, `ROTULO_SIMULADOS`,
`DESCRICAO_PROVA`, `rotuloProva`, `PREFIXO_ARMAZENAMENTO`), `App.tsx` (`TITULOS`), `index.html`, `dados/tipos.ts`
(`Area`, `AREAS_TREINO`), `dados/acervo.ts` (`PROVAS_DOS_SIMULADOS`, `TEMA_DA_AREA`), `dados/modalidades.ts`,
`dados/planoEstudo.ts` (data do TEOT, `soTeot`), `dados/calendarioProvas.ts`, `estado/conquistas.ts`
(`DATAS_PROVA`, nomes de emblemas), `eventos/*`, `conta/perfilEstudo.ts`, `conta/passosPerfil.ts`,
`dados/frasesInicio.ts`, `dados/planos.ts`, `dados/vendas.ts`, `Treinar.tsx` (`ORDEM_PROVAS`,
`CADERNOS_DO_ENARE`), `Inicio.tsx` (`PROVAS_DO_ACERVO`), `Rodape.tsx`, `Sobre.tsx`, `Termos.tsx`,
`CondicoesAssinatura.tsx`, `portal/rotas.ts`, `componentes/mascote/falasBichos.ts`, `src/conta/supabase.ts`
(chave de reserva e `storageKey`), `supabase/functions/_shared/precos.ts`, `criar-checkout` (nome dos planos),
textos dos e-mails.

Roteiro: (1) inventário automático por `grep` de TEOT, TARO, ortoped, SBOT, Orto, Rockwood, Campbell...; (2) mover
cada um para o arquivo de especialidade; (3) testes que garantem que o build `orto` continua idêntico (comparar
prints antes e depois com `scripts/capturar_telas.mjs`); (4) só então criar o `ped.ts`. Estimativa: 1 a 2 semanas
de agente, em PRs pequenos por área do código.

## 3.4 Estrutura de pastas proposta (só o que é novo)

```
src/especialidade/          orto.ts, ped.ts, tipos.ts, index.ts (escolhe pela env)
src/ped/                    código que só existe no Ped
  calculadoras/             motor.ts, tipos.ts, dados/*.json, componentes/*.tsx
  emergencia/               folha PALS por peso
  vacinas/                  calendário interativo
  crescimento/              curvas OMS (reaproveita a biometria do ultrassom)
  casos/                    casos discursivos (modo TEP teórico-prático)
  plantao/                  PWA "Ped Plantão"
public/desenho/             arte do Ped (Parte 4)
public/acervo-ped/          acervo gerado do Ped
conteudo/ped/               biblioteca, classificações/escalas, casos, calculadoras (fonte)
docs/pedquestoes/           este brainstorm e os documentos vivos do Ped
fixtures/ped/               testes das calculadoras com casos-gabarito
~/PedQuestoes/Biblioteca/   (fora do git) livros, provas, checkpoint
```
