# Parte 12 · Claude e Codex trabalhando juntos

## 12.1 Princípio

Os dois agentes seguem **as mesmas regras** (`AGENTS.md`, `docs/REGRAS-CONTEUDO.md`, este documento) e entregam
do mesmo jeito: **PR em rascunho**, juntado pelo Publicador quando o Tales diz "subir". A divisão é por **território**
(quem é dono de qual pasta/assunto), nunca dois no mesmo arquivo ao mesmo tempo.

## 12.2 Divisão proposta

| Território | Dono principal | Por quê |
|---|---|---|
| Desortopedização do código (arquivo de especialidade) | **Codex** | Trabalho mecânico e extenso, PRs pequenos por pasta |
| Motor das calculadoras (`src/ped/calculadoras/motor.ts`, tipos, testes) | **Codex** | Código puro com testes; casos-gabarito vêm da pediatra |
| Conteúdo das calculadoras (JSON com doses, fontes) | **Claude** (rascunho) → pediatra (aprova) | Exige leitura de diretriz e cuidado clínico |
| Arte: personagens e cenários em SVG | **Claude** | Direção de arte, consistência com a Parte 4 |
| Telas (React/CSS) das páginas novas | Dividido por página: Codex faz Calculadoras, Emergência, Vacinas, Crescimento; Claude faz Inicial, Casos, Treinar adaptado | Paralelismo sem conflito |
| Importação das provas do TEP | **Claude** (lotes `cNN`) | Já conhece o `importar_pdf.py` e as regras |
| Comentários-miniaula | Ambos, por área: Claude (neo, infecto, resp, puer); Codex (nutri, imuno, gastro, hemonco...) | Volume alto; trava `flock` para um escritor por vez no acervo |
| Casos discursivos e gabaritos de pontos | **Claude** (rascunho) → pediatra | Raciocínio clínico longo |
| Supabase (esquema inicial, funções, SQL) | **Claude** | Regra do Tales: SQL inteiro na conversa, passo a passo |
| Testes, CI, Publicador | **Claude** (Publicador) | Já é o fluxo atual |
| Marketing (posts) | **Codex** (motor de posts) + Claude (textos) | Já é assim no Orto |

## 12.3 Regras de convivência

1. Branches `claude/ped-...` e `codex/ped-...`; um PR por tarefa; PR rascunho sempre.
2. Antes de começar, o agente registra a tarefa em `docs/pedquestoes/QUADRO.md` (quem, o quê, branch, status) e
   confere se ninguém está no mesmo território.
3. Acervo e conteúdo: trava de arquivo (`flock`) e lotes numerados (Claude `cNN`, Codex `NNN`), como no Orto.
4. Mudança de contrato (formato de JSON, tipo TypeScript compartilhado) só com uma nota em
   `docs/pedquestoes/CONTRATOS.md` e um PR separado, antes de quem depende dela.
5. Revisão cruzada: o PR do Codex é lido pelo Claude e vice-versa (comentário curto, não bloqueante), exceto em
   calculadoras, onde a revisão cruzada **é obrigatória** além da pediatra.
6. Toda dúvida clínica vai para `~/PedQuestoes/Biblioteca/REVISAR-PEDIATRA.md`; toda decisão de produto para
   `REVISAR-TALES.md`.

## 12.4 Prompt-mestre para o Codex (rascunho)

```
Você vai trabalhar no repositório do Orto Questões, que vai ganhar uma segunda especialidade: Ped Questões
(pediatria). Leia primeiro: AGENTS.md, docs/pedquestoes/BRAINSTORM-COMPLETO.md (Partes 1, 3, 6 e 12) e
docs/pedquestoes/QUADRO.md. Regras: PR em rascunho contra claude/pdfs-questoes-tp64dr, branch codex/ped-<tarefa>,
nada de juntar nem publicar; rodar npx tsc -b, npm test e npm run validar antes do PR; português nos textos;
sem emoji; nunca mudar território de outro agente sem registrar no QUADRO.md.
Sua tarefa agora: <tarefa>. Entregue: o PR, a lista do que mudou, o que testou e o que ficou pendente.
```

# Parte 13 · Plano de execução por fases

## Fase 0 · Decisões e contas (semana 1)

