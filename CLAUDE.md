# Pediatria Quest (Ped Questões) · orientação para Claude e Codex

**Fase atual: CONSTRUÇÃO, começando pelos motores de cálculo** (Tales, 21/12/2026: "Pode usar tudo... Pode usar
o repositório pediatriaquest"). Até essa data a fase era só de ideias.

## Sempre valem

- **Não publicar nada sem o Tales mandar.** Entrega = **PR em rascunho** neste repositório
  (`talesrobertosn/pediatriaquest`), branch `claude/...` ou `codex/...`. Só o Tales decide quando juntar. Nada de
  deploy, DNS, Supabase de produção ou pagamento sem pedido dele.
- **Onde fica cada coisa:** ideias em `ideias/`; código copiado de projetos abertos em `terceiros/` (como veio,
  com licença e origem em `terceiros/README.md`); código próprio do Ped em `nucleo/` (a criar). `npm test` na
  raiz roda os testes.
- O documento-mestre das ideias é `ideias/BRAINSTORM-COMPLETO.md`, montado a partir das partes em
  `ideias/brainstorm/` (concatenar as partes na ordem dos nomes). Ideia nova entra na parte do assunto e o
  documento-mestre é remontado.
- **Código de terceiros:** o Tales decidiu copiar e dar os créditos. Todo código copiado entra em `terceiros/`
  com licença, autor e commit, e em `AVISOS-DE-TERCEIROS.md`. Os dados com termos próprios (OMS, ERICA, Zemel,
  Brooks) estão listados em `terceiros/README.md`.
- **Segurança clínica não se negocia:** nenhuma calculadora aparece para o aluno sem revisão da pediatra; dose e
  apresentação de outro país não entram; nenhuma conta é feita por IA em tempo de uso.
- **Português** em tudo o que é nosso; sem emoji; sem travessão no texto; tom gentil e direto.
- **Livros, provas em PDF e qualquer material com direito autoral nunca entram no git** (o repositório é público).
  Ficam no computador do Tales, em `~/PedQuestoes/Biblioteca/` (subpastas `livros`, `provas`, `planilhas`).
  Exceção decidida pelo Tales em 22/12/2026: o recorte de figura de livro usado num comentário ou resumo entra em
  `public/figuras/`, com a fonte na legenda (`docs/REGRAS-CONTEUDO.md`, seção 5).
- Nada de dado de paciente, nem em exemplo.
- **Direção artística obrigatória.** Antes de criar ou alterar qualquer tela, componente, ilustração ou
  animação do site, siga a direção artística abaixo. Confira o resultado com o guia antes de entregar.
  Use o quarto e a Turma em `src/arte/turma/` como referências visuais atuais. As folhas em SVG de
  `ideias/arte/` são históricas. Nunca copie personagens, séries ou marcas existentes.
- Decisões em aberto do Tales: `ideias/brainstorm/12-13-14-execucao.md`, Parte 15. Não decidir por ele o que
  está lá; propor e registrar.

## Direção artística do site

@ideias/DIRECAO-DE-ARTE.md

## Pastas no computador do Tales

`~/PedQuestoes/` é a pasta-mãe: `pediatriaquest/` (este repositório) e `Biblioteca/` (livros, provas e
planilhas, fora do git). Para colocar arquivos na Biblioteca: `npm run dev` e abrir `#/biblioteca-local`
(página só de desenvolvimento, `scripts/biblioteca-local.ts`; não existe no site publicado).

## Endereço do site

O site será **`pedquestoes.com.br`** (Tales, 21/12/2026). Usar sempre esse endereço nas ideias, nos textos e nos
exemplos. O Tales comprou o domínio em 21/12/2026 (o registro leva um tempo para valer). Nenhum agente configura DNS nem
publica sem pedido dele.

## Origem

Este projeto nasce do Orto Questões (`talesrobertosn/ortoquestoes`), cujo código, regras de conteúdo
(`docs/REGRAS-CONTEUDO.md`) e operação serviram de base para o brainstorm. A fase de construção começou em
21/12/2026; a arquitetura final (o Ped nascer do código do Orto ou crescer aqui) segue na Parte 15.
