# Orientação para o Codex (e qualquer outro agente)

Leia primeiro o `CLAUDE.md`: as regras de lá valem para todos os agentes. Resumo do que não pode falhar:

- Português em tudo o que é nosso; sem emoji; sem travessão no texto.
- Nunca publicar, fazer deploy ou mexer em DNS, banco de produção ou pagamento.
- Livros e provas nunca entram no git (o repositório é público). Nada de dado de paciente.
- Código copiado de terceiros fica em `terceiros/`, como veio. **Não altere nada em `terceiros/`.** O código
  nosso fica em `nucleo/` e importa de `terceiros/` quando precisar.
- Nenhuma dose, limite ou referência inventados. Se faltar fonte, registre a pendência; não preencha.
- Toda função de cálculo é pura, tipada e tem teste. `npm test` na raiz precisa passar antes de entregar.

## Direção artística do site

Antes de mexer no site, leia e siga a [direção artística](ideias/DIRECAO-DE-ARTE.md).
Confira as telas, ilustrações e animações alteradas com esse guia antes de entregar.

## Como trabalhamos juntos

- O Claude coordena. As tarefas ficam em `QUADRO.md`; cada tarefa tem dono, branch e critério de pronto.
- Codex trabalha em branch `codex/<tarefa>`, numa pasta de trabalho separada (`../pediatriaquest-codex`).
  Claude trabalha em branch `claude/<tarefa>`, na pasta `pediatriaquest`.
- Ninguém mexe em arquivo que está na tarefa do outro. Arquivo compartilhado (por exemplo `nucleo/tipos.ts`)
  só muda por quem o quadro indicar.
- Ao terminar: commit na sua branch (sem push, sem PR; o Claude revisa e abre o PR em rascunho) e um resumo
  curto do que fez, do que testou e do que ficou pendente.