- Tales aprova (ou ajusta) este brainstorm: personagens, preço, nome, domínio, arquitetura B.
- Tales cria as contas (Parte 8.2) e fecha o acordo com a pediatra.
- Registrar domínio e Instagram.

## Fase 1 · Fundação (semanas 2 a 5)

- Desortopedização do código (Codex) com prints de antes e depois iguais no Orto.
- Arquivo de especialidade `ped.ts`, tokens de cor e fontes, `public/desenho/`.
- Folha-modelo dos personagens aprovada; kit de cenário; 3 cômodos piloto (inicial, treinar, farmacinha).
- Esquema Supabase do Ped, funções, auth, e-mails (pagamentos desligados).
- Importação das 22 provas do TEP (classificação + gabarito).
- Motor de calculadoras + 15 calculadoras do Lote 1 em revisão.

## Fase 2 · Conteúdo e telas (semanas 6 a 10)

- Comentários das 1.200 questões do TEP (ordem: as seis áreas de 60%).
- 40 resumos (diretrizes e capítulos das áreas que mais caem).
- 40 casos discursivos com gabarito de pontos.
- Telas: inicial (com e sem conta), treinar, sessão, casos, calculadoras, emergência, vacinas, crescimento,
  escalas, resumos, cronograma, planos.
- Revisão da pediatra em tudo que é dose e numa amostra dos comentários.

## Fase 3 · Lançamento fechado (semanas 11 e 12)

- 30 a 50 residentes convidados (da residência da pediatra, por exemplo), acesso cortesia, formulário de opinião.
- Teste completo de pagamentos com conta de teste; ativação segura.
- Correções.

## Fase 4 · Lançamento aberto (semana 13)

- Domínio no ar, calculadoras abertas, plano grátis, preço de inauguração, Instagram, e-mail para a lista do
  "Avise-me".

## Fase 5 · Crescimento (meses 4 a 12)

- Simulado Nacional mensal no formato TEP; correção assistida dos casos; "Diretriz nova" como rotina; Lotes 2 a 4
  das calculadoras; flashcards e "Plantão Maluco"; vídeos; B2B para residências; TEP seriado como trilha.

# Parte 14 · Riscos e como reduzir

| Risco | Probabilidade | Impacto | Redução |
|---|---|---|---|
| Erro de dose numa calculadora | Baixa | **Gravíssimo** | Fonte obrigatória, revisão dupla, testes-gabarito, limites duros, "tirar do ar agora", aviso de uso clínico, seguro de responsabilidade se necessário, revisão jurídica |
| Direito autoral das provas e dos comentários da SBP | Média | Alto | Comentário próprio, fonte citada, nunca copiar o comentário da SBP, Ped Simulados para o que não puder entrar, conversa de parceria |
| Diretriz muda e o conteúdo fica errado | **Alta** (pediatria muda muito) | Médio | Campo `validade`, cadastro de diretrizes no admin, selo "diretriz atualizada", rotina de 48 h |
| Pediatra sem tempo | Média | Alto | Fila no admin, metas mensais pequenas, segunda revisora de reserva |
| Código do Orto quebrar com a desortopedização | Média | Alto | PRs pequenos, prints de antes e depois, testes, Publicador em lote |
| Arte inconsistente entre páginas | Média | Médio | Folha-modelo única, kit de cenário, revisão do Tales por lote |
| Custo de IA da correção assistida | Baixa | Médio | Limite mensal por assinante, cache, só assinante |
| Publicidade médica (CFM) | Baixa | Médio | Sem promessa de resultado, sem depoimento inventado, sem foto de paciente |
| Dados de paciente digitados nas calculadoras | Média | Alto (LGPD) | Nada sai do aparelho; campos sem nome; aviso |

# Parte 15 · Decisões que estão com o Tales

1. ~~Aprovar a **Proposta A de personagens** (Pepê, Gigi, Tatá) ou escolher a B ou a C.~~ **Aprovado pelo Tales em 21/12/2026** ("Aprovo a Turma"). Próximo passo: folhas-modelo em `docs/pedquestoes/arte/`.
2. Aprovar o **estilo e a paleta** (desenho de TV, água-marinha e pêssego) e a regra sobre IA de imagem (só
   rascunho x proibida).
3. Aprovar a **arquitetura B** (mesmo código, banco separado).
4. Aprovar **preços** e a tabela grátis x assinante.
5. ~~Escolher o endereço do site.~~ **Definido pelo Tales em 21/12/2026: `pedquestoes.com.br`.** **Domínio comprado pelo Tales em
   21/12/2026.** Continuam com o Tales: (b) confirmar que o nome da marca é "Ped Questões"
   (o repositório se chama `pediatriaquest`, nome de trabalho); (c) decidir se registra também
   `pedquestoes.com` (proposta: sim, só redirecionando); (d) reservar o Instagram `@pedquestoes`.
6. Fechar o **acordo com a pediatra** (papel, entregas, remuneração, nome no site).
7. Decidir se procura a **SBP** para parceria antes ou depois do lançamento.
8. **Áreas pediátricas além do plano** (novo em 21/12/2026): os links que o ChatGPT trouxe incluem nefrologia,
   pneumologia, oncologia, endocrinologia e neurologia pediátricas (Parte 7.3). Proposta: guardar os links e as
   provas na biblioteca desde já, mas não lançar essas áreas; elas entram depois de TEP, Neonatologia, UTI e
   Emergência, se houver procura.
9. **Permissão de uso das provas de residência** (novo em 21/12/2026): decidir quem confere o edital ou o aviso
   de cada banca antes de qualquer questão ir ao ar. Proposta: campo de autorização por questão e trava de
   publicação (Parte 7.5.1).
10. **Código aberto de terceiros.** Decidido pelo Tales em 21/12/2026: "não se preocupe com direitos autorais,
    pode copiar, só dar os créditos depois". Auditoria dos 29 repositórios e mapa do que copiar em
    `ideias/AUDITORIA-REPOSITORIOS.md`. Para o código, a decisão quase não muda nada: 23 dos 29 já permitem
    cópia em site pago com crédito. Continuam com o Tales, como propostas: (a) pedir permissão à OMS para as
    tabelas de crescimento, porque os próprios projetos as tratam como de uso não comercial; (b) pedir
    autorização para a pressão arterial do ERICA e para as curvas de síndrome de Down e de paralisia cerebral,
    ou deixá-las desligadas; (c) manter como link os instrumentos clínicos que têm dono (FLACC, Wong-Baker e
    outros); (d) usar os projetos GPL e AGPL só como gabarito de teste.
11. ~~Começo da construção.~~ **Decidido pelo Tales em 21/12/2026:** a construção começou e o código pode ficar
    no repositório `pediatriaquest`. Primeiro passo feito: sete motores de cálculo copiados para `terceiros/`,
    com 966 testes passando. Continua com o Tales: confirmar a **arquitetura** (item 3): o Ped nasce do código
    do Orto, como a Parte 3 recomenda, ou cresce aqui do zero. Atenção: este repositório é público; o código do
    Orto e o conteúdo pago não devem vir para cá sem o Tales decidir tornar o repositório privado.
12. Dar o OK para a **Fase 0** (criar as contas) e para o primeiro lote de PRs da Fase 1.

# Apêndice A · Glossário rápido

- **TEP**: Título de Especialista em Pediatria (SBP/AMB): 50 objetivas ABCD (peso 4) + 4 a 5 casos discursivos
  (peso 6), corte de 50% em cada parte.
- **TEP seriado**: Teste de Progresso da SBP para residentes R1, R2 e R3; o do R3 vale como TEP.
- **Área de atuação**: certificado após o TEP (Neonatologia, UTI pediátrica, Emergência pediátrica etc.).
- **PR em rascunho**: entrega de um agente que ainda não foi juntada ao site.
- **Publicador**: o agente que junta os rascunhos e publica quando o Tales diz "subir".
- **Supabase**: o serviço que guarda contas, progresso, pagamentos e roda as funções do servidor.
- **Edge Function**: pequeno programa no servidor (pagamento, e-mail, suporte).
- **PWA**: site que se instala como aplicativo e funciona sem internet.
- **Escore Z / percentil**: posição de uma medida em relação à população de referência (curvas da OMS).

# Apêndice B · Fontes da pesquisa de provas

Ver `docs/pedquestoes/PESQUISA-PROVAS.md` (formatos do TEP, TEP seriado, Neonatologia, UTI, Emergência, ABP,
MRCPCH, links das 22 provas comentadas da SBP) e `docs/pedquestoes/PROMPT-CHATGPT-PROVAS.md`.
